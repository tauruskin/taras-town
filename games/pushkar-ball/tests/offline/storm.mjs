// The objects added with levels twenty-nine to thirty-three: ice, gusts of
// wind, portals, the boss, icicles, star orbs and geysers. Each on a small
// level of its own, so a test says what the object does, not what one level
// happens to need.
const { CONFIG } = await import('../../js/config.js');
const { Ball } = await import('../../js/player.js');
const { loadLevel, windState } = await import('../../js/levels.js');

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
  id: 96, theme: 'hills',
  bounds: { w: 4000, h: 1080 },
  spawn: { x: 200, y: G - R },
  ground: [[[40, G], [3900, G]]],
  boxes: [], platforms: [],
  ...extra,
});

// --- 1. ice: a ball let go at speed slides much farther than on grass -----
console.log('\n1. ice');
{
  const slide = (extra) => {
    const level = world(extra);
    const ball = new Ball(300, G - R);
    const input = stub(); input.right = true;
    run(ball, level, input, 1.2);
    input.right = false;
    const x0 = ball.x;
    run(ball, level, input, 3);
    return ball.x - x0;
  };
  const grass = slide({});
  const ice = slide({ ice: [{ x: 200, y: G, w: 3500 }] });
  console.log(`   let go at speed: slid ${grass.toFixed(0)} on grass, ${ice.toFixed(0)} on ice`);
  if (!(ice > grass * 2)) fail(`a ball let go on ice slid ${ice.toFixed(0)}, not much more than ${grass.toFixed(0)} on grass`);
  // And it is slow to get going: a second's push gets less speed on ice.
  const start = (extra) => {
    const level = world(extra);
    const ball = new Ball(300, G - R);
    const input = stub(); input.right = true;
    run(ball, level, input, 0.25);
    return ball.vx;
  };
  const g0 = start({}), i0 = start({ ice: [{ x: 200, y: G, w: 3500 }] });
  if (!(i0 < g0 * 0.7)) fail(`a quarter second's push gave ${i0.toFixed(0)} on ice against ${g0.toFixed(0)} on grass`);
}

// --- 2. wind: it blows, warns, and goes calm, on a fixed cycle ------------
console.log('\n2. wind');
{
  const w = { x: 1000, y: G, w: 800, h: 400, dir: -1, period: 4, on: 2, phase: 0 };
  const seen = [0.5, 2.5, 3.5].map((t) => windState(w, t, CONFIG));
  console.log(`   at 0.5s, 2.5s, 3.5s: ${seen.join(', ')}`);
  if (seen.join() !== 'blow,calm,warn') fail(`the cycle read ${seen.join()}, wanted blow,calm,warn`);
  // A ball resting in a blowing stretch is pushed the wind's way...
  const level = world({ winds: [{ ...w, on: 4 }] });
  const ball = new Ball(1500, G - R);
  run(ball, level, stub(), 1);
  console.log(`   a resting ball in a gust moved ${(ball.x - 1500).toFixed(0)}`);
  if (!(ball.x < 1400)) fail(`a gust blowing left moved a resting ball only to ${ball.x.toFixed(0)}`);
  // ...and holding against it is slow going, where in the calm it rolls on.
  const against = world({ winds: [{ ...w, on: 4 }] });
  const b2 = new Ball(1100, G - R);
  const input = stub(); input.right = true;
  run(b2, against, input, 1.5);
  const calm = world({ winds: [{ ...w, phase: 0.5 }] });  // starts calm
  const b3 = new Ball(1100, G - R);
  run(b3, calm, input, 1.5);
  console.log(`   holding right for 1.5s: to ${b2.x.toFixed(0)} into the gust, ${b3.x.toFixed(0)} in the calm`);
  if (!(b2.x - 1100 < (b3.x - 1100) * 0.7)) fail(`a gust hardly held back a ball rolling into it: ${b2.x.toFixed(0)} against ${b3.x.toFixed(0)} in the calm`);
  // Outside the stretch, nothing.
  const b4 = new Ball(600, G - R);
  run(b4, level, stub(), 1);
  if (Math.abs(b4.x - 600) > 1) fail(`a ball beside the gust moved to ${b4.x.toFixed(0)}`);
}

// --- 3. portals: in one ring, out of the other, and not straight back ----
console.log('\n3. portals');
{
  const level = world({ portals: [{ a: { x: 900, y: G - R }, b: { x: 2500, y: G - R } }] });
  const ball = new Ball(600, G - R);
  const input = stub(); input.right = true;
  run(ball, level, input, 1.2);
  input.right = false;
  console.log(`   rolled into the ring at 900, now at ${ball.x.toFixed(0)}`);
  if (!(ball.x > 2450)) fail(`a ball that rolled into a ring came out at ${ball.x.toFixed(0)}, not by the other ring`);
  // Resting in the far ring does not throw it back and forth.
  const x1 = ball.x;
  run(ball, level, input, 1.5);
  if (!(ball.x > 2300)) fail(`a ball resting by the far ring was sent back to ${ball.x.toFixed(0)}`);
  if (Math.abs(ball.x - x1) > 400) fail(`a ball resting by the far ring kept moving, ${x1.toFixed(0)} to ${ball.x.toFixed(0)}`);
}

// --- 4. the boss: a stomp counts only with its crown lit ------------------
console.log('\n4. the boss');
{
  const arena = (lit) => world({
    senders: [{ id: 'a', kind: 'toggle', x: 400, y: G, face: 'right', on: lit }],
    gates: [
      { x: 1000, y: G - 280, w: 40, h: 280, boss: 'fight' },
      { x: 3000, y: G - 280, w: 40, h: 280, boss: 'won' },
    ],
    enemies: [{
      kind: 'boss', x: 2000, y: G - CONFIG.BOSS.R, dir: -1, from: 1300, to: 2700,
      arena: [1040, 3000], wake: 1100, phases: [{ needs: ['a'] }],
    }],
  });
  for (const lit of [false, true]) {
    const level = arena(lit);
    const b = level.boss;
    if (!b) { fail('a level with a boss has no level.boss'); break; }
    level.ball = new Ball(2000, G - 200);
    b.state = 'dazed'; b.stateT = 0;
    b.onStomp(level);
    console.log(`   crown ${lit ? 'lit' : 'dark'}: hp ${b.hp}, beaten ${b.defeated}`);
    if (lit && !b.defeated) fail('a stomp on a dazed boss with its crown lit did not beat it');
    if (!lit && b.hp !== 1) fail(`a stomp with its crown dark took its hp to ${b.hp}`);
    if (!lit && b.lastBounce !== CONFIG.BOSS.CLANK_BOUNCE) fail('a stomp with its crown dark did not clank');
    // The way out opens only once it is beaten.
    run(new Ball(3500, G - R), level, stub(), 2);
    const out = level.gates.find((g) => g.boss === 'won');
    if (lit && out.openT < 0.99) fail(`the way out stood ${out.openT.toFixed(2)} open after the boss was beaten`);
    if (!lit && out.openT > 0.01) fail(`the way out opened (${out.openT.toFixed(2)}) with the boss still standing`);
  }
  // Asleep, its door behind the ball is open; once it fights, it shuts.
  const level = arena(false);
  const ball = new Ball(700, G - R);
  run(ball, level, stub(), 2);
  const back = level.gates.find((g) => g.boss === 'fight');
  if (back.openT < 0.99) fail('the door into the boss stood shut before the fight');
  const input = stub(); input.right = true;
  run(ball, level, input, 1.2);
  input.right = false;
  run(ball, level, input, 3);
  console.log(`   after walking in: boss ${level.boss.state}, door ${back.openT.toFixed(2)} open`);
  if (!level.boss.fighting) fail(`walking past its wake line left the boss ${level.boss.state}`);
  if (back.openT > 0.01) fail('the door behind the ball stayed open during the fight');
}

// --- 5. icicles: rolling under at speed is past; stopping under is a heart --
console.log('\n5. icicles');
{
  const K = CONFIG.ICICLE;
  const cave = () => world({
    boxes: [{ x: 1000, y: 460, w: 1200, h: 100 }],
    icicles: [1300, 1600, 1900].map((x) => ({ x, y: 560 })),
  });
  // Full speed through: no heart lost, and all three let go behind it.
  {
    const level = cave();
    const ball = new Ball(300, G - R);
    level.ball = ball;
    const input = stub(); input.right = true;
    run(ball, level, input, 5);
    const fell = level.icicles.filter((ic) => ic.state !== 'hang' || ic.grow < 1).length;
    console.log(`   at full speed: hearts ${ball.hearts}, ${fell} of 3 let go`);
    if (ball.hits) fail(`rolling under the icicles at full speed cost ${ball.hits} heart(s)`);
    if (fell !== 3) fail(`only ${fell} of 3 icicles let go as the ball rolled under`);
  }
  // Stopping under one: a heart.
  {
    const level = cave();
    const ball = new Ball(1600, G - R);
    level.ball = ball;
    run(ball, level, stub(), 1.5);
    console.log(`   resting under one: hits ${ball.hits}`);
    if (ball.hits < 1) fail('a ball resting under an icicle was not hurt');
  }
  // One grows back after BACK once the ball has gone.
  {
    const level = cave();
    const ball = new Ball(1600, G - R);
    level.ball = ball;
    run(ball, level, stub(), 1.2);
    ball.x = 3500;
    run(ball, level, stub(), K.BACK + K.GROW + 0.3);
    const ic = level.icicles[1];
    if (ic.state !== 'hang' || ic.grow < 1) fail(`a dropped icicle had not grown back: ${ic.state} ${ic.grow.toFixed(2)}`);
  }
}

// --- 6. star orbs: a touch throws the ball up, and the orb goes out ---------
console.log('\n6. star orbs');
{
  const O = CONFIG.ORB;
  // A pit too wide for any jump, with a row of orbs over it.
  const pit = (orbs) => loadLevel({
    id: 95, theme: 'night', bounds: { w: 4000, h: 1080 },
    spawn: { x: 200, y: G - R },
    ground: [[[40, G], [1000, G]], [[1800, G], [3900, G]]],
    boxes: [], platforms: [], orbs,
  });
  const cross = (orbs) => {
    const level = pit(orbs);
    const ball = new Ball(500, G - R);
    level.ball = ball;
    const input = { left: false, right: true, jumped: false, takeJump() { if (!this.jumped && ball.x > 975) { this.jumped = true; return true; } return false; } };
    run(ball, level, input, 4);
    return { ball, level };
  };
  const without = cross([]);
  const withOrbs = cross([{ x: 1200, y: 640 }, { x: 1510, y: 640 }]);
  console.log(`   over an 800 pit: ${without.ball.deaths ? 'fell' : 'crossed'} with no orbs, ${withOrbs.ball.deaths ? 'fell' : 'crossed'} with two`);
  if (!without.ball.deaths) fail('a jump alone crossed the 800 pit, so the orbs prove nothing');
  if (withOrbs.ball.deaths) fail('a ball jumping into a row of two orbs still fell in the pit');
  // An orb goes out once used, and lights again after BACK.
  const level = pit([{ x: 600, y: G - R }]);
  const ball = new Ball(600, G - R);
  level.ball = ball;
  run(ball, level, stub(), 0.02);
  if (!(ball.vy < -O.V * 0.8)) fail(`touching an orb gave vy ${ball.vy.toFixed(0)}, not about ${-O.V}`);
  if (!(level.orbs[0].out > 0)) fail('a used orb did not go out');
  ball.x = 3000;
  run(ball, level, stub(), O.BACK + 0.1);
  if (level.orbs[0].out > 0) fail('an orb had not lit again after BACK');
}

// --- 7. geysers: lift while erupting, nothing while calm -----------------
console.log('\n7. geysers');
{
  const g = { x: 980, y: G, w: 120, h: 420, period: 4, on: 2, phase: 0 };
  const level = world({ geysers: [g] });
  const ball = new Ball(1040, G - R);
  level.ball = ball;
  run(ball, level, stub(), 1.5);
  const high = G - R - ball.y;
  console.log(`   erupting: the ball rose ${high.toFixed(0)}`);
  if (!(high > 300)) fail(`an erupting geyser lifted the ball only ${high.toFixed(0)}`);
  run(ball, level, stub(), 2.2);   // calm now: it falls back to the vent
  if (!(ball.grounded && Math.abs(ball.y - (G - R)) < 2)) fail(`after the eruption the ball was at ${ball.y.toFixed(0)}, not back on the ground`);
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nall passed');
process.exit(failures ? 1 : 0);
