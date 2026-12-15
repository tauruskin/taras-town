// The weather that changes as a level goes, and the winter's objects added
// with levels thirty-five to thirty-eight: deep snowdrifts, snowball runs and
// thin ice. Each object on a small level of its own, so a test says what the
// object does, not what one level happens to need.
const { CONFIG } = await import('../../js/config.js');
const { Ball } = await import('../../js/player.js');
const { LEVELS, loadLevel, snowballsAt } = await import('../../js/levels.js');
const { skyAt, tintAt, THEMES, parseColour } = await import('../../js/weather.js');

let failures = 0;
const fail = (m) => { console.log('  FAIL: ' + m); failures++; };

const stub = () => ({ left: false, right: false, takeJump: () => false });
const run = (ball, level, input, seconds) => {
  for (let i = 0; i < Math.round(seconds / CONFIG.STEP); i++) {
    level.update(CONFIG.STEP);
    ball.update(CONFIG.STEP, input, level);
  }
};

const G = 760;
const R = CONFIG.BALL.R;
const world = (extra) => loadLevel({
  id: 95, theme: 'winter',
  bounds: { w: 5000, h: 1080 },
  spawn: { x: 200, y: G - R },
  ground: [[[40, G], [4900, G]]],
  boxes: [], platforms: [],
  ...extra,
});

// The browser tests find the ball on screen by its colour (_helpers.mjs's
// IS_BALL): nothing else drawn may pass that test.
const looksLikeBall = ([r, g, b]) => r - b > 60 && (g - b) * 4 < r - b;

// --- 1. a drift holds a rolling ball to a wade, but not a hopping one -------
console.log('\n1. snowdrifts');
{
  const D = CONFIG.DRIFT;
  const level = world({ drifts: [{ x: 1000, y: G, w: 2000 }] });
  const ball = new Ball(300, G - R);
  const input = stub(); input.right = true;
  run(ball, level, input, 1.6);
  const fast = ball.vx;
  // Into the drift and well across it.
  while (ball.x < 2000) run(ball, level, input, 0.1);
  console.log(`   rolling: ${fast.toFixed(0)} px/s on snow-free ground, ${ball.vx.toFixed(0)} px/s wading the drift`);
  if (!(fast > CONFIG.MAX_SPEED * 0.9)) fail(`the ball only reached ${fast.toFixed(0)} before the drift`);
  if (!(ball.vx <= D.MAX + 15)) fail(`a ball rolling in a drift keeps ${ball.vx.toFixed(0)} px/s, more than ${D.MAX}`);
  // Out the far side it speeds up again.
  while (ball.x < 3000) run(ball, level, input, 0.1);
  run(ball, level, input, 1);
  if (!(ball.x > 3000 && ball.vx > CONFIG.MAX_SPEED * 0.9)) fail(`past the drift the ball is at ${ball.x.toFixed(0)} doing ${ball.vx.toFixed(0)}`);

  // A ball in the air over the drift keeps its speed.
  const l2 = world({ drifts: [{ x: 1000, y: G, w: 2000 }] });
  const b2 = new Ball(1500, G - R - 100);
  b2.vx = CONFIG.MAX_SPEED;
  b2.grounded = false;
  const in2 = stub(); in2.right = true;
  run(b2, l2, in2, 0.1);
  if (!(b2.vx > CONFIG.MAX_SPEED * 0.95)) fail(`a ball flying over a drift slowed to ${b2.vx.toFixed(0)}`);
  else console.log('   a ball in the air over it keeps its speed');
  if (l2.inDrift({ x: 1500, y: G - R - 100, r: R })) fail('inDrift says a ball 100px up is in the drift');
  if (!l2.inDrift({ x: 1500, y: G - R, r: R })) fail('inDrift says a ball on the ground in the drift is not');
  if (l2.inDrift({ x: 900, y: G - R, r: R })) fail('inDrift says a ball short of the drift is in it');
}

// --- 2. snowballs: on a clock, grow out of their heap, hurt, and are jumpable --
console.log('\n2. snowballs');
{
  const S = CONFIG.SNOWBALL;
  const lane = { x: 3000, to: 1000, y: G, period: 4 };
  const level = world({ snowballs: [lane] });
  const l = level.snowballs[0];
  if (l.speed !== S.SPEED || l.r !== S.R || l.phase !== 0) fail('a snowball run did not take CONFIG.SNOWBALL\'s speed and size');
  // Where they are is a sum of time: the same every try.
  const at = (t) => snowballsAt(level.snowballs, t);
  const a = at(1), b = at(1);
  if (JSON.stringify(a) !== JSON.stringify(b)) fail('snowballsAt is not the same for the same time');
  // The run is already going when the level starts: one second in, the
  // newest is a second out of its heap and the one before it five.
  const xs = a.map((q) => Math.round(q.x)).sort((p, q) => q - p);
  if (xs.join() !== [3000 - S.SPEED, 3000 - 5 * S.SPEED].join()) fail(`one second in, the snowballs are at ${xs}, not ${3000 - S.SPEED} and ${3000 - 5 * S.SPEED}`);
  if (a.some((q) => Math.abs(q.y + q.r - G) > 0.01)) fail('a snowball does not sit on its ground');
  // A run 2000/240 = 8.3s long, one every 4s: always two or three on it.
  for (let t = 0; t < 20; t += 0.25) {
    const k = at(t).length;
    if (k < 2 || k > 3) { fail(`at t=${t} there are ${k} snowballs on the run`); break; }
  }
  // Born small and grown: none is a full-size ball the moment it appears.
  const born = at(0.01)[0];
  if (!(born.r < S.R * 0.1)) fail(`a snowball just out of its heap is already ${born.r.toFixed(1)}px`);
  if (Math.abs(at(S.GROW + 0.1)[0].r - S.R) > 0.01) fail('a snowball is not full size once grown');
  // And it crumbles away at the end of its run, not past it.
  const end = 2000 / S.SPEED;
  if (at(end - 0.01).some((q) => q.age > end - 0.05 && q.r > S.R * 0.2)) fail('a snowball at the end of its run is still big');
  if (at(end + 0.01).some((q) => q.x < 1000)) fail('a snowball rolled past the end of its run');
  console.log(`   one every ${lane.period}s at ${S.SPEED}px/s, grown in ${S.GROW}s, gone at the end`);

  // A ball standing in its way is knocked.
  const sit = world({ snowballs: [lane] });
  const still = new Ball(2000, G - R);
  run(still, sit, stub(), 6);
  if (!(still.hits >= 1)) fail('a ball standing in a snowball\'s way was never hit');
  else console.log('   a ball standing in the way is hit');

  // A ball standing where they come out is not hit by one appearing.
  const heap = world({ snowballs: [{ ...lane, x: 3000 }] });
  const at3 = new Ball(3030, G - R);
  run(at3, heap, stub(), 0.4);
  if (at3.hits) fail('a ball next to the heap was hit by a snowball the moment it appeared');

  // A ball that jumps it in time is not.
  const hop = world({ snowballs: [lane] });
  const jumper = new Ball(600, G - R);
  let pressed = false;
  const input = {
    left: false, right: true,
    takeJump() { const j = pressed; pressed = false; return j; },
  };
  for (let i = 0; i < Math.round(8 / CONFIG.STEP); i++) {
    hop.update(CONFIG.STEP);
    if (jumper.grounded) {
      for (const q of hop.snowballsAt()) {
        const gap = q.x - jumper.x;
        const rel = jumper.vx + S.SPEED;
        if (gap > 0 && rel > 60 && gap <= rel * 0.345) pressed = true;
      }
    }
    const h = jumper.hits;
    jumper.update(CONFIG.STEP, input, hop);
    if (jumper.hits > h) console.log(`   (hit at x=${jumper.x.toFixed(0)}, y=${jumper.y.toFixed(0)}, t=${hop.time.toFixed(2)})`);
  }
  if (jumper.hits) fail(`a ball jumping each snowball in time was hit ${jumper.hits} time(s)`);
  else console.log('   a ball that jumps each one in time gets past untouched');
}

// --- 3. thin ice: a crumbling plank drawn as ice -------------------------------
console.log('\n3. thin ice');
{
  const K = CONFIG.CRUMBLE;
  const level = world({
    ground: [[[40, G], [1000, G]], [[1300, G], [4900, G]]],
    crumbles: [{ x: 1000, y: G, w: 150, thin: true }, { x: 1150, y: G, w: 150, thin: true }],
  });
  if (!level.crumbles.every((c) => c.thin)) fail('thin ice lost its `thin`');
  const ball = new Ball(1075, G - R);
  run(ball, level, stub(), K.SHAKE + 0.1);
  if (level.crumbles[0].state !== 'gone') fail(`thin ice stood on is '${level.crumbles[0].state}' after ${K.SHAKE}s`);
  run(ball, level, stub(), 0.4);
  if (!(ball.y > G)) fail('a ball standing on thin ice did not go through it');
  // Rolled over at speed, it holds.
  const l2 = world({
    ground: [[[40, G], [1000, G]], [[1300, G], [4900, G]]],
    crumbles: [{ x: 1000, y: G, w: 150, thin: true }, { x: 1150, y: G, w: 150, thin: true }],
  });
  const b2 = new Ball(300, G - R);
  const in2 = stub(); in2.right = true;
  run(b2, l2, in2, 3);
  if (!(b2.x > 1500) || b2.deaths) fail(`rolling over thin ice ended at ${b2.x.toFixed(0)} with ${b2.deaths} death(s)`);
  else console.log('   stood on, it gives way; rolled over, it holds');
}

// --- 4. skies: the weather changes as the ball goes, fading over FADE ---------
console.log('\n4. changing skies');
{
  const F = CONFIG.SKIES.FADE;
  const plain = { theme: 'frost', skies: [] };
  const one = skyAt(plain, 1234, CONFIG);
  if (one.length !== 1 || one[0].theme !== 'frost' || one[0].w !== 1) fail('a level with no skies is not its one theme everywhere');
  const lv = { theme: 'autumn', skies: [{ x: 0, theme: 'autumn' }, { x: 3000, theme: 'rain' }] };
  const before = skyAt(lv, 2999, CONFIG);
  const mid = skyAt(lv, 3000 + F / 2, CONFIG);
  const after = skyAt(lv, 3000 + F, CONFIG);
  if (before.length !== 1 || before[0].theme !== 'autumn') fail('before the second sky, it is not still autumn');
  if (mid.length !== 2 || Math.abs(mid[0].w - 0.5) > 1e-9 || mid[1].theme !== 'rain') fail(`half way through the fade it is ${JSON.stringify(mid)}`);
  if (after.length !== 1 || after[0].theme !== 'rain') fail('after the fade it is not rain');
  if (!mid[1].fx.includes('rain')) fail('rain brings no rain');
  console.log(`   autumn to rain at 3000: half and half at ${3000 + F / 2}, all rain from ${3000 + F}`);
  // Every level with skies goes through at least one change, and has snow.
  const changing = LEVELS.filter((d) => d.skies && d.skies.length);
  if (changing.length < 4) fail(`only ${changing.length} level(s) change their weather`);
  for (const d of changing) {
    const themes = new Set(d.skies.map((s) => s.theme));
    if (themes.size < 2) fail(`level ${d.id} has skies but only one weather`);
    if (![...themes].some((t) => t === 'winter' || t === 'blizzard' || t === 'polar')) fail(`level ${d.id} changes weather but never to winter`);
  }
  console.log(`   ${changing.length} level(s) change their weather as they go, each with a winter stretch`);
}

// --- 5. colours: no sky, ground, mix or winter object can pass for the ball ---
console.log('\n5. colours');
{
  const C = CONFIG.COLOURS;
  const own = Object.keys(C).filter((k) => /^(AUTUMN_|RAIN|BLIZZARD_|SPRING_|LEAF_[ABC]$|PETAL$|DRIFT|SNOWBALL|THIN_ICE)/.test(k));
  for (const k of own) if (looksLikeBall(parseColour(C[k]))) fail(`COLOURS.${k} (${C[k]}) could be taken for the ball`);
  // Every colour a changing level can show, at every step of every fade.
  const keys = new Set(Object.values(THEMES).flatMap((m) => Object.keys(m)));
  let n = 0;
  for (const d of LEVELS.filter((q) => q.skies && q.skies.length)) {
    const level = loadLevel(d);
    for (let x = 0; x <= d.bounds.w; x += 25) {
      for (const key of keys) {
        n++;
        const c = tintAt(level, x, key, CONFIG);
        if (!c) { fail(`level ${d.id}: no colour for ${key} at ${x}`); continue; }
        if (looksLikeBall(parseColour(c))) fail(`level ${d.id}: ${key} at x=${x} is ${c}, which could be taken for the ball`);
      }
    }
  }
  console.log(`   ${own.length} new colours and ${n} tints along the changing levels checked against the ball's`);
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL WINTER CHECKS PASSED');
process.exit(failures ? 1 : 0);
