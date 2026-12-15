/**
 * weather.js — the skies and the weather of the themed levels: the aurora and
 * the snow of the frost (level thirty-one), the stars, shooting stars and
 * fireflies of the night (thirty-two), the rising sparks of the ember
 * sunset (thirty-three), and the polar night's aurora, stars and snow
 * together (thirty-four).
 *
 * All of it is decoration, drawn from level time and the camera alone, so it
 * is the same on every attempt and nothing in it is ever saved or simulated.
 * None of it touches the ball or anything the ball can touch. Every colour
 * comes from CONFIG.COLOURS, and none of them can be taken for the ball.
 *
 * Three layers, so main.js only has to call each at its place:
 *   drawSkyBack  — behind the sun and the clouds (aurora, stars);
 *   drawWorldFx  — in world space, among the level (fireflies);
 *   drawSkyFront — over the world, under the controls (snow, sparks).
 */

/** A plain, stateless pseudo-random value in [0, 1) for a number. */
function hash(n) {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Wrap `v` into [0, m). */
const wrap = (v, m) => ((v % m) + m) % m;

// Which weather each theme has. The polar night (level thirty-four) has the
// frost's aurora and snow under the night's stars.
const FX = {
  frost: ['aurora', 'snow'],
  night: ['stars', 'fireflies'],
  ember: ['sparks'],
  polar: ['aurora', 'stars', 'snow'],
};
const has = (level, fx) => (FX[level.theme] || []).includes(fx);

/**
 * Behind the sun and the clouds: frost's aurora, the night's stars and its
 * shooting star.
 */
export function drawSkyBack(ctx, view, level, cfg) {
  const { w, h, camX } = view;
  const C = cfg.COLOURS;
  const t = level.time;
  if (has(level, 'aurora')) {
    // Three slow ribbons across the top of the sky, each a band whose top
    // and bottom edges wave out of step, drifting a little with the camera.
    const bands = [[0.12, C.AURORA_A, 0.9], [0.2, C.AURORA_B, 1.3], [0.28, C.AURORA_A, 0.7]];
    bands.forEach(([top, colour, speed], i) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      const shift = camX * 0.02 + t * 18 * speed;
      for (let x = 0; x <= w; x += 12) {
        const y = h * top + Math.sin((x + shift) / 90 + i) * h * 0.04;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = w; x >= 0; x -= 12) {
        const thick = h * (0.06 + 0.04 * Math.sin((x + shift * 0.6) / 70 + t * 0.8 + i));
        ctx.lineTo(x, h * top + Math.sin((x + shift) / 90 + i) * h * 0.04 + thick);
      }
      ctx.closePath();
      ctx.fill();
    });
  }
  if (has(level, 'stars')) {
    // Stars over the top two-thirds of the sky, each twinkling at its own pace.
    ctx.fillStyle = C.STAR;
    for (let i = 0; i < 70; i++) {
      const x = wrap(hash(i) * w * 1.3 - camX * 0.01, w);
      const y = hash(i + 0.5) * h * 0.62;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.6 + hash(i + 0.25) * 2) + i));
      ctx.globalAlpha = tw;
      const r = 0.8 + hash(i + 0.75) * 1.4;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // A shooting star every six seconds, for most of a second.
    const n = Math.floor(t / 6), f = (t % 6) / 0.9;
    if (f < 1) {
      const x0 = w * (0.15 + hash(n) * 0.6), y0 = h * (0.06 + hash(n + 0.3) * 0.2);
      const x = x0 + f * w * 0.3, y = y0 + f * h * 0.14;
      const g = ctx.createLinearGradient(x - w * 0.12, y - h * 0.056, x, y);
      g.addColorStop(0, 'rgba(255, 255, 255, 0)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0.9)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.12, y - h * 0.056);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }
}

/**
 * In world space, among the level: the night's fireflies, a few to every
 * stretch of ground, drifting and glowing on and off. Placed from the world
 * x alone, so the same stretch always has the same fireflies.
 */
export function drawWorldFx(ctx, view, level, cfg) {
  if (!has(level, 'fireflies')) return;
  const C = cfg.COLOURS;
  const t = level.time;
  const CELL = 220;
  const from = Math.floor((view.worldX - view.worldW / 2) / CELL) - 1;
  const to = Math.floor((view.worldX + view.worldW / 2) / CELL) + 1;
  for (let c = from; c <= to; c++) {
    if (hash(c * 3.1) > 0.7) continue;
    const x = c * CELL + hash(c) * CELL + Math.sin(t * 0.7 + c) * 30;
    const y = 560 + hash(c + 0.4) * 170 + Math.sin(t * 1.1 + c * 2) * 18;
    const glow = 0.4 + 0.6 * Math.max(0, Math.sin(t * 1.7 + c * 1.3));
    ctx.globalAlpha = glow;
    ctx.fillStyle = C.FIREFLY_GLOW;
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.FIREFLY;
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * Over the world: frost's snow, falling and swaying and sliding past as the
 * camera moves, and the ember sunset's sparks, rising. Small and pale enough
 * never to hide the ball.
 */
export function drawSkyFront(ctx, view, level, cfg) {
  const { w, h, camX } = view;
  const C = cfg.COLOURS;
  const t = level.time;
  if (has(level, 'snow')) {
    ctx.fillStyle = C.SNOW;
    for (let i = 0; i < 70; i++) {
      const depth = 0.4 + hash(i + 0.2) * 0.6;          // nearer flakes are bigger and faster
      const fall = 30 + depth * 55;
      const y = wrap(hash(i + 0.6) * h + t * fall, h + 10) - 5;
      const x = wrap(hash(i) * w - camX * 0.25 * depth + Math.sin(t * 1.3 + i) * 14 - t * 12, w + 10) - 5;
      ctx.globalAlpha = 0.5 + depth * 0.5;
      ctx.beginPath();
      ctx.arc(x, y, 1.2 + depth * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (has(level, 'sparks')) {
    ctx.fillStyle = C.SPARK;
    for (let i = 0; i < 40; i++) {
      const rise = 35 + hash(i + 0.3) * 60;
      const life = wrap(hash(i + 0.6) * h + t * rise, h);
      const y = h - life;
      const x = wrap(hash(i) * w - camX * 0.3 + Math.sin(t * 2 + i) * 10, w);
      ctx.globalAlpha = Math.max(0, 1 - life / h) * 0.9;
      ctx.beginPath();
      ctx.arc(x, y, 1.4 + hash(i + 0.9) * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
