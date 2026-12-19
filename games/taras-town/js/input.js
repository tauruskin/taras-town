/**
 * input.js — Touch and keyboard controls.
 *
 * The phone is the real target, so the virtual joystick comes first. It is
 * deliberately forgiving for small hands:
 *
 *   - You can start the drag ANYWHERE in the left half; the ring jumps to
 *     wherever the thumb landed instead of demanding a precise hit.
 *   - When nothing is being touched, the ring sits in a fixed resting spot
 *     so it is always visible and obvious.
 *   - A dead zone swallows tiny wobbles so the character doesn't jitter.
 *
 * Keyboard (W/A/S/D or the arrow keys, plus Space/E for the action button)
 * is supported too, mainly so the game can be tried on a computer. Both
 * feed the same direction vector, so nothing downstream knows or cares
 * which one is being used.
 *
 * All coordinates here are CSS pixels relative to the canvas element, which
 * is the same space the HUD is drawn in.
 */

import { CONFIG } from './config.js';

/**
 * Keyboard movement. W/A/S/D and the arrow keys both work.
 *
 * These produce a direction exactly like the joystick does, rather than being
 * wired separately into walking and driving. That means one control model
 * everywhere: on foot the direction is the way he walks, and in a car it is
 * the heading the car steers towards.
 */
const MOVE_KEYS = {
  w: 'up',    arrowup: 'up',
  s: 'down',  arrowdown: 'down',
  a: 'left',  arrowleft: 'left',
  d: 'right', arrowright: 'right',
};

/** Keys that press the on-screen action button (get in / out of a car). */
const ACTION_KEYS = new Set([' ', 'enter', 'e']);

const ZERO = { x: 0, y: 0, mag: 0 };

export class Input {
  constructor(canvas) {
    this.canvas = canvas;

    // Joystick state
    this.stickPointerId = null;   // which finger owns the joystick
    this.origin = { x: 0, y: 0 }; // centre of the ring right now
    this.current = { x: 0, y: 0 };// where that finger is

    // The joystick's own output. Read `this.vector` instead — it falls back
    // to the keyboard when no thumb is on the stick.
    this._stickVector = { x: 0, y: 0, mag: 0 };

    // Movement keys currently held down, as directions ('up', 'left', ...).
    this.keys = new Set();
    this._actionKeyDown = false;

    // Round action buttons. The game replaces this list every frame with
    // whatever buttons currently apply: { id, x, y, r }.
    this.buttons = [];
    this._buttonPointers = new Map();  // pointerId -> button id (held down)
    this._presses = new Set();         // buttons pressed since last checked

    // A game controller (a PS4 pad on the TV): see `_pollPad` below.
    this._padStep = null;        // PadNav.tracker(), made on first use
    this._padVector = ZERO;      // the left stick or d-pad, like the joystick
    this._padActionHeld = false; // Cross held, to draw the action button pushed
    this._padCursor = false;     // the ring is choosing among on-screen buttons
    this._padFocus = null;       // id of the button the ring is on
    this.padUsed = false;        // a controller has been used: show the ring

    this._bind();
    this._bindKeys();
  }

  /**
   * Which way the player wants to go this frame.
   *
   * A thumb on the joystick always wins; otherwise the keyboard is used. They
   * are never blended, so holding W while dragging the stick can't fight it.
   */
  get vector() {
    if (this.stickPointerId !== null) return this._stickVector;
    if (this._padVector.mag > 0) return this._padVector;
    return this._keyVector();
  }

  _keyVector() {
    let x = 0, y = 0;
    if (this.keys.has('left')) x -= 1;
    if (this.keys.has('right')) x += 1;
    if (this.keys.has('up')) y -= 1;     // screen y grows downwards
    if (this.keys.has('down')) y += 1;

    if (x === 0 && y === 0) return ZERO;

    // Normalise so diagonals aren't faster than the straight directions.
    const d = Math.hypot(x, y);
    return { x: x / d, y: y / d, mag: 1 };
  }

  _bindKeys() {
    const onKey = (e, down) => {
      if (e.repeat && down) return;      // ignore auto-repeat while held
      const k = e.key.toLowerCase();

      const dir = MOVE_KEYS[k];
      if (dir) {
        if (down) this.keys.add(dir); else this.keys.delete(dir);
        e.preventDefault();              // stop arrow keys scrolling the page
        return;
      }

      if (ACTION_KEYS.has(k)) {
        // Edge-triggered, exactly like a tap on the on-screen button.
        if (down && !this._actionKeyDown) this._presses.add('action');
        this._actionKeyDown = down;
        e.preventDefault();              // stop Space re-clicking the Play button
      }
    };

    window.addEventListener('keydown', (e) => onKey(e, true));
    window.addEventListener('keyup', (e) => onKey(e, false));

    // If the window loses focus mid-press the keyup never arrives, and the
    // player would walk off on his own for ever.
    window.addEventListener('blur', () => {
      this.keys.clear();
      this._actionKeyDown = false;
    });
  }

  /** Called each frame by the game to say which buttons exist right now. */
  setButtons(list) {
    this.buttons = list;
    this._pollPad();
  }

  // ---------------------------------------------------------------------
  // Game controller (added Dec 2026, for playing on the TV)
  // ---------------------------------------------------------------------
  //
  // Read once a frame, from setButtons, because that is the moment the list
  // of buttons for this frame is known and before any press is consumed.
  //
  // Walking: the left stick (with its strength, like the joystick) or the
  // d-pad. Cross is the action button, Triangle opens the whole-town map,
  // Options opens the shop. Square shows a yellow ring on the screen's own
  // buttons; the d-pad moves it, Cross presses what it is on, and Circle or
  // Square puts it away. Whenever the map, the shop or the furniture picker
  // is open the ring is there by itself, and Circle closes them.
  //
  // Every press goes through `_presses`, exactly like a tap, so the rest of
  // the game never learns a controller exists.
  _pollPad() {
    const P = typeof window !== 'undefined' && window.PadNav;
    if (!P) return;
    if (!this._padStep) this._padStep = P.tracker();
    const s = P.read();
    const ev = this._padStep(s, performance.now());
    if (ev.any) this.padUsed = true;

    const ids = this.buttons.map((b) => b.id);
    const close = ['map-close', 'menu-close', 'picker-close'].find((id) => ids.includes(id));
    const cursor = !!close || this._padCursor;
    this._padActionHeld = !cursor && s.a;

    if (cursor) {
      this._padVector = ZERO;
      if (ids.length === 1 && close === 'map-close') {
        // The whole-town map: any button shuts it, like a tap anywhere.
        if (ev.press.a || ev.press.b || ev.press.y || ev.press.x) this._presses.add('map-close');
        return;
      }
      if (!ids.includes(this._padFocus)) this._padFocus = this._padDefault();
      if (ev.dir) this._padMove(ev.dir);
      if (ev.press.a && this._padFocus) this._presses.add(this._padFocus);
      if (ev.press.b) {
        if (close) this._presses.add(close); else this._padCursor = false;
      }
      if (ev.press.x && !close) this._padCursor = false;
      if (ev.press.start && !close && ids.includes('menu-open')) {
        this._padCursor = false;
        this._presses.add('menu-open');
      }
      return;
    }

    // Walking or driving.
    let x = s.lx, y = s.ly, mag = Math.min(1, Math.hypot(x, y));
    if (mag === 0) {
      x = (s.right ? 1 : 0) - (s.left ? 1 : 0);
      y = (s.down ? 1 : 0) - (s.up ? 1 : 0);
      mag = x || y ? 1 : 0;
    }
    if (mag > 0) {
      const d = Math.hypot(x, y);
      this._padVector = { x: x / d, y: y / d, mag };
    } else {
      this._padVector = ZERO;
    }
    if (ev.press.a) this._presses.add('action');
    if (ev.press.y && ids.includes('minimap')) this._presses.add('minimap');
    if (ev.press.start && ids.includes('menu-open')) this._presses.add('menu-open');
    if (ev.press.x) { this._padCursor = true; this._padFocus = this._padDefault(); }
  }

  /** The button the ring starts on: the first that is not a corner button. */
  _padDefault() {
    const corner = new Set(['sound', 'music', 'menu-home', 'menu-close',
      'picker-close', 'map-close', 'menu-open', 'minimap']);
    const b = this.buttons.find((x) => !corner.has(x.id)) || this.buttons[0];
    return b ? b.id : null;
  }

  /** Move the ring to the nearest button in that direction. */
  _padMove(dir) {
    const from = this.buttons.find((b) => b.id === this._padFocus);
    if (!from) { this._padFocus = this._padDefault(); return; }
    let best = null, bestScore = Infinity;
    for (const b of this.buttons) {
      if (b === from || b.id === 'map-close') continue;
      const dx = b.x - from.x, dy = b.y - from.y;
      const along = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
      if (along <= 4) continue;
      const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
      const score = along + across * 2.2;
      if (score < bestScore) { bestScore = score; best = b; }
    }
    if (best) this._padFocus = best.id;
  }

  /**
   * The remote's Back button (and Escape): shut whatever is open, put the
   * ring away, and otherwise go back to the opening screen, the same as the
   * home button. Returns true: in the game, Back always has something to do.
   */
  padBack() {
    const ids = this.buttons.map((b) => b.id);
    const close = ['map-close', 'menu-close', 'picker-close'].find((id) => ids.includes(id));
    if (close) this._presses.add(close);
    else if (this._padCursor) this._padCursor = false;
    else if (ids.includes('menu-home')) this._presses.add('menu-home');
    return true;
  }

  /** The yellow ring round the button a controller is on. Screen pixels. */
  drawPadFocus(ctx, dpr) {
    if (!this.padUsed) return;
    const ids = this.buttons.map((b) => b.id);
    const cursor = this._padCursor ||
      ['menu-close', 'picker-close'].some((id) => ids.includes(id));
    if (!cursor) return;
    const b = this.buttons.find((x) => x.id === this._padFocus);
    if (!b || b.id === 'map-close') return;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#FFE14D';
    ctx.shadowColor = 'rgba(255,225,77,0.9)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    if (b.w !== undefined) {
      const w = b.w + 12, h = b.h + 12;
      if (ctx.roundRect) ctx.roundRect(b.x - w / 2, b.y - h / 2, w, h, 12);
      else ctx.rect(b.x - w / 2, b.y - h / 2, w, h);
    } else {
      ctx.arc(b.x, b.y, b.r + 7, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Did this button get pressed? Reading it clears it, so a single tap
   * triggers exactly one action however long the frame took.
   */
  consumePress(id) {
    if (!this._presses.has(id)) return false;
    this._presses.delete(id);
    return true;
  }

  /** Is a finger currently resting on this button? Used to draw it pushed in. */
  isHeld(id) {
    if (id === 'action' && (this._actionKeyDown || this._padActionHeld)) return true;
    for (const held of this._buttonPointers.values()) {
      if (held === id) return true;
    }
    return false;
  }

  _hitButton(p) {
    for (const b of this.buttons) {
      // A generous margin either way: a 6-year-old's aim is not precise.
      if (b.w !== undefined) {
        // A rectangle, given by its middle and its half-sizes. The map is one.
        if (Math.abs(p.x - b.x) <= b.w / 2 + 8 &&
            Math.abs(p.y - b.y) <= b.h / 2 + 8) return b;
      } else if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 12) {
        return b;
      }
    }
    return null;
  }

  // ---------------------------------------------------------------------
  // Event wiring
  // ---------------------------------------------------------------------
  _bind() {
    const c = this.canvas;

    // Pointer Events cover touch on iOS 13+ and Android Chrome, and also give
    // us mouse support for free when testing on a desktop.
    c.addEventListener('pointerdown', (e) => this._onDown(e));
    c.addEventListener('pointermove', (e) => this._onMove(e));
    c.addEventListener('pointerup', (e) => this._onUp(e));
    c.addEventListener('pointercancel', (e) => this._onUp(e));
    c.addEventListener('pointerleave', (e) => this._onUp(e));

    // Belt and braces: stop iOS Safari from scrolling, pinch-zooming or
    // double-tap-zooming the page while playing.
    const swallow = (e) => e.preventDefault();
    c.addEventListener('touchstart', swallow, { passive: false });
    c.addEventListener('touchmove', swallow, { passive: false });
    c.addEventListener('contextmenu', swallow);
  }

  /** Convert a pointer event into canvas-relative CSS pixels. */
  _pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  // ---------------------------------------------------------------------
  // Pointer handlers
  // ---------------------------------------------------------------------
  _onDown(e) {
    const p = this._pos(e);
    const halfWidth = this.canvas.clientWidth / 2;

    // Buttons are checked first, wherever they happen to be on screen.
    const hit = this._hitButton(p);
    if (hit) {
      this._buttonPointers.set(e.pointerId, hit.id);
      this._presses.add(hit.id);
      try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      return;
    }

    // Otherwise the left half of the screen drives the joystick.
    if (this.stickPointerId === null && p.x < halfWidth) {
      this.stickPointerId = e.pointerId;
      this.origin = this._clampOriginToScreen(p);
      this.current = p;
      this._recalc();
      // Keep receiving moves even if the finger slides outside the canvas.
      try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
    }
  }

  _onMove(e) {
    if (e.pointerId !== this.stickPointerId) return;
    this.current = this._pos(e);
    this._recalc();
  }

  _onUp(e) {
    if (this._buttonPointers.has(e.pointerId)) {
      this._buttonPointers.delete(e.pointerId);
      try { this.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      return;
    }

    if (e.pointerId !== this.stickPointerId) return;
    this.stickPointerId = null;
    this._stickVector = { x: 0, y: 0, mag: 0 };
    try { this.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
  }

  /**
   * Keep the joystick ring fully on screen even if the thumb lands right at
   * the very edge, so it never gets visually clipped.
   */
  _clampOriginToScreen(p) {
    const pad = CONFIG.JOYSTICK.BASE_RADIUS + 6;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    return {
      x: Math.min(Math.max(p.x, pad), w / 2 - 4),
      y: Math.min(Math.max(p.y, pad), h - pad),
    };
  }

  /** Turn (origin -> current) into a normalised direction + strength. */
  _recalc() {
    const { MAX_PUSH, DEAD_ZONE } = CONFIG.JOYSTICK;

    let dx = this.current.x - this.origin.x;
    let dy = this.current.y - this.origin.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 0.0001) {
      this._stickVector = { x: 0, y: 0, mag: 0 };
      return;
    }

    // Strength grows with distance and caps out at MAX_PUSH.
    let mag = Math.min(dist / MAX_PUSH, 1);
    if (mag < DEAD_ZONE) {
      this._stickVector = { x: 0, y: 0, mag: 0 };
      return;
    }

    // Rescale so the character starts at a crawl just past the dead zone
    // rather than jumping straight to a jog.
    mag = (mag - DEAD_ZONE) / (1 - DEAD_ZONE);

    this._stickVector = { x: dx / dist, y: dy / dist, mag };
  }

  // ---------------------------------------------------------------------
  // Drawing helpers (used by the HUD renderer)
  // ---------------------------------------------------------------------

  /** Is a finger currently on the stick? */
  get isActive() {
    return this.stickPointerId !== null;
  }

  /** Where the ring should be drawn: under the thumb, or at rest. */
  getRingCenter() {
    if (this.isActive) return this.origin;
    return {
      x: CONFIG.JOYSTICK.MARGIN_X,
      y: this.canvas.clientHeight - CONFIG.JOYSTICK.MARGIN_Y,
    };
  }

  /** Where the thumb dot should be drawn. */
  getKnobCenter() {
    const centre = this.getRingCenter();
    if (!this.isActive) return centre;

    const dx = this.current.x - this.origin.x;
    const dy = this.current.y - this.origin.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.0001) return centre;

    const capped = Math.min(dist, CONFIG.JOYSTICK.MAX_PUSH);
    return {
      x: centre.x + (dx / dist) * capped,
      y: centre.y + (dy / dist) * capped,
    };
  }
}
