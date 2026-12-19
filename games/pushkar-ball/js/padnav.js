/**
 * padnav.js — game controllers and the TV remote, for screens made of buttons.
 *
 * Added Dec 2026 so the whole site can be played on an Android TV with a PS4
 * controller (or any controller the browser reports with the "standard"
 * layout: Cross/A is button 0, Circle/B is 1). It does three things:
 *
 *   - `PadNav.read()` merges every connected controller into one plain state
 *     ({ a, b, x, y, l1, r1, select, start, up, down, left, right, lx, ly }),
 *     with the left stick also counted as a d-pad.
 *   - `PadNav.tracker()` turns those states into presses: a button counts once
 *     when it goes down, and a held direction repeats like a held arrow key.
 *     The very first look only records, so a button still held from the
 *     screen before (the Cross that opened this page) is never a press here.
 *   - `PadNav.menu({ active, exit })` moves a glowing ring between the buttons
 *     on screen with the d-pad, the stick or the remote's arrows. Cross or the
 *     remote's OK presses the ringed button; Circle, Escape or the remote's
 *     Back presses the visible button marked `data-pad-back`, and with none,
 *     calls `exit` (usually: back to all the games).
 *
 * The ring only appears once a controller or an arrow key has been used, and
 * disappears again at the first touch, so a phone never shows it.
 *
 * The same file is copied, identical, into the hub and into each game that
 * has screens of buttons. That is deliberate: the games share nothing but the
 * hub (see CLAUDE.md), and Lumo, which must work as one file on its own,
 * carries its own few lines instead. Change one copy, change them all.
 */
(function () {
  'use strict';
  if (window.PadNav) return;

  const NAMES = ['a', 'b', 'x', 'y', 'l1', 'r1', 'l2', 'r2', 'select', 'start',
    'l3', 'r3', 'up', 'down', 'left', 'right'];
  const DIRS = ['up', 'down', 'left', 'right'];
  const DEAD = 0.22;

  function read() {
    const s = { lx: 0, ly: 0, connected: false };
    for (const n of NAMES) s[n] = false;
    let pads = [];
    try { pads = (navigator.getGamepads && navigator.getGamepads()) || []; } catch (_) { pads = []; }
    for (const p of pads) {
      if (!p || p.connected === false) continue;
      s.connected = true;
      const bt = p.buttons || [];
      for (let i = 0; i < NAMES.length; i++) {
        const b = bt[i];
        if (b && (b.pressed || b.value > 0.5)) s[NAMES[i]] = true;
      }
      const ax = +(p.axes && p.axes[0]) || 0, ay = +(p.axes && p.axes[1]) || 0;
      if (ax * ax + ay * ay > s.lx * s.lx + s.ly * s.ly) { s.lx = ax; s.ly = ay; }
    }
    if (Math.hypot(s.lx, s.ly) < DEAD) { s.lx = 0; s.ly = 0; }
    s.sup = s.ly < -0.5; s.sdown = s.ly > 0.5; s.sleft = s.lx < -0.5; s.sright = s.lx > 0.5;
    return s;
  }

  function tracker() {
    let prev = null;
    const next = { up: 0, down: 0, left: 0, right: 0 };
    return function step(s, t) {
      const out = { press: {}, dir: null, any: false };
      if (!prev) { prev = s; return out; }
      for (const n of NAMES) if (s[n] && !prev[n]) { out.press[n] = true; out.any = true; }
      for (const d of DIRS) {
        const held = s[d] || s['s' + d];
        if (!held) { next[d] = 0; continue; }
        if (!next[d]) { next[d] = t + 380; if (!out.dir) out.dir = d; }
        else if (t >= next[d]) { next[d] = t + 150; if (!out.dir) out.dir = d; }
      }
      if (out.dir) out.any = true;
      prev = s;
      return out;
    };
  }

  // ------------------------------------------------------------------ menus
  const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
  let styled = false;
  function addStyle() {
    if (styled) return;
    styled = true;
    const st = document.createElement('style');
    st.textContent =
      '.pad-focus{outline:5px solid #FFE14D!important;outline-offset:4px!important;' +
      'box-shadow:0 0 0 10px rgba(255,225,77,.35),0 0 28px 8px rgba(255,225,77,.6)!important}';
    document.head.appendChild(st);
  }

  function usable(el) {
    if (el.disabled || el.getAttribute('aria-hidden') === 'true') return false;
    if (!el.getClientRects().length) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.pointerEvents === 'none' || +cs.opacity === 0) return false;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    // On screen: something else (a panel, a dialog) must not be lying over it.
    if (x >= 0 && y >= 0 && x < innerWidth && y < innerHeight) {
      const top = document.elementFromPoint(x, y);
      if (!top || !(top === el || el.contains(top))) return false;
    }
    return true;
  }

  function centre(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r };
  }

  function nameOf(el) {
    return el.id || el.dataset.go || el.dataset.index || el.dataset.i ||
      el.getAttribute('aria-label') || (el.textContent || '').trim().slice(0, 30);
  }

  function menu(opts) {
    addStyle();
    const step = tracker();
    let shown = false, cur = null, lastName = null, lastAt = null;

    const list = () => [...document.querySelectorAll(FOCUSABLE)].filter(usable);
    const isText = (el) => el && (el.tagName === 'TEXTAREA' ||
      (el.tagName === 'INPUT' && !/^(button|submit|checkbox|radio|range)$/i.test(el.type)));

    function set(el) {
      if (cur && cur !== el) cur.classList.remove('pad-focus');
      cur = el;
      if (!el) return;
      lastName = nameOf(el); lastAt = centre(el);
      if (shown) el.classList.add('pad-focus');
      try { el.focus({ preventScroll: true }); } catch (_) {}
      try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_) {}
    }

    function pickDefault() {
      const all = list();
      if (!all.length) return null;
      // Same button again after the screen was redrawn, if it is still there.
      if (lastName) {
        const same = all.find((el) => nameOf(el) === lastName);
        if (same) return same;
      }
      return all.find((el) => el.hasAttribute('data-pad-default')) ||
        all.find((el) => el.classList.contains('next')) ||
        all.find((el) => el.classList.contains('big')) ||
        all.find((el) => !el.hasAttribute('data-pad-back')) || all[0];
    }

    function move(d) {
      if (!cur || !cur.isConnected || !usable(cur)) { set(pickDefault()); return; }
      const a = centre(cur);
      let best = null, bestScore = Infinity;
      for (const el of list()) {
        if (el === cur) continue;
        const b = centre(el);
        const dx = b.x - a.x, dy = b.y - a.y;
        const along = d === 'left' ? -dx : d === 'right' ? dx : d === 'up' ? -dy : dy;
        if (along <= 6) continue;
        let across = d === 'left' || d === 'right' ? Math.abs(dy) : Math.abs(dx);
        // Overlapping in the other direction (same row or column) costs nothing.
        const overlap = d === 'left' || d === 'right'
          ? b.r.top < a.r.bottom && b.r.bottom > a.r.top
          : b.r.left < a.r.right && b.r.right > a.r.left;
        if (overlap) across = 0;
        const score = along + across * 2.2;
        if (score < bestScore) { bestScore = score; best = el; }
      }
      if (best) set(best);
    }

    function press() {
      if (!cur || !cur.isConnected || !usable(cur)) { set(pickDefault()); return; }
      if (isText(cur)) { cur.focus(); return; }
      cur.click();
    }

    function back() {
      const marked = list().filter((el) => el.hasAttribute('data-pad-back'));
      if (marked.length) { marked[marked.length - 1].click(); return true; }
      if (opts.exit) { opts.exit(); return true; }
      return false;
    }

    function show(on) {
      shown = on;
      if (cur) cur.classList.toggle('pad-focus', on);
    }

    addEventListener('pointerdown', () => show(false), true);

    addEventListener('keydown', (e) => {
      if (!opts.active()) return;
      const k = e.key;
      const text = isText(document.activeElement);
      let handled = true;
      if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') {
        if (text && (k === 'ArrowLeft' || k === 'ArrowRight')) return;
        show(true);
        move(k.slice(5).toLowerCase());
      } else if (k === 'Enter' || k === 'NumpadEnter') {
        if (text) return;
        show(true); press();
      } else if (k === 'Escape' || k === 'GoBack' || k === 'BrowserBack' || (k === 'Backspace' && !text)) {
        back();
      } else handled = false;
      if (handled) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);

    function loop(t) {
      requestAnimationFrame(loop);
      const s = read();
      const ev = step(s, t);
      if (!opts.active()) { if (cur) { cur.classList.remove('pad-focus'); cur = null; } return; }
      if (ev.any) {
        if (!shown) show(true);
        if (ev.dir) move(ev.dir);
        if (ev.press.a) press();
        if (ev.press.b) back();
      }
      if (shown && (!cur || !cur.isConnected || !usable(cur))) {
        const el = pickDefault();
        if (el) set(el); else cur = null;
      }
    }
    requestAnimationFrame(loop);

    return { back, show };
  }

  window.PadNav = { read, tracker, menu };
})();
