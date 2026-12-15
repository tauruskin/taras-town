// Family Fun: the rules and the word lists, with no browser.
//
//   node games/family-fun/tests/core.mjs
//
// Nothing to install. core.js and words.js are plain scripts that also
// export to Node, so this loads them as they are.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
const C = require('../core.js');
const W = require('../words.js');

let fail = 0;
const check = (l, ok, d) => { if (!ok) fail++; console.log('  ' + (ok ? 'ok  ' : 'FAIL') + '  ' + l + (d ? ': ' + d : '')); };

// --- 1. word lists --------------------------------------------------------
console.log('\n1. word lists');
for (const lv of C.LEVELS) {
  const list = W[lv];
  check(lv + ' has 100+ cards', list.length >= 100, String(list.length));
  check(lv + ' cards all have uk, en, pl', list.every((c) => c.length === 3 && c.every((x) => typeof x === 'string' && x.trim().length > 0)));
  const uk = list.map((c) => c[0].toLowerCase());
  check(lv + ' has no repeated Ukrainian word', new Set(uk).size === uk.length);
  check(lv + ' uses the right apostrophe in Ukrainian', uk.every((w) => !w.includes("'")));
}
const all = C.LEVELS.flatMap((lv) => W[lv].map((c) => c[0].toLowerCase()));
check('no word is on two levels', new Set(all).size === all.length);
// The hub's first rule: nothing scary. A rough net for the obvious words.
const scary = /зброя|пістолет|бійка|поліці|в’язниц|смерт|убив|\bgun|weapon|\bfight|police|prison|death|kill|bomb|broń|bójk|policj|więzien|śmier/i;
const bad = C.LEVELS.flatMap((lv) => W[lv]).filter((c) => c.some((x) => scary.test(x)));
check('nothing scary on any card', bad.length === 0, bad.map((c) => c[1]).join(', '));

// --- 2. decks -------------------------------------------------------------
console.log('\n2. decks');
{
  const rand = C.seeded(1);
  let deck = null; const seen = [];
  for (let i = 0; i < 10; i++) { const r = C.drawCard(deck, 10, rand); deck = r[1]; seen.push(r[0]); }
  check('a deck shows every card once before any comes back', new Set(seen).size === 10);
  const last = seen[9];
  const next = C.drawCard(deck, 10, rand)[0];
  check('a new shuffle never opens on the card just shown', next !== last);
  check('a broken saved deck is replaced, not trusted', C.drawCard({ n: 10, order: [1, 1], pos: 0 }, 10, rand)[1].order.length === 10);
  check('a deck saved for a shorter list is replaced', !C.deckFits(C.newDeck(8, rand), 10));
}

// --- 3. the team game -----------------------------------------------------
console.log('\n3. team game');
{
  let card = 0;
  const g = new C.WordGame({ teams: [{ name: 0 }, { name: 1 }], way: 'explain', seconds: 60, target: 3, penalty: true, draw: () => card++, rand: C.seeded(2) });
  check('starts with the first team, ready', g.phase === 'ready' && g.cur === 0);
  g.startTurn(0);
  check('a turn shows a card', g.word && g.word.card === 0 && g.word.way === 'explain');
  g.mark('ok', 1000); g.mark('ok', 2000); g.mark('skip', 3000); g.mark('ok', 4000);
  check('guessed and skipped cards are counted', g.turnScore() === 2, String(g.turnScore()));
  check('pause stops the clock', g.pause(10000) && g.timeLeft(40000) === 50000);
  check('nothing is marked while paused', !g.mark('ok', 41000));
  g.resume(40000);
  check('resume carries on where it stopped', g.timeLeft(40000) === 50000);
  check('no time up before the end', !g.tick(89000));
  check('time up is reported once', g.tick(90000) && g.phase === 'last' && !g.tick(91000));
  g.mark('ok', 95000);
  check('the last card can still be guessed, then review', g.phase === 'review' && g.turnScore() === 3);
  g.toggle(2);
  check('review can fix a skipped card', g.turnScore() === 5);
  g.toggle(2);
  g.confirm();
  check('team 1 has its points and team 2 is up', g.teams[0].score === 3 && g.cur === 1 && g.phase === 'ready');
  check('no win before the round ends', g.phase !== 'over');
  g.startTurn(0); g.mark('skip', 100); g.mark('skip', 200); g.tick(60000); g.mark('skip', 60001); g.confirm();
  check('a score never goes below zero', g.teams[1].score === 0);
  check('the winner is found at the end of the round', g.phase === 'over' && g.winner === 0);
  check('standings put the winner first', g.standings()[0].i === 0);
}
{
  const g = new C.WordGame({ teams: [{}, {}], way: 'explain', seconds: 30, target: 1, penalty: false, draw: () => 0 });
  for (let t = 0; t < 2; t++) { g.startTurn(0); g.mark('ok', 1); g.tick(30000); g.mark('skip', 30001); g.confirm(); }
  check('a tie at the top plays another round', g.phase === 'ready' && g.round === 2);
  check('without the penalty a skip costs nothing', g.teams[0].score === 1);
}
{
  const g = new C.WordGame({ teams: [{}, {}], way: 'mix', seconds: 30, target: 99, draw: () => 0, rand: C.seeded(3) });
  g.startTurn(0);
  const ways = new Set();
  for (let i = 0; i < 60; i++) { ways.add(g.word.way); g.mark('ok', i); }
  check('mix uses all three ways', ways.size === 3, [...ways].join(','));
}

// --- 4. pairs -------------------------------------------------------------
console.log('\n4. pairs');
for (const lv of C.LEVELS) {
  const P = new C.Pairs({ level: lv, players: 2, icons: 23, rand: C.seeded(4) });
  const n = P.cards.length;
  check(lv + ': every picture is there twice', P.cards.every((c) => P.cards.filter((d) => d.id === c.id).length === 2));
  // Play it out: first a miss, then perfect play.
  const a = 0, b = P.cards.findIndex((c, i) => i > 0 && c.id !== P.cards[0].id);
  P.flip(a);
  check(lv + ': a miss waits to be turned back', P.flip(b) === 'miss' && P.waiting && P.flip(5) === null);
  P.hide();
  check(lv + ': a miss passes the turn', P.cur === 1 && !P.cards[a].up);
  let last = null;
  for (let i = 0; i < n; i++) {
    if (P.cards[i].done) continue;
    const j = P.cards.findIndex((c, k) => k !== i && c.id === P.cards[i].id);
    P.flip(i); last = P.flip(j);
  }
  check(lv + ': the game ends when all are found', last === 'over' && P.phase === 'over');
  check(lv + ': a pair keeps the same player going', P.scores[1] === n / 2 && P.scores[0] === 0);
  check(lv + ': moves are counted', P.moves === n / 2 + 1);
}

// --- 5. sequence ----------------------------------------------------------
console.log('\n5. repeat the lights');
for (const lv of C.LEVELS) {
  const Q = new C.Sequence({ level: lv, rand: C.seeded(5) });
  for (let r = 0; r < 12; r++) {
    Q.grow(); Q.listen();
    for (let i = 0; i < Q.seq.length; i++) Q.press(Q.seq[i]);
  }
  check(lv + ': twelve rounds right score twelve', Q.score === 12);
  let three = false;
  for (let i = 2; i < Q.seq.length; i++) if (Q.seq[i] === Q.seq[i - 1] && Q.seq[i] === Q.seq[i - 2]) three = true;
  check(lv + ': never three of one pad in a row', !three);
  check(lv + ': only its own pads light', Q.seq.every((p) => p >= 0 && p < C.SEQUENCE[lv].pads));
  Q.grow();
  check(lv + ': taps before the show ends do nothing', Q.press(Q.seq[0]) === null);
  Q.listen();
  const wrong = (Q.seq[0] + 1) % Q.pads;
  const lives = C.SEQUENCE[lv].lives;
  const r1 = Q.press(wrong);
  check(lv + ': a wrong pad uses a life', lives > 1 ? r1 === 'again' : r1 === 'over');
  if (lives > 1) { Q.listen(); check(lv + ': the last life ends it', Q.press(wrong) === 'over'); }
}

// --- 6. what changed ------------------------------------------------------
console.log('\n6. what changed');
for (const lv of C.LEVELS) {
  const c = C.CHANGED[lv];
  for (let n = c.start; n <= c.max; n++) {
    const r = C.changedRound(lv, n, 23, C.seeded(n));
    const diff = r.before.map((x, i) => (x !== r.after[i] ? i : -1)).filter((i) => i >= 0);
    let ok;
    if (r.kind === 'missing') ok = diff.length === 1 && r.after[diff[0]] === null && r.choices.length === 4 && new Set(r.choices).size === 4 && r.choices.includes(r.answer);
    else if (r.kind === 'changed') ok = diff.length === 1 && diff[0] === r.answer && !r.before.includes(r.after[r.answer]);
    else ok = diff.length === 2 && diff[0] === r.answer[0] && diff[1] === r.answer[1];
    if (!ok) { check(lv + ' round of ' + n + ' has exactly one right answer', false); break; }
    if (n === c.max) check(lv + ': rounds of ' + c.start + ' to ' + c.max + ' each have one right answer', true);
  }
  const G = new C.Changed({ level: lv, icons: 23, rand: C.seeded(6) });
  let r = G.deal(); G.ask();
  const right = r.kind === 'swapped' ? (G.answer(r.answer[0]), G.answer(r.answer[1])) : G.answer(r.answer);
  check(lv + ': the right answer scores and grows the next round', right === 'right' && G.score === 1 && G.n === c.start + 1);
  for (let i = 0; i < c.lives; i++) {
    r = G.deal(); G.ask();
    const miss = r.kind === 'missing' ? r.choices.find((x) => x !== r.answer) : r.before.findIndex((x, k) => r.before[k] === r.after[k]);
    const res = G.answer(miss);
    if (i === c.lives - 1) check(lv + ': out of lives ends the game', res === 'over' && G.deal() === null);
  }
}

// --- 7. the page ----------------------------------------------------------
console.log('\n7. the page');
{
  const html = readFileSync(join(HERE, '..', 'index.html'), 'utf8');
  check('loads its scripts by relative path', html.includes('<script src="words.js">') && html.includes('<script src="core.js">'));
  check('nothing from the internet', !/(src|href)=["']https?:/i.test(html) && !/fetch\(|XMLHttpRequest|import\(/.test(html));
  check('the way back to all games', html.includes("href: '../../index.html'"));
  check('the rotate screen like every game', html.includes('id="rotate-screen"') && html.includes('@media (orientation:portrait)'));
  check('saving is wrapped in try/catch', /function load\(\) \{\n  try \{/.test(html) && /function save\(\) \{ try \{/.test(html));
  // Every language has every line the others have.
  const keys = (lang) => {
    const m = html.match(new RegExp('\\n' + lang + ': \\{([\\s\\S]*?)\\n\\},'));
    return m ? [...m[1].matchAll(/(\w+):(?=['\[])/g)].map((x) => x[1]) : [];
  };
  const uk = keys('uk'), en = keys('en'), pl = keys('pl');
  const miss = (a, b) => a.filter((k) => !b.includes(k));
  check('Ukrainian, English and Polish have the same lines', uk.length > 50 && !miss(uk, en).length && !miss(en, uk).length && !miss(uk, pl).length && !miss(pl, uk).length,
    [miss(uk, en), miss(en, uk), miss(uk, pl), miss(pl, uk)].flat().join(','));
  const sw = readFileSync(join(HERE, '..', '..', '..', 'sw.js'), 'utf8');
  check('the hub keeps all three files for offline', ['index.html', 'core.js', 'words.js'].every((f) => sw.includes("'./games/family-fun/" + f + "'")));
}

console.log('');
console.log(fail ? fail + ' FAILED' : 'all passed');
process.exit(fail ? 1 : 0);
