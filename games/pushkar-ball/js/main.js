/**
 * main.js — canvas sizing, the one-tap start, the loop, and the drawing of
 * the world.
 *
 * This file holds the loop and the drawing, and nothing else. Taras Town's
 * main.js reached 1800 lines by becoming the place anything went when it had
 * no obvious home; that is a cost being paid there, not a pattern to copy.
 * The on-screen controls live in ui.js, the physics in physics.js, the ball's
 * feel in player.js, and every number in config.js.
 *
 * Everything drawn here is drawn with shapes. There is no image file in this
 * game and there is not going to be one.
 */
import { CONFIG } from './config.js';
import { LEVELS } from './levels.js';
import { Camera } from './camera.js';
import { Input } from './input.js';
import './padnav.js';
import { Buttons, Overlay, Panel, Hearts, Score } from './ui.js';
import { Flow } from './flow.js';
import { loadProgress, saveProgress, markWon, loadBest, saveBest, recordBest } from './save.js';
import { drawSpikes } from './hazards.js';
import { drawEnemies } from './enemies.js';
import { drawWires, drawSenders, drawReceivers } from './circuits.js';
import { windState, geyserState } from './levels.js';
import { drawSkyBack, drawWorldFx, drawSkyFront, tintAt } from './weather.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let cssW = 0, cssH = 0;      // the canvas in CSS pixels
// The current level's world, ball and camera, rebuilt on every level by
// `levelBegan` and read by the drawing below. `camera` is declared up here so
// that `resize` can tell it its bias, which happens before the first level
// exists — a `let` read before assignment is `undefined` rather than an error,
// which is what the guard in `resize` relies on.
let level, ball, camera;
let scale = 1;               // world units -> CSS pixels
let viewW = 0, viewH = 0;    // the visible world, in world units

function resize() {
  // Capped: a 4x device pixel ratio quadruples the pixels drawn for a
  // difference nobody can see on a phone held at arm's length.
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Every screen sees the same amount of world VERTICALLY. A small phone
  // therefore sees a little less horizontally, rather than seeing less of the
  // level — a platformer where the small screen shows less is secretly harder
  // on the small screen, which is not a difficulty anyone chose.
  scale = cssH / CONFIG.VIEW_H;
  viewH = CONFIG.VIEW_H;
  viewW = cssW / scale;

  // Rotating a tablet changes where the camera should aim. Guarded because
  // `resize` runs once before there is a camera to tell.
  if (camera) aimCamera();
}

/**
 * Tell the camera how far below the ball to aim, for this screen.
 *
 * It depends on the screen because the two things that want to decide it
 * disagree: the horizon wants a fraction of the height, and the thumb buttons
 * want a fixed number of pixels. One function, called from both places that
 * need it — every resize, and every new camera — so the two cannot drift.
 */
function aimCamera() {
  camera.biasY = Camera.biasFor(cssH, scale, CONFIG.BALL.R, cssW);
}
window.addEventListener('resize', resize);
resize();

const input = new Input(canvas);


/**
 * A level has just begun — the first, the next one, or a retry. The flow has
 * built the world and the ball; the camera is the part that needs the screen,
 * so it is built here.
 */
function levelBegan(f) {
  level = f.level;
  ball = f.ball;
  camera = new Camera(level);
  // The bias BEFORE the snap, and this is the line that is easy to leave out.
  // A fresh Camera carries only its own default guess at `biasY`. Snapping
  // on that guess would start the level with the horizon back at the middle
  // of the screen, and on a short phone with the ball parked under a thumb
  // button. `resize` cannot be relied on to have told it: it only tells the
  // camera that exists when the screen changes, and this one did not exist
  // until a moment ago. The bug this prevents would be invisible on level one
  // in testing and waiting on level two.
  aimCamera();
  // Snapped, not eased: the first frame of a new level should be the new level
  // and not a swoop in from wherever the last one ended.
  camera.snap(ball);
  camera.update(CONFIG.STEP, ball, viewW, viewH);
}

// Progress, from the device's own storage. Reaching `localStorage` can itself
// throw in a locked-down browser, so even getting hold of it is guarded; a
// null store simply means a game with no memory, which save.js handles.
const store = (() => { try { return window.localStorage; } catch (_) { return null; } })();
let progress = loadProgress(store, LEVELS);
// Each level's best score and stars, kept apart from `progress` (save.js).
let best = loadBest(store, LEVELS);

// Winning, the results panel, retry and moving on all live in flow.js, where
// node can test them. This file keeps the loop, the camera and the drawing.
const flow = new Flow(input, {
  levels: LEVELS,
  onStart: levelBegan,
  onWin: (f) => {
    progress = markWon(progress, f.levelIndex, LEVELS);
    saveProgress(store, progress);
    best = recordBest(best, LEVELS[f.levelIndex].id, f.result);
    saveBest(store, best);
  },
});
// Level one is loaded behind the screens so the canvas always has a world to
// draw; nothing is simulated until a tile is chosen.
flow.start(0);

// The loop's clock. Declared here, above `play`, which resets it.
let last = 0, accumulator = 0;

// The world is drawn from the first frame, behind the screens, so the tap on
// a tile reveals a level rather than a blank screen. Only the simulation waits.
let playing = false;
const startScreen = document.getElementById('start-screen');
const levelsScreen = document.getElementById('levels-screen');
const grid = document.getElementById('level-grid');

const STAR = '<svg class="star" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 L30 18 L45 19 L33 29 L37 44 L24 36 L11 44 L15 29 L3 19 L18 18 Z"/></svg>';
/** Three small stars along a tile's foot, the first `n` lit. */
const pips = (n) => '<span class="pips" aria-hidden="true">' +
  [0, 1, 2].map((i) => `<svg class="pip${i < n ? ' on' : ''}" viewBox="0 0 48 48"><path d="M24 4 L30 18 L45 19 L33 29 L37 44 L24 36 L11 44 L15 29 L3 19 L18 18 Z"/></svg>`).join('') +
  '</span>';
const LOCK = '<svg class="lock" viewBox="0 0 48 48" aria-hidden="true"><path d="M14 22 V16 a10 10 0 0 1 20 0 V22 H38 V44 H10 V22 Z M19 22 H29 V16 a5 5 0 0 0 -10 0 Z"/></svg>';

/**
 * Show level select, with the tiles rebuilt from the progress as it is now.
 * Play stops and every press in flight is dropped, so a thumb that was on the
 * right arrow does not come back holding it.
 */
function showLevels() {
  playing = false;
  input.setControls(false);
  grid.replaceChildren(...LEVELS.map((data, i) => {
    const b = document.createElement('button');
    const open = i < progress.unlocked;
    const done = progress.finished.includes(data.id);
    b.className = 'tile' + (open ? '' : ' locked') + (open && !done ? ' next' : '');
    b.dataset.index = String(i);
    if (open) {
      b.setAttribute('aria-label', `Level ${data.id}`);
      b.textContent = String(data.id);
      if (done) b.insertAdjacentHTML('beforeend', STAR);
      // The best stars earned on it, as a row of three small ones.
      const got = best[data.id];
      if (got) b.insertAdjacentHTML('beforeend', pips(got.stars));
      b.addEventListener('click', () => play(i));
    } else {
      b.setAttribute('aria-label', 'Locked');
      b.disabled = true;
      b.innerHTML = LOCK;
    }
    return b;
  }));
  levelsScreen.classList.remove('hidden');
}

/** Start the level at `i` and hide level select. */
function play(i) {
  levelsScreen.classList.add('hidden');
  flow.start(i);
  accumulator = 0;
  playing = true;
}

document.getElementById('start-button').addEventListener('click', () => {
  startScreen.classList.add('hidden');
  showLevels();
  // Fullscreen is a bonus, never a requirement: a browser that refuses must
  // still give a playable game.
  try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch (_) {}
});

// Relative, with no leading slash, because GitHub Pages serves this from a
// sub-folder and a leading slash silently looks at the top of the whole site.
for (const id of ['hub-button', 'levels-hub-button']) {
  document.getElementById(id).addEventListener('click', () => {
    window.location.href = '../../index.html';
  });
}

// A controller or the TV remote on the opening screen and level select: a
// ring moves between the buttons, Cross or OK presses, Circle or Back takes
// the screen's way out (the buttons marked data-pad-back in index.html).
// During play the controller is read by input.js instead. window.tvBack is
// what the Android TV app calls when the remote's Back button is pressed:
// during play it opens level select, like the corner button.
let padMenu = null;
try {
  padMenu = window.PadNav.menu({ active: () => !playing });
} catch (_) {}
window.tvBack = () => {
  if (playing) showLevels();
  else if (padMenu) padMenu.back();
  return true;
};

// ---------------------------------------------------------------------------
// The loop
// ---------------------------------------------------------------------------

function frame(now) {
  requestAnimationFrame(frame);

  const dt = last ? Math.min((now - last) / 1000, CONFIG.MAX_FRAME) : 0;
  last = now;

  input.pollPad(playing);

  if (playing) {
    // Fixed-step, so the physics is identical on a 60Hz phone and a 144Hz
    // monitor. The clamp above is what stops a backgrounded tab handing back
    // one enormous delta and fast-forwarding the ball through the floor; the
    // step cap below is the second half of the same guard, in case a slow
    // frame ever leaves more in the accumulator than a frame can work off.
    accumulator += dt;
    let steps = 0;
    while (accumulator >= CONFIG.STEP && steps < 240) {
      // The ball puts itself back at its home when it fails, and the camera
      // has to go with it instead of easing across the whole level after it.
      //
      // The signal is the ARRIVAL, not the death, and the difference matters
      // because the intuitive version is the wrong one. A death and the
      // respawn it causes are DEFLATE.TIME apart, and the ball does not move
      // at all in between — so snapping when `deaths` changes parks the camera
      // over the empty hole the ball fell down, and then, when the ball
      // reappears at a checkpoint somewhere else entirely, the camera glides
      // the whole way there with the ball already rolling and already being
      // steered from off screen. That is exactly the glide `snap` and the
      // camera's constructor were written to remove, arriving by a different
      // route.
      //
      // `reviving` rises from 0 to DEFLATE.INFLATE in precisely the step the
      // respawn happens, so it is the honest signal and needs no new state.
      // Once the snap is at the arrival, whatever the camera was doing before
      // stops mattering: `snap` writes both coordinates outright, so it
      // re-establishes the settled resting position for the new place.
      //
      // Not covered offline — this loop needs a DOM. Task 3's browser deflate
      // suite is where it is checked, by screenshotting the ball just after it
      // comes back: a camera mid-glide puts the ball somewhere a settled
      // camera would not.
      //
      // Only when the flow did not start a new level on this step: a new ball
      // has `reviving` of 0 and a new camera was snapped in `levelBegan`.
      const before = ball, revivingBefore = ball.reviving, warpsBefore = ball.warps;
      flow.step(CONFIG.STEP);
      if (ball === before && revivingBefore === 0 && ball.reviving > 0) camera.snap(ball);
      // A portal moves the ball in one step; the camera goes with it.
      if (ball === before && ball.warps !== warpsBefore) camera.snap(ball);
      // A door or bridge the player just opened, off the edge: lean to show it.
      for (const r of level.opened) camera.reveal(r.x);

      camera.update(CONFIG.STEP, ball, viewW, viewH);
      accumulator -= CONFIG.STEP;
      steps++;
    }

    // Taps and actions once a frame rather than once a step: a press happened
    // at a moment of wall-clock time and is not something the fixed-step
    // simulation can be asked about. Taps go to the results panel, and the
    // flow ignores any that land while the level is being played; actions come
    // from the corner buttons during play, and the flow ignores those while
    // the panel is up. Either can ask for level select.
    const tap = input.takeTap();
    const action = input.takeAction();
    if ((tap && flow.tap(tap.x, tap.y, cssW, cssH) === 'levels') ||
        (action && flow.act(action) === 'levels')) {
      showLevels();
    }
    // The same two panel buttons, chosen on a controller (see input.js).
    const padPanel = input.takePadPanel();
    if (padPanel && flow.mode === 'won') {
      if (padPanel === 'retry') flow.start(flow.levelIndex);
      else showLevels();
    }
  }

  draw();
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------
function draw() {
  const C = CONFIG.COLOURS;

  const sky = ctx.createLinearGradient(0, 0, 0, cssH);
  sky.addColorStop(0, tint('SKY_TOP'));
  sky.addColorStop(1, tint('SKY_LOW'));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, cssW, cssH);

  const view = { w: cssW, h: cssH, camX: camera.x * scale, worldX: camera.x, worldW: viewW };
  drawSkyBack(ctx, view, level, CONFIG);
  drawSun();
  drawClouds();
  drawParallax();
  // The sky darkens as the boss fight goes on (level.fx.dark), and the
  // world in front of it stays bright, so the fight reads as a storm
  // gathering without ever hiding the ball.
  if (level.fx.dark > 0) {
    ctx.fillStyle = `rgba(12, 6, 30, ${level.fx.dark})`;
    ctx.fillRect(0, 0, cssW, cssH);
  }
  if (level.theme === 'storm') drawLightning();

  ctx.save();
  // World -> screen: scale, then put the camera in the middle. A boss's
  // crash shakes it for a moment (level.fx.shake).
  let sx = 0, sy = 0;
  if (level.fx.shake > 0) {
    const k = CONFIG.BOSS.SHAKE_PX * Math.min(1, level.fx.shake / CONFIG.BOSS.SHAKE);
    sx = Math.sin(level.time * 91) * k;
    sy = Math.cos(level.time * 77) * k;
  }
  ctx.translate(cssW / 2 + sx, cssH / 2 + sy);
  ctx.scale(scale, scale);
  ctx.translate(-camera.x, -camera.y);

  drawWires(ctx, level, CONFIG);
  drawFanAir();
  drawGround();
  drawWater();
  drawBelts();
  drawIce();
  drawFans();
  drawWind();
  drawPortals();
  drawGeysers();
  drawWalls();
  drawCrates();
  drawBreakables();
  drawCrumbles();
  drawCheckpoints();
  drawSenders(ctx, level, CONFIG);
  drawSpikes(ctx, level.spikes, CONFIG);
  drawEnemies(ctx, level.enemies, level.time, CONFIG, level);
  drawIcicles();
  drawOrbs();
  drawSnowballs();
  drawWorldFx(ctx, view, level, CONFIG);
  drawParticles();
  drawPlatforms();
  drawPads();
  drawGates();
  drawReceivers(ctx, level, level.time, CONFIG);
  drawBeams();
  drawGoal();
  drawBall();
  // Deep snow is drawn over the ball, so a ball rolling in a drift is down in it.
  drawDrifts();

  ctx.restore();

  drawSkyFront(ctx, view, level, CONFIG);

  // A bright flash when the boss is hit or beaten (level.fx.flash).
  if (level.fx.flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.45, level.fx.flash * 0.6)})`;
    ctx.fillRect(0, 0, cssW, cssH);
  }

  // The screen dims while the ball is deflating and lifts again as it swells
  // back up. Both halves of it belong to ui.js, which owns this screen-space
  // layer: the amount is arithmetic and is therefore testable in Node, and
  // anything else drawn over the world goes there too rather than accumulating
  // here. Drawn before the buttons, so the controls never dim.
  Overlay.drawDim(ctx, cssW, cssH, Overlay.dim(ball));

  // Both of these are outside the world transform, so they sit at a thumb's
  // size on every screen instead of scaling with the level.
  //
  // The panel goes OVER the dim, and the controls are replaced by it rather
  // than drawn under it.
  //
  // Over the dim, because the dim is what failing looks like and the panel is
  // what winning looks like: a results panel behind a wash of dark blue would
  // read as a win that had gone wrong. In practice the two never meet — a ball
  // that has won is neither deflating nor re-inflating, so the dim is zero for
  // as long as the panel is up — and the ordering is written this way so that
  // it stays right by construction rather than by that coincidence.
  //
  // INSTEAD of the controls, because rolling the ball around behind a results
  // panel is not a thing that should be possible, and because a thumb aiming
  // at the panel's own buttons would otherwise be landing on the jump button.
  if (flow.mode === 'won') {
    Panel.draw(ctx, cssW, cssH, { level: level.data.id, stars: flow.stars, score: flow.score });
  } else {
    Hearts.draw(ctx, cssW, cssH, ball.hearts);
    Score.draw(ctx, cssW, cssH, flow.liveScore);
    Buttons.draw(ctx, cssW, cssH, input.held());
  }
}

/**
 * Hills behind the level, moving slower than it.
 *
 * Drawn in screen space with the camera folded into the phase, so the bands
 * are endless and cost nothing at either end of a long level. They are also
 * drawn before the world transform is applied, which is what keeps them
 * behind the ground rather than in front of it.
 */
/**
 * The sun: a disc plus a soft glow, fixed at its own screen fraction. It
 * does not scroll with the level at all — a sun this far away wouldn't
 * visibly move as the camera pans a few thousand units.
 */
/**
 * Far-off lightning in a storm sky: every few seconds a pale fork flickers
 * behind the hills, on the level's clock, so it is the same on every try.
 */
function drawLightning() {
  const t = level.time % 4.7;
  if (t > 0.22 || Math.floor(t * 30) % 2 === 1) return;
  const n = Math.floor(level.time / 4.7);
  let x = cssW * (0.2 + ((n * 0.37) % 0.6)), y = 0;
  ctx.strokeStyle = 'rgba(230, 233, 245, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < 6; i++) {
    x += ((i * 53 + n * 17) % 40) - 20;
    y += cssH * 0.08;
    ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawSun() {
  const C = CONFIG.COLOURS;
  const S = CONFIG.SUN;
  const cx = cssW * S.X, cy = cssH * S.Y;

  const glow = ctx.createRadialGradient(cx, cy, S.R * 0.5, cx, cy, S.R * S.GLOW);
  glow.addColorStop(0, C.SUN_GLOW);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, S.R * S.GLOW, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = tint('SUN');
  ctx.beginPath();
  ctx.arc(cx, cy, S.R, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * A handful of drifting clouds, wrapped around so the band is endless — the
 * same reason the hills wrap, but as discrete puffs on a repeating spacing
 * rather than a continuous sine, since a cloud has a shape a sine doesn't.
 */
function drawClouds() {
  const C = CONFIG.COLOURS;
  const CL = CONFIG.CLOUDS;
  const spacing = cssW / CL.COUNT + CL.SIZE * 2;
  const total = spacing * CL.COUNT;
  const shift = camera.x * CL.FACTOR * scale;
  ctx.fillStyle = tint('CLOUD');
  for (let i = 0; i < CL.COUNT; i++) {
    const raw = i * spacing - shift;
    const x = ((raw % total) + total) % total - CL.SIZE;
    const y = cssH * CL.TOP + (i % 2) * CL.STAGGER;
    drawCloudPuff(x, y, CL.SIZE);
  }
}

/** One cloud: three overlapping circles, wide and flat rather than round. */
function drawCloudPuff(x, y, size) {
  ctx.beginPath();
  ctx.ellipse(x, y, size * 0.6, size * 0.32, 0, 0, Math.PI * 2);
  ctx.ellipse(x - size * 0.4, y + size * 0.08, size * 0.4, size * 0.24, 0, 0, Math.PI * 2);
  ctx.ellipse(x + size * 0.45, y + size * 0.05, size * 0.42, size * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawParallax() {
  const C = CONFIG.COLOURS;
  for (const band of CONFIG.PARALLAX) {
    ctx.fillStyle = tint(band.colour);
    ctx.beginPath();
    ctx.moveTo(0, cssH);
    const shift = camera.x * band.factor * scale;
    for (let x = 0; x <= cssW; x += 8) {
      const t = (x + shift) / band.span;
      ctx.lineTo(x, cssH * band.top + Math.sin(t) * band.amp * scale);
    }
    ctx.lineTo(cssW, cssH);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * A plain, stateless pseudo-random value in [0, 1) for a number — the
 * classic sine-based GLSL hash. Used to scatter ground texture from world
 * position alone, so the same X always draws the same rock or flower and
 * nothing has to be saved or recomputed between frames.
 */
function groundHash(n) {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

/** The ground polyline's own y at a given x, by linear interpolation. */
function yOnLine(line, x) {
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, y0] = line[i], [x1, y1] = line[i + 1];
    if (x >= x0 && x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return line[line.length - 1][1];
}

/** The closed fill outline for one ground polyline, down to the level floor. */
function groundFillPath(line) {
  ctx.beginPath();
  ctx.moveTo(line[0][0], line[0][1]);
  for (const [x, y] of line.slice(1)) ctx.lineTo(x, y);
  ctx.lineTo(line[line.length - 1][0], level.bounds.h);
  ctx.lineTo(line[0][0], level.bounds.h);
  ctx.closePath();
}

/**
 * Strata lines and rock speckle for one ground polyline, clipped to its own
 * filled shape so neither ever draws outside the dirt body regardless of
 * slope.
 */
function drawGroundDetail(line) {
  const C = CONFIG.COLOURS;
  const T = CONFIG.GROUND_TEXTURE;

  ctx.save();
  groundFillPath(line);
  ctx.clip();

  ctx.strokeStyle = C.GROUND_STRATA;
  ctx.lineWidth = 3;
  for (const depth of T.STRATA_DEPTHS) {
    ctx.beginPath();
    ctx.moveTo(line[0][0], line[0][1] + depth);
    for (const [x, y] of line.slice(1)) ctx.lineTo(x, y + depth);
    ctx.stroke();
  }

  ctx.fillStyle = C.GROUND_ROCK;
  const x0 = line[0][0], x1 = line[line.length - 1][0];
  for (let x = x0; x < x1; x += T.ROCK_SPACING) {
    const h1 = groundHash(x), h2 = groundHash(x + 0.37);
    const surface = yOnLine(line, x);
    const y = surface + T.ROCK_MIN_DEPTH + h2 * (T.ROCK_MAX_DEPTH - T.ROCK_MIN_DEPTH);
    ctx.beginPath();
    ctx.ellipse(x + h1 * T.ROCK_SPACING * 0.6, y, T.ROCK_R * (0.6 + h1 * 0.4), T.ROCK_R * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Flowers along one ground polyline's top edge, drawn with no clip in force
 * so they aren't cut off at the ground's own top boundary.
 */
function drawGroundFlowers(line) {
  const C = CONFIG.COLOURS;
  const T = CONFIG.GROUND_TEXTURE;
  const flowerColours = [C.FLOWER_A, C.FLOWER_B, C.FLOWER_C];
  const x0 = line[0][0], x1 = line[line.length - 1][0];
  for (let x = x0; x < x1; x += T.FLOWER_SPACING) {
    const h = groundHash(x + 100);
    if (h > T.FLOWER_CHANCE) continue;
    const y = yOnLine(line, x);
    ctx.fillStyle = flowerColours[Math.floor(h / T.FLOWER_CHANCE * flowerColours.length) % flowerColours.length];
    ctx.beginPath();
    ctx.arc(x, y - 4, T.FLOWER_R, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * The ground: each polyline filled down to the bottom of the level, with its
 * top edge picked out in a darker line so a slope reads as a surface.
 *
 * Filled from the level data rather than from the segments the loader made,
 * because the polyline is already the outline that wants filling and rebuilding
 * it from segments would only be the same list with the joins lost.
 */
function drawGround() {
  const C = CONFIG.COLOURS;
  for (const line of level.data.ground || []) {
    groundFillPath(line);
    ctx.fillStyle = tint('GROUND');
    ctx.fill();

    drawGroundDetail(line);
    drawGroundFlowers(line);

    ctx.beginPath();
    ctx.moveTo(line[0][0], line[0][1]);
    for (const [x, y] of line.slice(1)) ctx.lineTo(x, y);
    ctx.strokeStyle = tint('GROUND_EDGE');
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/**
 * A cosmetic water band under every gap between two ground polylines —
 * computed straight from `level.data.ground`, the same "an edge with
 * nothing continuing from it" idea tests/offline/finish.mjs's own `runner`
 * already uses to find where a jump is needed, just applied to drawing
 * instead of driving. Purely decorative: the ball still just falls through
 * a gap, exactly as it always has.
 *
 * Except where the gap has a floor: a stone box spanning it from rim to rim,
 * no higher than the lower rim — level nine's dry trench. Water drawn there
 * sat on top of the stone and told a child the crate would sink.
 */
function drawWater() {
  const C = CONFIG.COLOURS;
  const W = CONFIG.WATER;
  const lines = level.data.ground || [];
  for (let i = 0; i < lines.length - 1; i++) {
    const endA = lines[i][lines[i].length - 1];
    const startB = lines[i + 1][0];
    const gapW = startB[0] - endA[0];
    if (gapW < 20) continue;   // touching, not a real gap
    const rim = Math.min(endA[1], startB[1]);
    if (level.walls.some((b) => b.x <= endA[0] && b.x + b.w >= startB[0] && b.y >= rim)) continue;

    const top = Math.max(endA[1], startB[1]) + W.DEPTH_BELOW;
    ctx.fillStyle = C.WATER;
    ctx.fillRect(endA[0], top, gapW, level.bounds.h - top);

    ctx.strokeStyle = C.WATER_RIPPLE;
    ctx.lineWidth = 2;
    for (const dy of W.RIPPLE_OFFSETS) {
      ctx.beginPath();
      ctx.moveTo(endA[0], top + dy);
      ctx.lineTo(startB[0], top + dy);
      ctx.stroke();
    }
  }
}

/**
 * The level's boundaries: stone, not wood.
 *
 * They are boxes in the data exactly like a crate is, and they used to be drawn
 * in the same wood. That was harmless while nothing moved, and became a lie the
 * moment crates could be pushed — a child shoving fruitlessly at the end wall
 * has been told by the picture that it should give. Wood gives way; stone never does.
 */
function drawWalls() {
  const C = CONFIG.COLOURS;
  for (const b of level.walls) {
    ctx.fillStyle = C.WALL;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = C.WALL_EDGE;
    ctx.fillRect(b.x, b.y, b.w, 6);
  }
}

/**
 * The crates, at wherever they have been shoved to — `c.x`/`c.y`, never the
 * position they were declared at.
 */
function drawCrates() {
  const C = CONFIG.COLOURS;
  for (const c of level.crates) {
    ctx.fillStyle = C.CRATE;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = C.CRATE_LINE;
    ctx.lineWidth = 5;
    ctx.strokeRect(c.x + 2.5, c.y + 2.5, c.w - 5, c.h - 5);
    // Two planks, so a crate is not a plain brown rectangle.
    ctx.beginPath();
    ctx.moveTo(c.x, c.y + c.h / 3); ctx.lineTo(c.x + c.w, c.y + c.h / 3);
    ctx.moveTo(c.x, c.y + (c.h * 2) / 3); ctx.lineTo(c.x + c.w, c.y + (c.h * 2) / 3);
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

/**
 * Plank walls: a row of upright boards with daylight between them, in the
 * crate's own wood — so it reads as wood, and so as something that gives way —
 * but never a solid box, so it is never mistaken for a crate. A knock rattles
 * the drawing (never the collider) and leaves a crack for good. A broken one
 * is simply not drawn; its pieces are `level.particles`.
 */
/** A sky, hill or ground colour for the level being played, where the camera is. */
function tint(key) {
  if (!level) return CONFIG.COLOURS[key];
  return tintAt(level, camera.x, key, CONFIG);
}

/**
 * Conveyor belts: a dark band flush with the ground, rollers at each end and
 * yellow arrows sliding the way it carries, at its own speed.
 */
function drawBelts() {
  const C = CONFIG.COLOURS;
  const B = CONFIG.BELT;
  for (const bt of level.belts) {
    const top = bt.y - 4, h = 18;
    ctx.fillStyle = C.BELT;
    ctx.strokeStyle = C.BELT_EDGE;
    ctx.lineWidth = 3;
    // A long capsule: straight top and bottom, a half circle round each end.
    ctx.beginPath();
    ctx.arc(bt.x + h / 2, top + h / 2, h / 2, Math.PI / 2, Math.PI * 1.5);
    ctx.arc(bt.x + bt.w - h / 2, top + h / 2, h / 2, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.BELT_ROLLER;
    for (const x of [bt.x + h / 2, bt.x + bt.w - h / 2]) {
      ctx.beginPath();
      ctx.arc(x, top + h / 2, B.ROLLER_R * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(bt.x + h, top, bt.w - 2 * h, h);
    ctx.clip();
    const dir = Math.sign(bt.speed) || 1;
    const shift = ((level.time * bt.speed) % B.STRIPE + B.STRIPE) % B.STRIPE;
    ctx.strokeStyle = C.BELT_ARROW;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let x = bt.x - B.STRIPE + shift; x < bt.x + bt.w + B.STRIPE; x += B.STRIPE) {
      ctx.beginPath();
      ctx.moveTo(x - dir * 5, top + 4);
      ctx.lineTo(x + dir * 3, top + h / 2);
      ctx.lineTo(x - dir * 5, top + h - 4);
      ctx.stroke();
    }
    ctx.restore();
    ctx.lineCap = 'butt';
  }
}

/** A fan's grate in the ground, with its blades turning under it. */
function drawFans() {
  const C = CONFIG.COLOURS;
  for (const f of level.fans) {
    ctx.fillStyle = C.FAN_GRATE;
    ctx.fillRect(f.x, f.y - 4, f.w, 14);
    // The blade, seen edge-on: a bar that shortens and lengthens as it turns.
    // A switched fan that is off stands still, blade across.
    const turn = f.on ? Math.abs(Math.cos(level.time * 18)) : 1;
    ctx.fillStyle = C.FAN_BLADE;
    const bw = (f.w / 2 - 6) * (0.25 + 0.75 * turn);
    ctx.fillRect(f.x + f.w / 2 - bw, f.y, bw * 2, 5);
    ctx.strokeStyle = C.WALL_EDGE;
    ctx.lineWidth = 2;
    for (let x = f.x + 8; x < f.x + f.w - 4; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, f.y - 4);
      ctx.lineTo(x, f.y + 10);
      ctx.stroke();
    }
    ctx.strokeRect(f.x, f.y - 4, f.w, 14);
  }
}

/** A fan's air: pale streaks rising up its column, fading near the top. */
function drawFanAir() {
  const C = CONFIG.COLOURS;
  const F = CONFIG.FAN;
  ctx.strokeStyle = C.FAN_AIR;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const f of level.fans) {
    if (!f.on) continue;       // a switched fan that is off moves no air
    // A soft column of moving air, strongest at the fan, so it reads as a
    // place to go even before the streaks are noticed.
    const glow = ctx.createLinearGradient(0, f.y, 0, f.y - f.h);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(f.x + 6, f.y - f.h, f.w - 12, f.h);
    const n = F.STREAKS;
    for (let i = 0; i < n; i++) {
      const x = f.x + (f.w * (i + 0.5)) / n;
      // Each streak at its own height, rising and wrapping, staggered so the
      // column never looks like one row.
      const off = ((level.time * F.STREAK_SPEED + i * 0.37 * f.h) % f.h + f.h) % f.h;
      // (0.37 is not a fraction with a small denominator, so no two of the
      // streaks ever line up into a row.)
      const y = f.y - off;
      const a = 1 - off / f.h;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(level.time * 3 + i) * 4, y - 26);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}

/**
 * Ice: a pale slab flush with the ground, a darker rim along its top and a
 * few bright glints sliding slowly along it, so it reads as slippery.
 */
function drawIce() {
  const C = CONFIG.COLOURS;
  const I = CONFIG.ICE;
  for (const k of level.ice) {
    ctx.fillStyle = C.ICE;
    ctx.fillRect(k.x, k.y, k.w, I.H);
    ctx.fillStyle = C.ICE_EDGE;
    ctx.fillRect(k.x, k.y, k.w, 4);
    ctx.strokeStyle = C.ICE_SHINE;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const shift = (level.time * 20) % I.SHINE;
    for (let x = k.x + 12 + shift; x < k.x + k.w - 18; x += I.SHINE) {
      ctx.beginPath();
      ctx.moveTo(x, k.y + 9);
      ctx.lineTo(x + 12, k.y + 9);
      ctx.moveTo(x + 18, k.y + 9);
      ctx.lineTo(x + 22, k.y + 9);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
}

/**
 * Wind: while a stretch blows, pale streaks fly across it the way it blows
 * and green leaves tumble along with them. In the warning before a gust the
 * leaves lie on the ground and shiver, which is the cue to wait or hurry.
 * A small arrow flag at each end shows which way it will blow.
 */
function drawWind() {
  const C = CONFIG.COLOURS;
  const W = CONFIG.WIND;
  for (const w of level.winds) {
    const state = windState(w, level.time, CONFIG);
    // The flag on a short pole at the upwind end: it points downwind and
    // flutters while it blows, hangs while calm.
    const px = w.dir > 0 ? w.x : w.x + w.w;
    ctx.strokeStyle = C.WALL_EDGE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, w.y);
    ctx.lineTo(px, w.y - 70);
    ctx.stroke();
    const flap = state === 'blow' ? Math.sin(level.time * 25) * 5 : 0;
    const len = state === 'calm' ? 14 : 30;
    ctx.fillStyle = C.LEAF;
    ctx.beginPath();
    ctx.moveTo(px, w.y - 70);
    if (state === 'calm') {
      ctx.lineTo(px + w.dir * 6, w.y - 50);
      ctx.lineTo(px, w.y - 52);
    } else {
      ctx.lineTo(px + w.dir * len, w.y - 63 + flap);
      ctx.lineTo(px, w.y - 56);
    }
    ctx.closePath();
    ctx.fill();

    const n = W.STREAKS;
    if (state === 'blow') {
      ctx.strokeStyle = C.WIND;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const off = ((level.time * W.STREAK_SPEED + i * 0.37 * w.w) % w.w + w.w) % w.w;
        const x = w.dir > 0 ? w.x + off : w.x + w.w - off;
        const y = w.y - ((i * 0.61) % 1) * w.h * 0.9 - 14;
        const a = Math.min(1, off / 60, (w.w - off) / 60);
        ctx.globalAlpha = Math.max(0, a);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - w.dir * 46, y + Math.sin(level.time * 6 + i) * 3);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
    }
    // Leaves: flying with the gust, or shivering where they lie.
    ctx.fillStyle = C.LEAF;
    ctx.strokeStyle = C.LEAF_EDGE;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      let x, y, a;
      if (state === 'blow') {
        const off = ((level.time * W.STREAK_SPEED * 0.8 + i * 0.29 * w.w) % w.w + w.w) % w.w;
        x = w.dir > 0 ? w.x + off : w.x + w.w - off;
        y = w.y - 20 - ((i * 0.43) % 1) * w.h * 0.7 + Math.sin(level.time * 9 + i) * 10;
        a = level.time * 8 + i;
      } else {
        x = w.x + (w.w * (i + 0.5)) / 5;
        y = w.y - 6;
        a = state === 'warn' ? Math.sin(level.time * 40 + i) * 0.6 : 0.3;
        if (state === 'warn') y -= Math.abs(Math.sin(level.time * 20 + i)) * 6;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

/**
 * Portals: each pair is two rings in one colour, a dark middle and a swirl
 * of dashes turning inside, with a little dot orbiting both rings in step so
 * the two read as a pair. A ring that just sent the ball flares.
 */
function drawPortals() {
  const C = CONFIG.COLOURS;
  const P = CONFIG.PORTAL;
  for (const pr of level.portals) {
    const colour = C[pr.colour] || C.PORTAL_A;
    const flare = pr.flashT > 0 ? pr.flashT / 0.4 : 0;
    for (const ring of [pr.a, pr.b]) {
      ctx.fillStyle = C.PORTAL_CORE;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, P.R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = colour;
      ctx.lineWidth = 6 + flare * 6;
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      const spin = level.time * P.SPIN * Math.PI * 2;
      for (let i = 0; i < 3; i++) {
        const a = spin + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, P.R * (0.35 + i * 0.18), a, a + 1.6);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      const o = -spin * 0.5;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(ring.x + Math.cos(o) * (P.R + 10), ring.y + Math.sin(o) * (P.R + 10), 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * Geysers: a dark vent in the ground. While it bubbles (its warning) a few
 * bubbles rise and burst at the vent; while it erupts a pale column of
 * water stands up to its height, with spray flying up through it.
 */
function drawGeysers() {
  const C = CONFIG.COLOURS;
  const G = CONFIG.GEYSER;
  for (const g of level.geysers) {
    const state = geyserState(g, level.time, CONFIG);
    if (state === 'blow') {
      const top = g.y - g.h;
      const wob = Math.sin(level.time * 9) * 4;
      const col = ctx.createLinearGradient(0, g.y, 0, top);
      col.addColorStop(0, C.GEYSER);
      col.addColorStop(1, 'rgba(200, 240, 255, 0.15)');
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(g.x + 6, g.y);
      ctx.quadraticCurveTo(g.x - 4 + wob, (g.y + top) / 2, g.x + 4, top + 10);
      ctx.quadraticCurveTo(g.x + g.w / 2, top - 18 + wob, g.x + g.w - 4, top + 10);
      ctx.quadraticCurveTo(g.x + g.w + 4 - wob, (g.y + top) / 2, g.x + g.w - 6, g.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C.ICE_SHINE;
      for (let i = 0; i < G.DROPS; i++) {
        const off = ((level.time * 620 + i * 0.37 * g.h) % g.h + g.h) % g.h;
        const x = g.x + g.w * (0.15 + 0.7 * ((i * 0.618) % 1)) + Math.sin(level.time * 6 + i) * 6;
        ctx.globalAlpha = 1 - off / g.h;
        ctx.beginPath();
        ctx.arc(x, g.y - off, 3 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (state === 'warn') {
      ctx.strokeStyle = C.GEYSER_EDGE;
      ctx.fillStyle = C.GEYSER;
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const k = ((level.time * 1.8 + i * 0.25) % 1);
        const x = g.x + g.w * (0.2 + 0.2 * i);
        ctx.beginPath();
        ctx.arc(x, g.y - 6 - k * 40, 4 + k * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    // The vent itself, always.
    ctx.fillStyle = C.GEYSER_VENT;
    ctx.fillRect(g.x, g.y - 5, g.w, 12);
    ctx.strokeStyle = C.GEYSER_EDGE;
    ctx.lineWidth = 2;
    ctx.strokeRect(g.x, g.y - 5, g.w, 12);
  }
}

/**
 * Icicles: a long pale spike under a rock ceiling, shaking before it drops
 * and growing back from the root after it has shattered.
 */
function drawIcicles() {
  const C = CONFIG.COLOURS;
  const K = CONFIG.ICICLE;
  for (const ic of level.icicles) {
    if (ic.state === 'gone') continue;
    const shake = ic.state === 'shake' ? Math.sin(level.time * 70) * 3 : 0;
    const len = ic.len * ic.grow;
    const x = ic.x + shake, y = ic.y;
    ctx.fillStyle = C.ICICLE;
    ctx.strokeStyle = C.ICICLE_EDGE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - K.W / 2, y);
    ctx.lineTo(x + K.W / 2, y);
    ctx.lineTo(x + 3, y + len * 0.7);
    ctx.lineTo(x, y + len);
    ctx.lineTo(x - 3, y + len * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = C.ICICLE_SHINE;
    ctx.beginPath();
    ctx.moveTo(x - K.W / 4, y + 4);
    ctx.lineTo(x - 2, y + len * 0.6);
    ctx.stroke();
  }
}

/**
 * Star orbs: a glowing pale-gold ball with a star in it, pulsing; dark and
 * small while it is out.
 */
function drawOrbs() {
  const C = CONFIG.COLOURS;
  const O = CONFIG.ORB;
  for (const o of level.orbs) {
    const lit = o.out <= 0;
    const pulse = lit ? 1 + Math.sin(level.time * 5 + o.x) * 0.08 : 0.5;
    const r = O.R * pulse;
    if (lit) {
      ctx.fillStyle = C.ORB_GLOW;
      ctx.beginPath();
      ctx.arc(o.x, o.y, r * 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = lit ? 1 : 0.35;
    ctx.fillStyle = C.ORB;
    ctx.strokeStyle = C.ORB_EDGE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(o.x, o.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // A five-pointed star inside, turning slowly.
    ctx.fillStyle = C.ORB_EDGE;
    ctx.beginPath();
    const turn = level.time * 1.5;
    for (let i = 0; i < 10; i++) {
      const a = turn + (i * Math.PI) / 5 - Math.PI / 2;
      const rr = i % 2 ? r * 0.25 : r * 0.6;
      const px = o.x + Math.cos(a) * rr, py = o.y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/**
 * Crumbling planks: pale wood with cracks. Shaking before it goes, dropping
 * away once gone, and not drawn at all once it has fallen out of the level.
 */
/**
 * Snowdrifts: a soft white heap along the ground, lumpy on top, drawn over
 * the ball so one rolling through is down in the snow.
 */
function drawDrifts() {
  const C = CONFIG.COLOURS;
  const H = CONFIG.DRIFT.H;
  for (const d of level.drifts) {
    ctx.beginPath();
    ctx.moveTo(d.x - 20, d.y + 2);
    for (let x = d.x - 20; x <= d.x + d.w + 20; x += 20) {
      const edge = Math.min(1, Math.min(x - (d.x - 20), d.x + d.w + 20 - x) / 60);
      const bump = Math.sin(x * 0.045) * 4 + Math.sin(x * 0.11) * 2;
      ctx.lineTo(x, d.y - (H + bump) * edge);
    }
    ctx.lineTo(d.x + d.w + 20, d.y + 2);
    ctx.closePath();
    ctx.globalAlpha = 0.93;
    ctx.fillStyle = C.DRIFT;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = C.DRIFT_EDGE;
    ctx.lineWidth = 2;
    ctx.stroke();
    // A soft blue shade along the foot of the heap.
    ctx.fillStyle = C.DRIFT_SHADE;
    ctx.fillRect(d.x - 10, d.y - 6, d.w + 20, 6);
  }
}

/** Snowballs: a big white ball, rolling, with a few lumps that turn with it. */
function drawSnowballs() {
  const C = CONFIG.COLOURS;
  // The heap each lane's snowballs roll out of.
  for (const l of level.snowballs) {
    const w = l.r * 1.8;
    ctx.fillStyle = C.DRIFT;
    ctx.strokeStyle = C.DRIFT_EDGE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(l.x - w, l.y);
    ctx.quadraticCurveTo(l.x - w * 0.5, l.y - l.r * 1.7, l.x, l.y - l.r * 1.6);
    ctx.quadraticCurveTo(l.x + w * 0.5, l.y - l.r * 1.7, l.x + w, l.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  for (const b of level.snowballsAt()) {
    if (b.r < 1) continue;
    ctx.fillStyle = C.SNOWBALL_SHADE;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + b.r - 2, b.r * 0.9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.SNOWBALL;
    ctx.strokeStyle = C.SNOWBALL_EDGE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.SNOWBALL_SHADE;
    for (let k = 0; k < 3; k++) {
      const a = b.spin + k * 2.1;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * b.r * 0.55, b.y + Math.sin(a) * b.r * 0.55, b.r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCrumbles() {
  const C = CONFIG.COLOURS;
  const K = CONFIG.CRUMBLE;
  for (const c of level.crumbles) {
    let x = c.x, y = c.y;
    if (c.state === 'shake') x += Math.sin(c.t * 70) * K.WOBBLE;
    if (c.state === 'gone') {
      y += c.drop;
      if (y > level.bounds.h) continue;
      ctx.globalAlpha = Math.max(0, 1 - c.t / 0.8);
    }
    if (c.thin) {
      // Thin ice over water: pale and see-through, cracking as it shakes.
      ctx.fillStyle = C.THIN_ICE;
      ctx.strokeStyle = C.THIN_ICE_EDGE;
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, c.w, c.h * 0.6);
      ctx.strokeRect(x + 1, y + 1, c.w - 2, c.h * 0.6 - 2);
      ctx.strokeStyle = C.THIN_ICE_CRACK;
      ctx.beginPath();
      const n = c.state === 'solid' ? 2 : 6;
      for (let k = 0; k < n; k++) {
        const cx = x + c.w * (0.15 + 0.7 * ((k * 0.37 + c.x * 0.001) % 1));
        ctx.moveTo(cx, y + 2);
        ctx.lineTo(cx + 8, y + c.h * 0.3);
        ctx.lineTo(cx - 4, y + c.h * 0.6 - 2);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.fillStyle = C.CRUMBLE;
    ctx.strokeStyle = C.CRUMBLE_LINE;
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, c.w, c.h);
    ctx.strokeRect(x + 1, y + 1, c.w - 2, c.h - 2);
    // Cracks: a zigzag every so often, so it never reads as a solid board.
    ctx.beginPath();
    for (let k = x + 18; k < x + c.w - 10; k += 34) {
      ctx.moveTo(k, y + 2);
      ctx.lineTo(k + 6, y + c.h * 0.5);
      ctx.lineTo(k - 2, y + c.h - 2);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawBreakables() {
  const C = CONFIG.COLOURS;
  const B = CONFIG.BREAKABLE;
  for (const b of level.breakables) {
    if (b.broken) continue;
    const x0 = b.x + (b.wobbleT > 0 ? Math.sin(b.wobbleT * 60) * B.WOBBLE_PX : 0);
    const n = Math.max(1, Math.round(b.w / B.BOARD_W));
    const bw = b.w / n;
    ctx.fillStyle = C.CRATE;
    ctx.strokeStyle = C.CRATE_LINE;
    ctx.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const bx = x0 + i * bw;
      ctx.fillRect(bx + 3, b.y, bw - 6, b.h);
      ctx.strokeRect(bx + 4, b.y + 1, bw - 8, b.h - 2);
    }
    if (b.cracked) {
      // Clipped to the boards themselves. The zigzag spans the whole wall, and
      // unclipped it was drawn straight across the daylight between two
      // boards — a crack hanging in open air.
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < n; i++) ctx.rect(x0 + i * bw + 3, b.y, bw - 6, b.h);
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(x0 + b.w * 0.2, b.y + b.h * 0.15);
      ctx.lineTo(x0 + b.w * 0.6, b.y + b.h * 0.4);
      ctx.lineTo(x0 + b.w * 0.3, b.y + b.h * 0.6);
      ctx.lineTo(x0 + b.w * 0.8, b.y + b.h * 0.85);
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }
  }
}

/**
 * The checkpoints: a little flag on a pole, grey until reached and green
 * after.
 *
 * Green rather than red, and that is not a taste call — the browser suites
 * find the ball by being the only thing on screen of its hue, so a red flag
 * would be measured as part of the ball.
 */
function drawCheckpoints() {
  const C = CONFIG.COLOURS;
  const K = CONFIG.CHECKPOINT;
  const h = K.POLE_H;
  for (const c of level.checkpoints) {
    // The flag's own pole colour, not a wall's. Borrowing WALL_EDGE meant
    // retinting the scenery silently retinted every checkpoint with it.
    ctx.fillStyle = C.FLAG_POLE;
    ctx.fillRect(c.x - K.POLE_W2, c.y - h, K.POLE_W2 * 2, h);

    ctx.beginPath();
    ctx.moveTo(c.x + K.POLE_W2, c.y - h);
    ctx.lineTo(c.x + K.FLAG_OUT, c.y - h + K.FLAG_MID);
    ctx.lineTo(c.x + K.POLE_W2, c.y - h + K.FLAG_DROP);
    ctx.closePath();
    ctx.fillStyle = c.taken ? C.CHECK_ON : C.CHECK_OFF;
    ctx.fill();
  }
}

/**
 * The gate: a plain stone box, drawn at wherever its own animation has it
 * right now — `g.x`/`g.y`, never the closed position it was declared at.
 * Deliberately the same visual language `drawWalls` already uses (a flat
 * fill plus a lighter top edge), since a gate is exactly a wall except that
 * it moves.
 */
function drawGates() {
  const C = CONFIG.COLOURS;
  for (const g of level.gates) {
    ctx.fillStyle = C.WALL;
    ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.fillStyle = C.WALL_EDGE;
    ctx.fillRect(g.x, g.y, g.w, 6);
  }
}

/**
 * The balance beam: a plank rotated to its current angle around its own
 * fulcrum, plus a small stone wedge underneath as the pivot. Stone-family
 * grey, like a gate — the beam itself cannot be pushed, only ridden or
 * weighed down by a crate — never wood, which in this game always means
 * something that gives way.
 */
function drawBeams() {
  const C = CONFIG.COLOURS;
  for (const b of level.beams) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = C.BEAM;
    ctx.fillRect(-b.halfLength, -10, b.halfLength * 2, 20);
    ctx.restore();

    ctx.fillStyle = C.BEAM_PIVOT;
    ctx.beginPath();
    ctx.moveTo(b.x - 16, b.y + 18);
    ctx.lineTo(b.x + 16, b.y + 18);
    ctx.lineTo(b.x, b.y - 2);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * The moving platforms, at wherever the level's sine has them this instant —
 * `m.x` and `m.y`, never the `p.x` and `p.y` they were declared at.
 */
function drawPlatforms() {
  const C = CONFIG.COLOURS;
  for (const m of level.movers) {
    ctx.fillStyle = C.PLATFORM;
    ctx.fillRect(m.x, m.y, m.w, m.h);
    ctx.fillStyle = C.PLATFORM_EDGE;
    ctx.fillRect(m.x, m.y + m.h - 6, m.w, 6);
  }
}

/**
 * The bounce pad: two posts holding up a springy surface that squashes flat
 * the instant it is touched and eases back out — the same squash-then-
 * recover IDEA `Ball.squash()` gives the ball its own deflate animation,
 * though the mechanics differ: the ball deforms its shape on two axes,
 * this pad only moves a fixed-size ellipse up and down on one.
 *
 * `p.squashT` counts down in `Level.update`, set by player.js the instant a
 * bounce happens; this function only ever reads it.
 */
function drawPads() {
  const C = CONFIG.COLOURS;
  const B = CONFIG.BOUNCE;
  for (const p of level.pads) {
    const t = p.squashT / B.SQUASH_TIME;
    const lift = B.POST_H * (1 - t * B.SQUASH);
    const topY = p.y - lift;

    ctx.strokeStyle = C.BOUNCE_POST;
    ctx.lineWidth = B.POST_LINE_W;
    ctx.beginPath();
    ctx.moveTo(p.x + B.POST_INSET, p.y);
    ctx.lineTo(p.x + B.POST_INSET, topY);
    ctx.moveTo(p.x + p.w - B.POST_INSET, p.y);
    ctx.lineTo(p.x + p.w - B.POST_INSET, topY);
    ctx.stroke();

    ctx.fillStyle = C.BOUNCE_PAD;
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, topY, p.w / 2, B.PAD_RY, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * The pop: a handful of small triangles flying off a just-defeated enemy,
 * each pointing outward at its own fixed angle, shrinking and fading as
 * they go. `level.particles` is built once per
 * stomp in `Level.stompEnemy` and advanced every step in `Level.update`;
 * this function only ever reads it, the same read-only relationship
 * `drawPads` has with `level.pads`.
 *
 * Debris is coloured so it visibly belongs to what it came from, which is why
 * a kind whose body has its own colour names its own `popShade`. Each piece
 * carries its `shade` (COLOURS key names); the default is the usual enemy
 * violet, and broken planks use the crate's. The charger's is deliberately not `CHARGER_BODY`, which
 * `tests/browser/chargers.mjs` counts to find the charger.
 */
function drawParticles() {
  const C = CONFIG.COLOURS;
  const P = CONFIG.ENEMY.POP;
  for (const p of level.particles) {
    const t = p.life / P.LIFE;
    const s = P.SIZE * t;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.globalAlpha = t;
    ctx.beginPath();
    ctx.moveTo(s, 0);
    ctx.lineTo(-s * 0.6, s * 0.6);
    ctx.lineTo(-s * 0.6, -s * 0.6);
    ctx.closePath();
    ctx.fillStyle = C[p.shade.fill];
    ctx.fill();
    ctx.strokeStyle = C[p.shade.edge];
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * The flag at the end, waving once it has been reached.
 *
 * The wave is not decoration. A flag that does nothing when it is touched
 * leaves a child unsure whether anything happened at all, and until audio
 * arrives in phase 4 this and the panel are the whole of the reward.
 *
 * Driven by the flow's `wonFor`, which only advances while the panel is up,
 * so the flag is still before the win and still again the moment the next
 * level begins.
 */
function drawGoal() {
  if (!level.goal) return;
  const C = CONFIG.COLOURS;
  const g = level.goal;
  ctx.fillStyle = C.FLAG_POLE;
  ctx.fillRect(g.x - 3, g.y - 90, 6, 90);
  const wave = flow.mode === 'won' ? Math.sin(flow.wonFor * 9) * 10 : 0;
  ctx.beginPath();
  ctx.moveTo(g.x + 3, g.y - 90);
  ctx.lineTo(g.x + 52, g.y - 74 + wave);
  ctx.lineTo(g.x + 3, g.y - 58);
  ctx.closePath();
  ctx.fillStyle = C.FLAG;
  ctx.fill();
}

/**
 * The ball, turned by its spin, squashed if it is dying and small if it has
 * just come back.
 *
 * The two marks exist only so the turn is visible. A ball drawn as a plain
 * circle slides across the screen and looks wrong without anybody being able
 * to say why — and the roll suite reads exactly these marks moving, by
 * cropping a patch centred on the ball, to know that it turns at all.
 *
 * Failing is drawn and never simulated. Deflating goes from a round ball to a
 * flat puddle where it stood; re-inflating swells from a small ball back to a
 * round one at home. Both are a scale on the canvas rather than a change to
 * `ball.r`, because `r` is the collision radius and the physics must not care
 * what the drawing is doing — a shrinking radius would quietly drop the ball
 * through the floor it is lying on.
 */
function drawBall() {
  const C = CONFIG.COLOURS;

  // How squashed, and how big. The curve itself is the ball's own state and
  // lives on the ball, so node can assert its shape; only the transform below
  // is drawing and belongs here.
  const { sx, sy } = ball.squash();

  ctx.save();
  ctx.globalAlpha = Overlay.flash(ball);
  // Squash towards the ground it is lying on, not towards its own middle.
  // Scaling about the centre would sink a deflating ball halfway into the
  // floor as it flattened; lowering the origin by the height it loses keeps
  // its BOTTOM on the ground, which is where a puddle belongs. The same offset
  // is what makes a re-inflating ball grow upward off the floor rather than
  // out of it.
  ctx.translate(ball.x, ball.y + ball.r * (1 - sy));
  ctx.scale(sx, sy);

  ctx.beginPath();
  ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
  ctx.fillStyle = C.BALL;
  ctx.fill();

  ctx.save();
  ctx.rotate(ball.spin);
  ctx.fillStyle = C.BALL_MARK;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * ball.r * 0.45, 0, ball.r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // A highlight, which does NOT turn — light comes from the sky, not the ball.
  ctx.beginPath();
  ctx.arc(-ball.r * 0.3, -ball.r * 0.34, ball.r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = C.BALL_LIGHT;
  ctx.fill();

  ctx.restore();
}
