/**
 * weather.js — the skies and the weather of the themed levels: the aurora and
 * the snow of the frost (level thirty-one), the stars, shooting stars and
 * fireflies of the night (thirty-two), the rising sparks of the ember
 * sunset (thirty-three), and the polar night's aurora, stars and snow
 * together (thirty-four). From thirty-five on a level's weather changes as
 * the ball goes (its `skies`): autumn leaves, rain, snow, a blizzard and
 * spring petals, each fading in and out with the colours of its sky and
 * ground, which this file also mixes (`skyAt`, `tintAt`).
 *
 * All of it is decoration, drawn from level time and the camera alone, so it
 * is the same on every attempt and nothing in it is ever saved or simulated.
 * None of it touches the ball or anything the ball can touch. Every colour
 * comes from CONFIG.COLOURS, and none of them can be taken for the ball.
 *
 * Three layers, so main.js only has to call each at its place:
 *   drawSkyBack  — behind the sun and the clouds (aurora, stars);
 *   drawWorldFx  — in world space, among the level (fireflies);
 *   drawSkyFront — over the world, under the controls (snow, sparks, leaves,
 *                  rain, the blizzard, petals).
 */

/** A plain, stateless pseudo-random value in [0, 1) for a number. */
function hash(n) {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Wrap `v` into [0, m). */
const wrap = (v, m) => ((v % m) + m) % m;

// Which weather each theme has. The polar night (level thirty-four) has the
// frost's aurora and snow under the night's stars. The themes from autumn on
// are the stretches of the levels whose weather changes as they go (35-38).
const FX = {
  frost: ['aurora', 'snow'],
  night: ['stars', 'fireflies'],
  ember: ['sparks'],
  polar: ['aurora', 'stars', 'snow'],
  autumn: ['leaves'],
  rain: ['rain'],
  blizzard: ['blizzard'],
  winter: ['snow'],
  spring: ['petals'],
};

/**
 * The weather where the camera is, as [{ theme, fx, w }] weights adding up to
 * one. A level with no `skies` has its one theme everywhere. A level with
 * them has a stretch of weather from each one's `x` on, and the next fades in
 * over SKIES.FADE px of the camera's travel past its start — so the sky, the
 * ground and the weather change as the ball goes, the same every time. A
 * stretch may name its own `fx` in place of its theme's.
 *
 * Pure and exported: main.js tints the sky and the ground from it, and the
 * tests ask it what the weather is at any x.
 */
export function skyAt(level, x, cfg) {
  const skies = level.skies || [];
  const one = (sk) => ({ theme: sk.theme, fx: sk.fx || FX[sk.theme] || [] });
  if (!skies.length) return [{ ...one({ theme: level.theme }), w: 1 }];
  let i = 0;
  while (i + 1 < skies.length && skies[i + 1].x <= x) i++;
  const f = (x - skies[i].x) / cfg.SKIES.FADE;
  if (i === 0 || f >= 1) return [{ ...one(skies[i]), w: 1 }];
  return [{ ...one(skies[i - 1]), w: 1 - f }, { ...one(skies[i]), w: f }];
}

/** How much of the weather `fx` there is where the camera is: 0 to 1. */
function amount(level, view, fx, cfg) {
  let w = 0;
  for (const s of skyAt(level, view.worldX, cfg)) if (s.fx.includes(fx)) w += s.w;
  return w;
}

/** '#RRGGBB' or 'rgba(r, g, b, a)' as [r, g, b, a]. */
export function parseColour(c) {
  if (c[0] === '#') return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 1];
  const n = c.match(/[\d.]+/g).map(Number);
  return [n[0], n[1], n[2], n[3] ?? 1];
}

/** Colours mixed by weight: [[colour, w], ...], as an 'rgba(...)'. */
export function mixColours(parts) {
  const out = [0, 0, 0, 0];
  for (const [c, w] of parts) parseColour(c).forEach((v, k) => { out[k] += v * w; });
  return `rgba(${Math.round(out[0])}, ${Math.round(out[1])}, ${Math.round(out[2])}, ${+out[3].toFixed(3)})`;
}

/**
 * A sky or hill colour for the level being played. A level with `theme:
 * 'dusk'` (some of levels 16-20) swaps the day colours for COLOURS' DUSK_
 * ones; every other level, and every key with no dusk twin, is unchanged.
 */
const DUSK = { SKY_TOP: 'DUSK_TOP', SKY_LOW: 'DUSK_LOW', SUN: 'DUSK_SUN', HILL_FARTHEST: 'DUSK_HILL_FARTHEST', HILL_FAR: 'DUSK_HILL_FAR', HILL_NEAR: 'DUSK_HILL_NEAR' };
// `theme: 'storm'` (level thirty): a stormy violet sky, a pale moon and dark hills.
const STORM = { SKY_TOP: 'STORM_TOP', SKY_LOW: 'STORM_LOW', SUN: 'STORM_SUN', HILL_FARTHEST: 'STORM_HILL_FARTHEST', HILL_FAR: 'STORM_HILL_FAR', HILL_NEAR: 'STORM_HILL_NEAR' };
// Levels thirty-one to thirty-three: a frost with snow on the ground, a
// night under a moon over dark grass, and an ember sunset over sandy rock. Their weather is
// weather.js's.
const FROST = { SKY_TOP: 'FROST_TOP', SKY_LOW: 'FROST_LOW', SUN: 'FROST_SUN', HILL_FARTHEST: 'FROST_HILL_FARTHEST', HILL_FAR: 'FROST_HILL_FAR', HILL_NEAR: 'FROST_HILL_NEAR', GROUND: 'FROST_GROUND', GROUND_EDGE: 'FROST_GROUND_EDGE' };
const NIGHT = { SKY_TOP: 'NIGHT_TOP', SKY_LOW: 'NIGHT_LOW', SUN: 'NIGHT_SUN', HILL_FARTHEST: 'NIGHT_HILL_FARTHEST', HILL_FAR: 'NIGHT_HILL_FAR', HILL_NEAR: 'NIGHT_HILL_NEAR', CLOUD: 'NIGHT_CLOUD', GROUND: 'NIGHT_GROUND', GROUND_EDGE: 'NIGHT_GROUND_EDGE' };
const EMBER = { SKY_TOP: 'EMBER_TOP', SKY_LOW: 'EMBER_LOW', SUN: 'EMBER_SUN', HILL_FARTHEST: 'EMBER_HILL_FARTHEST', HILL_FAR: 'EMBER_HILL_FAR', HILL_NEAR: 'EMBER_HILL_NEAR', GROUND: 'EMBER_GROUND', GROUND_EDGE: 'EMBER_GROUND_EDGE', CLOUD: 'EMBER_CLOUD' };
// Level thirty-four's polar night: the night's sky over the frost's snow.
const POLAR = { ...NIGHT, GROUND: 'FROST_GROUND', GROUND_EDGE: 'FROST_GROUND_EDGE' };
// Levels thirty-five to thirty-eight change their weather as they go (each
// level's `skies`): an autumn afternoon, rain, a winter's day under snow, a
// blizzard, and spring. Their weather is weather.js's.
const AUTUMN = { SKY_TOP: 'AUTUMN_TOP', SKY_LOW: 'AUTUMN_LOW', SUN: 'AUTUMN_SUN', HILL_FARTHEST: 'AUTUMN_HILL_FARTHEST', HILL_FAR: 'AUTUMN_HILL_FAR', HILL_NEAR: 'AUTUMN_HILL_NEAR', GROUND: 'AUTUMN_GROUND', GROUND_EDGE: 'AUTUMN_GROUND_EDGE', CLOUD: 'AUTUMN_CLOUD' };
const RAIN = { SKY_TOP: 'RAIN_TOP', SKY_LOW: 'RAIN_LOW', SUN: 'RAIN_SUN', HILL_FARTHEST: 'RAIN_HILL_FARTHEST', HILL_FAR: 'RAIN_HILL_FAR', HILL_NEAR: 'RAIN_HILL_NEAR', GROUND: 'AUTUMN_GROUND', GROUND_EDGE: 'AUTUMN_GROUND_EDGE', CLOUD: 'RAIN_CLOUD' };
const BLIZZARD = { SKY_TOP: 'BLIZZARD_TOP', SKY_LOW: 'BLIZZARD_LOW', SUN: 'BLIZZARD_SUN', HILL_FARTHEST: 'BLIZZARD_HILL_FARTHEST', HILL_FAR: 'BLIZZARD_HILL_FAR', HILL_NEAR: 'BLIZZARD_HILL_NEAR', GROUND: 'FROST_GROUND', GROUND_EDGE: 'FROST_GROUND_EDGE', CLOUD: 'BLIZZARD_CLOUD' };
const SPRING = { SKY_TOP: 'SPRING_TOP', SKY_LOW: 'SPRING_LOW', GROUND: 'SPRING_GROUND', GROUND_EDGE: 'SPRING_GROUND_EDGE' };
export const THEMES = { dusk: DUSK, storm: STORM, frost: FROST, night: NIGHT, ember: EMBER, polar: POLAR, autumn: AUTUMN, rain: RAIN, winter: FROST, blizzard: BLIZZARD, spring: SPRING };
export function themeColour(theme, key, cfg) {
  const C = cfg.COLOURS;
  const map = THEMES[theme];
  return map && map[key] ? C[map[key]] : C[key];
}
/**
 * A level's colour `key` where the camera is at `x`: a level whose weather
 * changes as it goes mixes the two stretches the camera is between; every
 * other level has its one theme. main.js tints with it, and the tests check
 * every mix it can make.
 */
export function tintAt(level, x, key, cfg) {
  if (!level.skies || !level.skies.length) return themeColour(level.theme, key, cfg);
  const parts = skyAt(level, x, cfg);
  if (parts.length === 1) return themeColour(parts[0].theme, key, cfg);
  return mixColours(parts.map((p) => [themeColour(p.theme, key, cfg), p.w]));
}

/**
 * Which way the blizzard blows where the camera is, and how hard (0 to 1): a
 * gust on screen drives the snow sideways, and calms with it.
 */
function blizzardWind(level, view, cfg) {
  const lo = view.worldX - view.worldW / 2, hi = view.worldX + view.worldW / 2;
  let best = { dir: -1, k: 0.25 };
  for (const wd of level.winds || []) {
    if (wd.x + wd.w < lo || wd.x > hi) continue;
    const st = windStateOf(wd, level.time, cfg);
    const k = st === 'blow' ? 1 : st === 'warn' ? 0.55 : 0.2;
    if (k > best.k) best = { dir: wd.dir, k };
  }
  return best;
}

// The wind clock, as levels.js's windState: repeated here so this file needs
// nothing from levels.js.
function windStateOf(w, t, cfg) {
  if (!w.period) return 'blow';
  const f = (((t / w.period + w.phase) % 1) + 1) % 1;
  const into = f * w.period;
  if (into < w.on) return 'blow';
  if (into > w.period - cfg.WIND.WARN) return 'warn';
  return 'calm';
}

/**
 * Behind the sun and the clouds: frost's aurora, the night's stars and its
 * shooting star.
 */
export function drawSkyBack(ctx, view, level, cfg) {
  const { w, h, camX } = view;
  const C = cfg.COLOURS;
  const t = level.time;
  const aurora = amount(level, view, 'aurora', cfg);
  if (aurora > 0) {
    ctx.globalAlpha = aurora;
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
    ctx.globalAlpha = 1;
  }
  const stars = amount(level, view, 'stars', cfg);
  if (stars > 0) {
    // Stars over the top two-thirds of the sky, each twinkling at its own pace.
    ctx.fillStyle = C.STAR;
    for (let i = 0; i < 70; i++) {
      const x = wrap(hash(i) * w * 1.3 - camX * 0.01, w);
      const y = hash(i + 0.5) * h * 0.62;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.6 + hash(i + 0.25) * 2) + i));
      ctx.globalAlpha = tw * stars;
      const r = 0.8 + hash(i + 0.75) * 1.4;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // A shooting star every six seconds, for most of a second.
    const n = Math.floor(t / 6), f = (t % 6) / 0.9;
    if (f < 1 && stars > 0.5) {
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
  const flies = amount(level, view, 'fireflies', cfg);
  if (flies <= 0) return;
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
    ctx.globalAlpha = glow * flies;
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
  const snow = amount(level, view, 'snow', cfg);
  if (snow > 0) {
    ctx.fillStyle = C.SNOW;
    for (let i = 0; i < Math.round(70 * snow); i++) {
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
  if (amount(level, view, 'sparks', cfg) > 0) {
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
  const leaves = amount(level, view, 'leaves', cfg);
  if (leaves > 0) {
    // Autumn leaves, tumbling down and across: each a small turning oval.
    const tones = [C.LEAF_A, C.LEAF_B, C.LEAF_C];
    for (let i = 0; i < Math.round(26 * leaves); i++) {
      const fall = 40 + hash(i + 0.2) * 40;
      const y = wrap(hash(i + 0.6) * h + t * fall, h + 20) - 10;
      const x = wrap(hash(i) * w - camX * 0.35 + Math.sin(t * 0.9 + i) * 40 - t * 25, w + 20) - 10;
      const a = t * (1.5 + hash(i + 0.4) * 2) + i;
      ctx.fillStyle = tones[i % 3];
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(x, y, 6, 2.6 + 2 * Math.abs(Math.sin(a)), a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const rain = amount(level, view, 'rain', cfg);
  if (rain > 0) {
    // Rain: thin slanting streaks, falling fast.
    ctx.strokeStyle = C.RAIN;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < Math.round(90 * rain); i++) {
      const y = wrap(hash(i + 0.6) * h + t * (620 + hash(i + 0.1) * 260), h + 30) - 15;
      const x = wrap(hash(i) * w - camX * 0.5 - y * 0.25, w + 20) - 10;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 16);
    }
    ctx.stroke();
  }
  const bliz = amount(level, view, 'blizzard', cfg);
  if (bliz > 0) {
    // A blizzard: thick snow driven sideways, harder while a gust on screen
    // blows, and a pale haze that comes and goes with it. Never so thick it
    // hides the ball.
    const wind = blizzardWind(level, view, cfg);
    ctx.globalAlpha = bliz * (0.35 + 0.65 * wind.k);
    ctx.fillStyle = C.BLIZZARD_HAZE;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.SNOW;
    const across = wind.dir * (120 + 520 * wind.k);
    for (let i = 0; i < Math.round(130 * bliz); i++) {
      const depth = 0.4 + hash(i + 0.2) * 0.6;
      const y = wrap(hash(i + 0.6) * h + t * (60 + depth * 90), h + 10) - 5;
      const x = wrap(hash(i) * w - camX * 0.3 * depth + t * across * depth + Math.sin(t * 2 + i) * 8, w + 10) - 5;
      ctx.globalAlpha = bliz * (0.45 + depth * 0.5);
      ctx.beginPath();
      ctx.ellipse(x, y, 1.4 + depth * 2.4 + wind.k * 2.5, 1.2 + depth * 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const petals = amount(level, view, 'petals', cfg);
  if (petals > 0) {
    // Spring: a few pale blossoms drifting on the breeze.
    ctx.fillStyle = C.PETAL;
    for (let i = 0; i < Math.round(22 * petals); i++) {
      const y = wrap(hash(i + 0.6) * h + t * (25 + hash(i + 0.2) * 25), h + 20) - 10;
      const x = wrap(hash(i) * w - camX * 0.3 + Math.sin(t * 1.1 + i) * 30 + t * 18, w + 20) - 10;
      const a = t * 1.2 + i;
      ctx.beginPath();
      ctx.ellipse(x, y, 4.5, 2.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
