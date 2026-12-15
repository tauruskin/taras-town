/**
 * ui.js — the screen-space layer: where every on-screen button is, what it
 * looks like, and whatever else is drawn over the world rather than in it.
 *
 * EVERY button position in this game comes from here, and no test may ever
 * contain a button coordinate. Taras Town broke nine suites at once by writing
 * coordinates into them, and it fails silently: the tap lands on the world
 * behind and something passes or fails for the wrong reason.
 *
 * Positions are in CSS pixels from the top-left of the canvas, which is what
 * both a pointer event and the DevTools Protocol talk in. Not world units and
 * not device pixels: the canvas is scaled by devicePixelRatio for sharpness
 * and by canvasHeight/VIEW_H for the world, and neither of those transforms
 * applies to a thumb.
 *
 * Only the drawing functions touch a canvas context, and each is handed one —
 * which is what lets Node import this file and ask where anything is, or how
 * dark the screen should be, without a browser anywhere.
 */
import { CONFIG } from './config.js';

// The order the hit test walks. Only matters if two buttons overlap, which the
// button suite forbids on every screen size, so it is really just a list.
// CONTROLS are the thumb band at the bottom; CORNERS are the two one-tap
// buttons top-right. Kept apart because `topEdge` is about the thumb band only.
const NAMES = ['left', 'right', 'jump'];
const CORNERS = ['restart', 'levels'];

export const Buttons = {
  /** Bottom-left, nearest the corner. */
  left(w, h) {
    const u = CONFIG.UI;
    return { x: u.EDGE + u.BUTTON_R, y: h - u.EDGE - u.BUTTON_R, r: u.BUTTON_R };
  },

  /** Bottom-left, just inboard of `left`. */
  right(w, h) {
    const u = CONFIG.UI;
    return { x: u.EDGE + u.BUTTON_R * 3 + u.GAP, y: h - u.EDGE - u.BUTTON_R, r: u.BUTTON_R };
  },

  /** Bottom-right, and the biggest thing on the screen. */
  jump(w, h) {
    const u = CONFIG.UI;
    return { x: w - u.EDGE - u.JUMP_R, y: h - u.EDGE - u.JUMP_R, r: u.JUMP_R };
  },

  /** Top-right, in the corner: go to level select. */
  levels(w, h) {
    const u = CONFIG.UI;
    return { x: w - u.CORNER_EDGE - u.CORNER_R, y: u.CORNER_EDGE + u.CORNER_R, r: u.CORNER_R };
  },

  /** Top-right, just inboard of `levels`: restart this level. */
  restart(w, h) {
    const u = CONFIG.UI;
    const l = Buttons.levels(w, h);
    return { x: l.x - u.CORNER_R * 2 - u.CORNER_GAP, y: l.y, r: u.CORNER_R };
  },

  /**
   * The topmost edge of the whole control band, in CSS pixels.
   *
   * Everything below this line is somewhere a thumb rests, so it is what the
   * camera has to keep the ball clear of. Asked of the buttons rather than
   * derived from CONFIG.UI by whoever needs it, for the same reason no test
   * may contain a coordinate: the moment two places compute it, one of them is
   * wrong after the next change to the layout.
   */
  topEdge(w, h) {
    return Math.min(...NAMES.map((n) => {
      const b = Buttons[n](w, h);
      return b.y - b.r;
    }));
  },

  /**
   * Which button is at this point, or null.
   *
   * The hit radius is larger than the drawn one by CONFIG.UI.HIT. A thumb is
   * not a mouse pointer, and a jump that did not happen because the press was
   * four pixels low is indistinguishable from a bug.
   */
  at(px, py, w, h) {
    for (const name of [...NAMES, ...CORNERS]) {
      const b = Buttons[name](w, h);
      const hit = b.r * CONFIG.UI.HIT;
      if ((px - b.x) ** 2 + (py - b.y) ** 2 <= hit * hit) return name;
    }
    return null;
  },

  /**
   * Draw all three.
   *
   * Called with the canvas in CSS-pixel space — the world transform must be
   * off, or the buttons scale with the level.
   *
   * @param held a Set of the names currently pressed, so a press is visible.
   *             A button that does not react leaves a player unsure whether
   *             the game heard them or the game is broken.
   */
  draw(ctx, w, h, held) {
    const C = CONFIG.COLOURS;
    for (const name of NAMES) {
      const b = Buttons[name](w, h);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = held.has(name) ? C.BUTTON_HELD : C.BUTTON;
      ctx.fill();

      // A picture, never a word. He may not read fluently, so an arrow for
      // each direction, and an arrow pointing up for jump. One triangle,
      // rotated, does all three.
      ctx.save();
      ctx.translate(b.x, b.y);
      if (name === 'left') ctx.rotate(Math.PI);
      if (name === 'jump') ctx.rotate(-Math.PI / 2);
      const s = b.r * 0.44;
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s);
      ctx.lineTo(s * 0.8, 0);
      ctx.lineTo(-s * 0.55, s);
      ctx.closePath();
      ctx.fillStyle = C.BUTTON_MARK;
      ctx.fill();
      ctx.restore();
    }

    // The corner buttons, same disc, with pictures: a curved arrow to restart,
    // a grid of squares for the levels.
    for (const name of CORNERS) {
      const b = Buttons[name](w, h);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = C.CORNER;
      ctx.fill();
      if (name === 'restart') retryArrow(ctx, b, C.CORNER_MARK);
      else gridIcon(ctx, b, C.CORNER_MARK);
    }
  },
};

/**
 * Overlay — what is drawn over the whole screen, on top of the world and
 * under the controls.
 *
 * It lives here rather than in main.js because this is the file that owns the
 * screen-space layer, and because splitting the ARITHMETIC from the drawing
 * lets Node ask "how dark should it be right now" with no canvas at all —
 * which is the only reason the dim has an offline test.
 */
export const Overlay = {
  /**
   * How dark the screen should be, 0..1, for a ball in whatever state it is
   * in. 0 whenever nothing is happening, which is almost always.
   *
   * It RISES to DEFLATE.DIM across the deflate, peaks exactly at the respawn,
   * and FALLS back to 0 across the re-inflate. So it is a single hump over one
   * failure, and the peak sits on the one frame where the ball vanishes from
   * the hole and reappears at its checkpoint — which is the frame the camera
   * snaps on. Covering that cut is half the point of the dim; the other half
   * is that failing should visibly happen rather than be a ball that
   * teleported.
   *
   * Note that the two phases are deliberately NOT normalised the same way
   * round here, unlike the squash in main.js's drawBall, where both phases run
   * a `t` from 0 to 1. Here `dying` counts DOWN towards the peak and
   * `reviving` counts DOWN away from it, so the deflate's expression is
   * inverted and the re-inflate's is not. That is the hump, and writing either
   * one to match the other by symmetry breaks it.
   */
  dim(ball) {
    const D = CONFIG.DEFLATE;
    if (ball.dying > 0) return (1 - ball.dying / D.TIME) * D.DIM;
    if (ball.reviving > 0) return (ball.reviving / D.INFLATE) * D.DIM;
    return 0;
  },

  /**
   * How visible the ball should be while invincible after a hit, 0..1. 1
   * whenever nothing is happening.
   *
   * Suppressed while `dying > 0`: a hit's invincibility timer is still
   * running through the whole squash (see player.js's `_loseHeart`, which
   * sets `iframe` on every hit including the ones that trigger a relocate),
   * and update()'s deflate branch never decrements it, so without this check
   * the squash would render at a permanently dimmed, non-flickering alpha
   * instead of the ball's normal full-opacity deflate.
   *
   * A step function rather than a fade: at CONFIG.HEALTH.IFRAME's half a
   * second, a fade barely reads at all, where an on/off flicker is what
   * tells a player "you cannot be hit again yet" in every game that has
   * i-frames.
   */
  flash(ball) {
    if (ball.dying > 0 || ball.iframe <= 0) return 1;
    const HZ = 8; // full flickers per second
    return Math.floor(ball.iframe * HZ * 2) % 2 === 0 ? 0.35 : 1;
  },

  /**
   * Paint that darkness over everything.
   *
   * Called with the canvas in CSS-pixel space and the world transform off, so
   * it covers the whole screen at any zoom, and called BEFORE the buttons so
   * the controls never dim: a control that fades looks broken rather than
   * paused, and this is precisely the moment a child is already jabbing at
   * them.
   *
   * save/restore rather than setting globalAlpha back to 1 by hand. Putting
   * back a literal assumes what the caller's alpha WAS, which is exactly the
   * assumption that stops being true the first time anything else in this
   * layer wants a partial alpha of its own.
   */
  drawDim(ctx, w, h, amount) {
    if (amount <= 0) return;
    ctx.save();
    ctx.globalAlpha = amount;
    ctx.fillStyle = CONFIG.COLOURS.DIM;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  },
};

/**
 * Hearts — the health HUD, top-left. Its geometry lives here for the same
 * reason every other on-screen position does: tests ask for it, and no test
 * may ever contain a coordinate.
 */
export const Hearts = {
  /** Where the i'th heart (0-indexed, filled from the left) sits. */
  at(i, w, h) {
    const H = CONFIG.HEARTS_UI;
    return { x: H.EDGE + H.R + i * (H.R * 2 + H.GAP), y: H.TOP + H.R };
  },

  /** Draw all of CONFIG.HEALTH.HEARTS, filled from the left up to `hearts`. */
  draw(ctx, w, h, hearts) {
    const C = CONFIG.COLOURS;
    for (let i = 0; i < CONFIG.HEALTH.HEARTS; i++) {
      const p = Hearts.at(i, w, h);
      heart(ctx, p.x, p.y, CONFIG.HEARTS_UI.R, i < hearts ? C.STAR_ON : C.STAR_OFF);
    }
  },
};

/**
 * Score — the running score during play, top-centre: the enemies popped so
 * far. The finish's bonuses are added on the results panel.
 */
export const Score = {
  at(w, h) {
    const S = CONFIG.SCORE;
    return { x: w / 2, y: S.HUD_TOP + S.HUD_SIZE / 2, size: S.HUD_SIZE };
  },

  draw(ctx, w, h, score) {
    const C = CONFIG.COLOURS;
    const p = Score.at(w, h);
    ctx.font = `bold ${p.size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // A dark edge under light digits, so they read over sky and ground alike.
    ctx.lineWidth = 4;
    ctx.strokeStyle = C.PANEL_INK;
    ctx.strokeText(String(score), p.x, p.y);
    ctx.fillStyle = C.STAR_ON;
    ctx.fillText(String(score), p.x, p.y);
  },
};

/** A simple heart: two lobes and a point, filled as one shape. */
function heart(ctx, cx, cy, r, colour) {
  ctx.beginPath();
  ctx.arc(cx - r * 0.5, cy - r * 0.3, r * 0.5, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.5, cy - r * 0.3, r * 0.5, 0, Math.PI * 2);
  ctx.moveTo(cx - r, cy - r * 0.1);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx + r, cy - r * 0.1);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

/**
 * Panel — the results panel shown when a level is won.
 *
 * Its geometry lives here for exactly the reason the control buttons' does:
 * the tests ask for it, and no test may ever contain a coordinate. Positions
 * are in CSS pixels from the top-left of the canvas.
 *
 * There are two buttons and no more. Retry is the curved arrow; the grid goes
 * to level select. Both are visible the whole time the panel is, because the
 * panel advances to the next level by itself and a child who wants to replay
 * the level he just enjoyed must not be carried onward regardless.
 *
 * Everything here except `draw` is arithmetic, and nothing measures anything:
 * measuring text needs a context, and this file has to stay importable in Node
 * with no browser anywhere. So the digit's box is DECLARED in config.js and
 * the drawing is made to fit it, rather than the other way round.
 */
export const Panel = {
  /**
   * The panel itself: centred across, and centred down unless that would put
   * its buttons too near the game's controls, in which case it is lifted.
   *
   * Fixed size, never clamped or scaled. It was clamped to the screen once,
   * and that was a quiet lie: its rows are placed from the top (stars, digit)
   * and from the bottom (buttons), so a panel squeezed much below its own
   * height would have laid its digit over its buttons without complaint. The
   * face needs every one of its PANEL_H pixels, and the smallest screen this
   * game supports is 280px tall, which leaves 80 to spare —
   * tests/offline/buttons.mjs proves it fits on every screen it knows.
   *
   * Lifted, rather than left centred, because on a narrow phone centring puts
   * retry right beside the right-arrow control. Those controls are switched
   * off while the panel is up, so a tap there cannot roll the ball — but that
   * is one switch in input.js, and a layout that is safe even if the switch
   * is ever forgotten costs nothing. For each panel button and each control
   * this works out the lowest the button may sit and keep CLEAR of daylight
   * between their hit circles, and moves the whole panel up by the worst of
   * them. On the screens a phone actually has that is between 0 and about
   * 13px; on 480x320 it is most of the way to the top.
   *
   * Floored to a whole pixel, which also keeps the result on the safe side of
   * the float arithmetic the button suite checks it against.
   */
  box(w, h) {
    const R = CONFIG.RESULTS;
    const reach = R.BUTTON_R * CONFIG.UI.HIT;
    const buttonsDown = R.PANEL_H - R.BUTTON_LIFT - R.BUTTON_R;
    let y = (h - R.PANEL_H) / 2;
    for (const side of [-1, 1]) {
      const px = w / 2 + side * buttonSpread();
      for (const n of NAMES) {
        const c = Buttons[n](w, h);
        const need = reach + c.r * CONFIG.UI.HIT + R.CLEAR;
        const dx = px - c.x;
        if (Math.abs(dx) >= need) continue;
        const lowest = c.y - Math.sqrt(need * need - dx * dx);
        y = Math.min(y, Math.floor(lowest - buttonsDown));
      }
    }
    // The lift stops at TOP_MARGIN, which makes 480px the narrowest width it
    // fully protects: below that the panel cannot rise far enough, and at
    // 420x280 its buttons' hit circles would overlap the controls'. That is a
    // backstop giving out, not a bug — the controls are switched off while the
    // panel is up, which is the real fix — but a screen narrower than 480px is
    // not one this game is tested on, and this line says so.
    y = Math.max(R.TOP_MARGIN, y);
    return { x: (w - R.PANEL_W) / 2, y, w: R.PANEL_W, h: R.PANEL_H };
  },

  /** Replay this level. Left of centre, low in the panel. */
  retry(w, h) {
    const R = CONFIG.RESULTS;
    const b = Panel.box(w, h);
    return {
      x: b.x + b.w / 2 - buttonSpread(),
      y: b.y + b.h - R.BUTTON_R - R.BUTTON_LIFT,
      r: R.BUTTON_R,
    };
  },

  /** To level select. Right of centre, level with retry. */
  levels(w, h) {
    const R = CONFIG.RESULTS;
    const b = Panel.box(w, h);
    return {
      x: b.x + b.w / 2 + buttonSpread(),
      y: b.y + b.h - R.BUTTON_R - R.BUTTON_LIFT,
      r: R.BUTTON_R,
    };
  },

  /** Where the i'th of the three stars is. */
  star(i, w, h) {
    const R = CONFIG.RESULTS;
    const b = Panel.box(w, h);
    return {
      x: b.x + b.w / 2 + (i - 1) * R.STAR_R * R.STAR_SPACING,
      y: b.y + R.STAR_TOP,
      r: R.STAR_R,
    };
  },

  /**
   * Where the level number goes, and how tall it is.
   *
   * A box and not just a point, so a test can check it clears the buttons and
   * stays on the panel without measuring any text — which is the only way to
   * check it at all in Node. `size` is the font's height in CSS pixels, and
   * the digit is drawn centred on `x` and middled on `y`, so its band is `y`
   * plus or minus half of `size`.
   */
  number(w, h) {
    const R = CONFIG.RESULTS;
    const b = Panel.box(w, h);
    return { x: b.x + b.w / 2, y: b.y + R.NUMBER_Y, size: R.NUMBER_SIZE };
  },

  /**
   * Where the level's own number goes now that the big digit is the score:
   * small, in the panel's top-left corner, clear of the row of stars.
   */
  tag(w, h) {
    const S = CONFIG.SCORE;
    const b = Panel.box(w, h);
    return { x: b.x + S.TAG_X, y: b.y + S.TAG_Y, size: S.TAG_SIZE };
  },

  /** Which of the panel's buttons is at this point, or null. */
  at(px, py, w, h) {
    for (const name of PANEL_NAMES) {
      const b = Panel[name](w, h);
      const hit = b.r * CONFIG.UI.HIT;
      if ((px - b.x) ** 2 + (py - b.y) ** 2 <= hit * hit) return name;
    }
    return null;
  },

  /**
   * Draw it.
   *
   * @param level the level's own id, small in the corner.
   * @param stars how many of three are earned: finishing, finishing within
   *              par, and finishing without losing a heart (flow.js).
   *              Empty ones are still drawn, so the picture says there is
   *              more to get.
   * @param score the big digits in the middle — digits are the one kind of
   *              text he reads reliably, and the only text this game draws.
   */
  draw(ctx, w, h, { level, stars, score = 0 }) {
    const C = CONFIG.COLOURS;
    const b = Panel.box(w, h);

    ctx.fillStyle = C.PANEL;
    roundRect(ctx, b.x, b.y, b.w, b.h, 22);
    ctx.fill();
    ctx.strokeStyle = C.PANEL_EDGE;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Three stars, filled from the left.
    for (let i = 0; i < 3; i++) {
      const s = Panel.star(i, w, h);
      star(ctx, s.x, s.y, s.r, i < stars ? C.STAR_ON : C.STAR_OFF);
    }

    // The score. `textAlign`/`textBaseline` are set every time rather
    // than once at the top of the file, because this context is shared with
    // the whole of the world drawing and cannot be assumed to be in any
    // particular state — and because setting them here is what makes
    // `Panel.number`'s promise (centred on x, middled on y) actually true,
    // which is what the button suite is checking against.
    const n = Panel.number(w, h);
    ctx.fillStyle = C.PANEL_INK;
    ctx.font = `bold ${n.size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(score), n.x, n.y);

    // The level's own number, small, in the corner.
    const t = Panel.tag(w, h);
    ctx.font = `bold ${t.size}px system-ui, sans-serif`;
    ctx.fillText(String(level), t.x, t.y);

    // Retry: a curved arrow, drawn as an arc with a head on its end. Level
    // select: a grid. Pictures, never words.
    const r = Panel.retry(w, h);
    circleButton(ctx, r, C);
    retryArrow(ctx, r, C.PANEL_INK);

    // Level select: a grid of four squares, the same picture as the corner
    // button during play. The house belongs on level select.
    const lv = Panel.levels(w, h);
    circleButton(ctx, lv, C);
    gridIcon(ctx, lv, C.PANEL_INK);
  },
};

/**
 * How far either panel button's centre is from the middle of the panel.
 * One function, because `box` has to know it to lift the panel clear of the
 * controls BEFORE the buttons exist, and two copies of the expression would
 * let the lift and the buttons disagree about where the buttons are.
 */
function buttonSpread() {
  const R = CONFIG.RESULTS;
  return R.BUTTON_R + R.GAP / 2;
}

// The order Panel.at walks. Same shape as NAMES above, and the same reason:
// it only matters if two of them overlap, which the button suite forbids on
// every screen size.
const PANEL_NAMES = ['retry', 'levels'];

/** The disc a panel button's picture sits on. */
function circleButton(ctx, b, C) {
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fillStyle = C.STAR_OFF;
  ctx.fill();
}

/**
 * A curved arrow: an arc with a head on its end. Shared by the panel's retry
 * and the restart corner button, so the two can never come to look different.
 * Proportional to the disc, line width included.
 */
function retryArrow(ctx, b, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2, b.r * 0.12);
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r * 0.5, Math.PI * 0.35, Math.PI * 1.75);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(b.x + b.r * 0.5, b.y - b.r * 0.32);
  ctx.lineTo(b.x + b.r * 0.16, b.y - b.r * 0.2);
  ctx.lineTo(b.x + b.r * 0.52, b.y + b.r * 0.06);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

/** Four squares in a two-by-two grid: "all the levels". */
function gridIcon(ctx, b, colour) {
  const s = b.r * 0.3, g = b.r * 0.14;
  ctx.fillStyle = colour;
  for (const dx of [-1, 1]) {
    for (const dy of [-1, 1]) {
      ctx.fillRect(b.x + (dx < 0 ? -s - g / 2 : g / 2), b.y + (dy < 0 ? -s - g / 2 : g / 2), s, s);
    }
  }
}

/** A rounded rectangle, as a path — the caller fills or strokes it. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A five-pointed star, filled. Ten points, alternating in and out. */
function star(ctx, cx, cy, r, colour) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}
