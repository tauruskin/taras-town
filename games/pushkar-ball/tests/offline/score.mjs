// The score and the three stars: how a finish is scored, that every level is
// scored, that popping the same enemy twice counts once, that the flow scores
// the finish on the step the flag is touched, that each level's best is kept
// and survives rubbish in storage, and that the new digits on screen — the
// running score during play and the level number in the panel's corner — sit
// clear of everything else on every screen this game supports.
const { CONFIG } = await import('../../js/config.js');
const { LEVELS, loadLevel } = await import('../../js/levels.js');
const { Flow, scoreFor, parFor } = await import('../../js/flow.js');
const { BEST_KEY, loadBest, saveBest, recordBest } = await import('../../js/save.js');
const { Panel, Score, Hearts, Buttons } = await import('../../js/ui.js');

let failures = 0;
const fail = (m) => { console.log('  FAIL: ' + m); failures++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const S = CONFIG.SCORE;

// --- 1. the arithmetic -------------------------------------------------------
{
  console.log('\n1. scoreFor');
  const cases = [
    // a perfect, fast run with two pops
    [{ time: 20.4, pops: 2, hits: 0, par: 30 }, S.FINISH + 2 * S.POP + 9 * S.PER_SECOND + S.CAREFUL, 3],
    // slow, but careful
    [{ time: 45, pops: 0, hits: 0, par: 30 }, S.FINISH + S.CAREFUL, 2],
    // fast, but two hearts lost
    [{ time: 10, pops: 1, hits: 2, par: 30 }, S.FINISH + S.POP + 20 * S.PER_SECOND + S.CAREFUL - 2 * S.CAREFUL_LOSS, 2],
    // slow and battered: the careful bonus never goes below nothing
    [{ time: 99, pops: 0, hits: 9, par: 30 }, S.FINISH, 1],
    // exactly on par still earns the time star
    [{ time: 30, pops: 0, hits: 1, par: 30 }, S.FINISH + S.CAREFUL - S.CAREFUL_LOSS, 2],
  ];
  for (const [args, score, stars] of cases) {
    const r = scoreFor(args);
    console.log(`   ${JSON.stringify(args)} -> ${r.score}, ${r.stars} star(s)`);
    if (r.score !== score) fail(`${JSON.stringify(args)} scored ${r.score}, expected ${score}`);
    if (r.stars !== stars) fail(`${JSON.stringify(args)} earned ${r.stars} stars, expected ${stars}`);
    if (r.parts.finish + r.parts.pops + r.parts.time + r.parts.careful !== r.score) fail('the parts do not add up to the score');
  }
}

// --- 2. every level, old and new, has a par ---------------------------------
{
  console.log('\n2. every level has a par');
  const missing = LEVELS.filter((d) => d.par === undefined && S.PAR[d.id] === undefined).map((d) => d.id);
  if (missing.length) fail(`no par for level(s) ${missing.join(', ')}`);
  const bad = LEVELS.filter((d) => !(parFor(d) > 0)).map((d) => d.id);
  if (bad.length) fail(`a par that is not a positive number for level(s) ${bad.join(', ')}`);
  console.log(`   ${LEVELS.length} levels, pars ${LEVELS.map((d) => parFor(d)).join(' ')}`);
}

// --- 3. an enemy counts once, however often it is popped --------------------
{
  console.log('\n3. pops count each enemy once');
  const level = loadLevel({
    id: 93, theme: 'hills',
    bounds: { w: 2400, h: 1080 },
    spawn: { x: 200, y: 600 },
    goal: { x: 2200, y: 760 },
    ground: [[[40, 760], [2300, 760]]],
    boxes: [],
    platforms: [],
    enemies: [{ kind: 'walker', x: 800, y: 760 - CONFIG.ENEMY.WALKER.R, amplitude: 0 }],
  });
  level.update(CONFIG.STEP);
  const e = level.enemies[0];
  const box = e.box();
  const body = { x: e.x, y: box.y + 2, r: CONFIG.BALL.R, vy: 300 };
  const stomped = level.stompEnemy(body);
  if (!stomped) fail('a ball coming down on the walker did not stomp it, so this proves nothing');
  level.pop(e);   // as if it had come back and been popped again
  console.log(`   stomped=${stomped}, counted ${level.popped.size}`);
  if (level.popped.size !== 1) fail(`one enemy popped twice counted ${level.popped.size} times`);
}

// --- 4. the flow scores the finish on the step the flag is touched ----------
{
  console.log('\n4. a real finish through the flow');
  const tiny = (id) => ({
    id, theme: 'hills', par: 30,
    bounds: { w: 2400, h: 1080 },
    spawn: { x: 200, y: 600 },
    goal: { x: 900, y: 760 },
    ground: [[[40, 760], [2000, 760]]],
    boxes: [{ x: 0, y: 0, w: 40, h: 1080 }, { x: 2000, y: 0, w: 40, h: 1080 }],
    platforms: [],
  });
  const input = { left: false, right: false, takeJump: () => false, setControls() {} };
  let wonAt = null;
  const flow = new Flow(input, { levels: [tiny(94), tiny(95)], onWin: (f) => { wonAt = { time: f.level.time, result: f.result }; } });
  flow.start(0);
  if (flow.result !== null || flow.score !== 0) fail('a level just begun already has a score');
  for (let i = 0; i < 120; i++) flow.step(CONFIG.STEP);
  flow.ball.hit(1);                 // one heart lost on the way
  input.right = true;
  let steps = 0;
  while (flow.mode === 'playing' && steps++ < 2400) flow.step(CONFIG.STEP);
  if (flow.mode !== 'won') fail('the ball never reached the flag');
  else {
    const want = scoreFor({ time: wonAt.time, pops: 0, hits: 1, par: 30 });
    console.log(`   finished in ${wonAt.time.toFixed(2)}s with 1 heart lost: ${flow.score}, ${flow.stars} stars`);
    if (!wonAt.result) fail('the score was not ready when onWin was called, so it could not be saved');
    if (!same(flow.result, want)) fail(`flow scored ${JSON.stringify(flow.result)}, expected ${JSON.stringify(want)}`);
    if (flow.stars !== 2) fail(`a fast finish with one heart lost earned ${flow.stars} stars, not 2`);
    // The panel is up and the level's clock runs on behind it: the score must not.
    for (let i = 0; i < 100; i++) flow.step(CONFIG.STEP);
    if (!same(flow.result, want)) fail('the score changed while the panel was up');
  }
  // A retry starts a fresh score.
  flow.start(0);
  if (flow.result !== null || flow.liveScore !== 0) fail('a retry kept the last run\'s score');
}

// --- 5. best scores are kept, and rubbish in storage is harmless -----------
{
  console.log('\n5. best scores');
  const L = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const memory = (init) => {
    const m = new Map(init !== undefined ? [[BEST_KEY, init]] : []);
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
  };
  const throwing = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  if (!same(loadBest(memory(), L), {})) fail('empty storage did not give no best scores');
  if (!same(loadBest(throwing, L), {})) fail('a storage that throws did not give no best scores quietly');
  if (!same(loadBest(null, L), {})) fail('no storage did not give no best scores quietly');
  if (saveBest(throwing, {}) !== false) fail('saving to a storage that throws did not report false');

  let b = recordBest({}, 1, { score: 1500, stars: 2 });
  b = recordBest(b, 1, { score: 1200, stars: 3 });   // lower score, more stars
  console.log(`   after 1500/2 then 1200/3: ${JSON.stringify(b[1])}`);
  if (!same(b[1], { score: 1500, stars: 3 })) fail(`best is ${JSON.stringify(b[1])}, expected the higher score and the most stars`);
  const before = { ...b };
  recordBest(b, 2, { score: 10, stars: 1 });
  if (!same(b, before)) fail('recordBest changed the record it was given');
  if (!same(recordBest(b, 2, null), b)) fail('recordBest with no result changed something');

  const store = memory();
  saveBest(store, b);
  if (!same(loadBest(store, L), b)) fail('saved best scores did not load back the same');

  const rubbish = [
    ['not JSON', '{nope', {}],
    ['a list', '[1,2]', {}],
    ['unknown level', JSON.stringify({ 9: { score: 100, stars: 1 } }), {}],
    ['stars out of range', JSON.stringify({ 1: { score: 100, stars: 7 } }), { 1: { score: 100, stars: 3 } }],
    ['bad score', JSON.stringify({ 2: { score: 'lots', stars: 1 } }), { 2: { score: 0, stars: 1 } }],
  ];
  for (const [what, raw, want] of rubbish) {
    const got = loadBest(memory(raw), L);
    if (!same(got, want)) fail(`${what}: loaded ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
  }
}

// --- 6. the new digits sit clear of everything --------------------------------
{
  console.log('\n6. layout');
  const SCREENS = [[844, 390], [568, 320], [740, 280], [480, 320]];
  // Generous widths for five digits at each size: no text can be measured here.
  const half = (size, digits) => size * 0.6 * digits / 2;
  for (const [w, h] of SCREENS) {
    // Running score: clear of the hearts and the corner buttons.
    const s = Score.at(w, h);
    const sx0 = s.x - half(s.size, 5), sx1 = s.x + half(s.size, 5);
    const lastHeart = Hearts.at(CONFIG.HEALTH.HEARTS - 1, w, h);
    if (sx0 < lastHeart.x + CONFIG.HEARTS_UI.R + 8) fail(`the running score runs into the hearts on ${w}x${h}`);
    for (const name of ['restart', 'levels']) {
      const c = Buttons[name](w, h);
      if (sx1 > c.x - c.r * CONFIG.UI.HIT - 4) fail(`the running score runs into the ${name} button on ${w}x${h}`);
    }
    if (s.y - s.size / 2 < 0) fail(`the running score is off the top of ${w}x${h}`);
    // Level tag in the panel: on the panel, and clear of the first star.
    const b = Panel.box(w, h);
    const t = Panel.tag(w, h);
    const tx0 = t.x - half(t.size, 2), tx1 = t.x + half(t.size, 2);
    if (tx0 < b.x + 6 || t.y - t.size / 2 < b.y + 6) fail(`the level number is off the panel's corner on ${w}x${h}`);
    const s0 = Panel.star(0, w, h);
    if (tx1 > s0.x - s0.r - 4) fail(`the level number runs into the first star on ${w}x${h}`);
    // The score in the middle: five digits fit across the panel.
    const n = Panel.number(w, h);
    if (n.x - half(n.size, 5) < b.x + 6 || n.x + half(n.size, 5) > b.x + b.w - 6) fail(`a five-digit score does not fit across the panel on ${w}x${h}`);
  }
  console.log(`   checked on ${SCREENS.map(([w, h]) => `${w}x${h}`).join(', ')}`);
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL SCORE CHECKS PASSED');
if (failures) process.exit(1);
