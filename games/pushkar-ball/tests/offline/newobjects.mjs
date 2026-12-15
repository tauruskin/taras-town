// The four objects added with levels sixteen to twenty: belts, crumbling
// planks, fans and fliers. Each on a small level of its own, so a test says
// what the object does, not what one level happens to need.
const { CONFIG } = await import('../../js/config.js');
const { Ball } = await import('../../js/player.js');
const { loadLevel } = await import('../../js/levels.js');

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
const world = (extra) => loadLevel({
  id: 97, theme: 'hills',
  bounds: { w: 3000, h: 1080 },
  spawn: { x: 200, y: G - CONFIG.BALL.R },
  ground: [[[40, G], [2900, G]]],
  boxes: [], platforms: [],
  ...extra,
});

// --- 1. a belt carries a ball that is standing still on it ----------------
console.log('\n1. belts');
for (const speed of [180, -180]) {
  const level = world({ belts: [{ x: 600, y: G, w: 800, speed }] });
  const ball = new Ball(1000, G - CONFIG.BALL.R);
  const input = stub();
  run(ball, level, input, 0.3);
  const x0 = ball.x;
  run(ball, level, input, 1);
  const moved = ball.x - x0;
  console.log(`   speed ${speed}: a ball pressing nothing moved ${moved.toFixed(0)} in 1s`);
  if (Math.abs(moved - speed) > 20) fail(`a ${speed} belt moved a resting ball ${moved.toFixed(0)} in 1s`);
}
{
  const level = world({ belts: [{ x: 600, y: G, w: 800, speed: 180 }] });
  const ball = new Ball(300, G - CONFIG.BALL.R);
  run(ball, level, stub(), 1.3);
  if (Math.abs(ball.x - 300) > 1) fail(`the ground beside a belt moved a resting ball to ${ball.x.toFixed(0)}`);
  // Rolling against a backwards belt still gets across, just slower.
  const back = world({ belts: [{ x: 600, y: G, w: 800, speed: -180 }] });
  const b2 = new Ball(300, G - CONFIG.BALL.R);
  const input = stub(); input.right = true;
  run(b2, back, input, 6);
  if (!(b2.x > 1500)) fail(`holding right against a backwards belt got only to ${b2.x.toFixed(0)}`);
}

// --- 2. a crumbling plank shakes, drops, and comes back --------------------
console.log('\n2. crumbling planks');
{
  const K = CONFIG.CRUMBLE;
  // A pit under three planks, ground both sides.
  const pit = (extra) => world({
    ground: [[[40, G], [1000, G]], [[1450, G], [2900, G]]],
    crumbles: [{ x: 1000, y: G, w: 150 }, { x: 1150, y: G, w: 150 }, { x: 1300, y: G, w: 150 }],
    ...extra,
  });
  const level = pit();
  const ball = new Ball(1075, G - CONFIG.BALL.R);
  const input = stub();
  run(ball, level, input, 0.1);
  const c = level.crumbles[0];
  if (c.state !== 'shake') fail(`a plank with the ball on it is '${c.state}', not shaking`);
  run(ball, level, input, K.SHAKE);
  if (c.state !== 'gone') fail(`a plank is still '${c.state}' after shaking for ${K.SHAKE}s`);
  run(ball, level, input, 0.3);
  if (!(ball.y > G)) fail(`the ball did not fall when its plank went (y=${ball.y.toFixed(0)})`);
  console.log(`   stood still on a plank: it shook, went after ${K.SHAKE}s, and the ball fell`);
  // It comes back once the ball is far away.
  if (level.crumbles[1].state !== 'solid') fail('a plank the ball never touched went too');
  // A fall respawns the ball where it started, on the plank, so carry on
  // with a ball far off instead: the plank must not wait for this one.
  const away = new Ball(2500, G - CONFIG.BALL.R);
  run(away, level, input, K.BACK + 1);
  if (c.state !== 'solid') fail(`a plank is '${c.state}' ${K.BACK + 1.3}s after it went, with the ball long gone`);

  // Rolled over at speed, all three hold long enough.
  const l2 = pit();
  const b2 = new Ball(400, G - CONFIG.BALL.R);
  const in2 = stub(); in2.right = true;
  run(b2, l2, in2, 3);
  if (!(b2.x > 1500) || b2.deaths) fail(`rolling over the planks ended at x=${b2.x.toFixed(0)} with ${b2.deaths} death(s)`);
  else console.log('   rolled over three planks at speed and reached the far side');
  if (!l2.crumbles.every((p) => p.state !== 'solid')) fail('a plank rolled over did not start to go');

  // A respawn puts every plank back at once.
  l2.resetCrumbles();
  if (!l2.crumbles.every((p) => p.state === 'solid' && p.segments.length)) fail('resetCrumbles left a plank down');
}

// --- 3. a fan lifts the ball and holds it near the top of its air --------
console.log('\n3. fans');
{
  const F = CONFIG.FAN;
  const level = world({ fans: [{ x: 900, y: G, w: 120, h: 500 }] });
  const ball = new Ball(960, G - F.H - CONFIG.BALL.R - 2);
  run(ball, level, stub(), 4);
  const top = G - 500;
  console.log(`   after 4s over a fan with 500 of air: y=${ball.y.toFixed(0)} (air ends at ${top})`);
  if (!(ball.y > top && ball.y < top + F.FADE)) fail(`the ball hovers at ${ball.y.toFixed(0)}, not in the last ${F.FADE} of the air (${top}-${top + F.FADE})`);
  if (Math.abs(ball.vy) > 40) fail(`the ball is still moving at ${ball.vy.toFixed(0)} after 4s in a fan`);
  // Out of the air, it falls as usual.
  const l2 = world({ fans: [{ x: 900, y: G, w: 120, h: 500 }] });
  const b2 = new Ball(1400, 400);
  run(b2, l2, stub(), 1);
  if (!b2.grounded) fail('a ball dropped beside a fan did not land');
  if (l2.fanTarget({ x: 1400, y: 500 }) !== null) fail('fanTarget answered for a point outside the air');
}

// --- 4. a flier: stomp it for a high bounce; it comes back -----------------
console.log('\n4. fliers');
{
  const FL = CONFIG.ENEMY.FLIER;
  const level = world({ enemies: [{ kind: 'flier', x: 1000, y: 600, dist: 0 }] });
  const f = level.enemies[0];
  // Drop the ball on it from above.
  const ball = new Ball(1000, 450);
  let top = 0;
  for (let i = 0; i < Math.round(1 / CONFIG.STEP); i++) {
    level.update(CONFIG.STEP);
    ball.update(CONFIG.STEP, stub(), level);
    if (!f.alive) top = Math.min(top, ball.vy);
  }
  if (f.alive) fail('a ball dropped on a flier did not pop it');
  if (ball.hits) fail(`stomping a flier cost ${ball.hits} heart(s)`);
  console.log(`   stomped: bounced up at ${(-top).toFixed(0)} (a walker gives ${CONFIG.ENEMY.STOMP_BOUNCE})`);
  if (Math.abs(-top - FL.STOMP_BOUNCE) > 5) fail(`a flier stomp bounced at ${(-top).toFixed(0)}, not ${FL.STOMP_BOUNCE}`);
  // Back once the ball is away.
  ball.x = 2500; ball.y = G - CONFIG.BALL.R;
  run(ball, level, stub(), FL.RETURN + 0.5);
  if (!f.alive) fail(`a popped flier is not back ${FL.RETURN + 0.5}s later with the ball far away`);
  // Not while the ball is right there: it would come back on top of it.
  const l2 = world({ enemies: [{ kind: 'flier', x: 1000, y: 600, dist: 0 }] });
  const f2 = l2.enemies[0];
  const b2 = new Ball(1000, 450);
  run(b2, l2, stub(), 0.6);
  if (f2.alive) fail('a ball dropped on a flier did not pop it (second try)');
  b2.x = 1000; b2.y = 600; b2.vx = 0; b2.vy = 0;
  for (let i = 0; i < Math.round((FL.RETURN + 1) / CONFIG.STEP); i++) { l2.update(CONFIG.STEP); b2.x = 1000; b2.y = 600; }
  if (f2.alive) fail('a flier came back right where the ball was');
  // Rolled into from the side, it hurts like any enemy.
  const l3 = world({ enemies: [{ kind: 'flier', x: 1000, y: G - 30, dist: 0 }] });
  const b3 = new Ball(700, G - CONFIG.BALL.R);
  const in3 = stub(); in3.right = true;
  run(b3, l3, in3, 1.5);
  if (!b3.hits) fail('rolling into a low flier from the side did not cost a heart');
  else console.log('   rolled into from the side: a heart, as with any enemy');
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL NEW OBJECT CHECKS PASSED');
process.exit(failures ? 1 : 0);
