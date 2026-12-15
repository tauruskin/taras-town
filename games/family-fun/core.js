/**
 * core.js — Family Fun's rules, with no DOM.
 *
 * Everything here is plain state and arithmetic: the word decks, the team
 * game (turns, timer, score, the review of a turn), and the three memory
 * games (pairs, sequence, what changed). index.html draws it and feeds it
 * taps and the time. Keeping the rules apart is what lets Node test them.
 *
 * Time is always passed in (milliseconds, any clock that only goes forward),
 * never read here. Randomness is always passed in too, as a function that
 * returns a number in [0, 1), so a test can make a game repeat exactly.
 *
 * Works in a browser as window.FFCore and in Node through module.exports.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FFCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------- helpers

  /** A small seeded generator, for tests and for nothing else in particular. */
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(n, rand) { return Math.min(n - 1, Math.floor(rand() * n)); }

  function shuffle(arr, rand) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = pick(i + 1, rand);
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function range(n) { const a = []; for (let i = 0; i < n; i++) a.push(i); return a; }

  /** k different numbers from 0..n-1, in random order. */
  function sample(n, k, rand) { return shuffle(range(n), rand).slice(0, k); }

  const LEVELS = ['easy', 'medium', 'hard'];

  // ------------------------------------------------------------------ decks
  //
  // A deck is a shuffled order of one level's cards and how far through it
  // the family is. It is saved, so the same words do not come back night
  // after night until every other one has had its turn.

  function newDeck(n, rand, avoidFirst) {
    const order = shuffle(range(n), rand);
    // A fresh shuffle must not open on the card the old one just ended on.
    if (n > 1 && order[0] === avoidFirst) { order[0] = order[n - 1]; order[n - 1] = avoidFirst; }
    return { n, order, pos: 0 };
  }

  /** True when a saved deck still fits a list of n cards. */
  function deckFits(d, n) {
    if (!d || d.n !== n || !Array.isArray(d.order) || d.order.length !== n) return false;
    if (typeof d.pos !== 'number' || d.pos < 0 || d.pos > n) return false;
    const seen = new Array(n).fill(false);
    for (const v of d.order) {
      if (!Number.isInteger(v) || v < 0 || v >= n || seen[v]) return false;
      seen[v] = true;
    }
    return true;
  }

  /** Takes the next card. Returns [cardIndex, deck]; the deck may be new. */
  function drawCard(deck, n, rand) {
    let d = deckFits(deck, n) ? deck : newDeck(n, rand);
    if (d.pos >= n) d = newDeck(n, rand, d.order[n - 1]);
    const card = d.order[d.pos];
    d.pos += 1;
    return [card, d];
  }

  // -------------------------------------------------------- the team game
  //
  // Phases, in order:
  //   ready   — a team is up; the phone is being handed over
  //   turn    — the clock runs; each card is guessed or skipped
  //   last    — the time is up, the card on screen can still be guessed
  //   review  — everybody checks the turn's cards and may fix a mistake
  //   over    — a team has won
  //
  // A game is only won at the end of a whole round, so every team has had
  // the same number of turns. A tie at the top plays another round.

  const WAYS = ['explain', 'show', 'draw'];

  class WordGame {
    /**
     * @param {object} o
     * @param {Array<object>} o.teams   anything; a score is added to each
     * @param {string} o.way            'explain' | 'show' | 'draw' | 'mix'
     * @param {number} o.seconds        length of a turn
     * @param {number} o.target         points that win
     * @param {boolean} o.penalty       a skip costs a point
     * @param {Function} o.draw         () => card index
     * @param {Function} o.rand         () => [0, 1)
     */
    constructor(o) {
      if (!o.teams || o.teams.length < 1) throw new Error('need a team');
      this.teams = o.teams.map((t) => Object.assign({}, t, { score: 0 }));
      this.way = o.way;
      this.seconds = o.seconds;
      this.target = o.target;
      this.penalty = !!o.penalty;
      this.drawFn = o.draw;
      this.rand = o.rand || Math.random;
      this.cur = 0;
      this.round = 1;
      this.phase = 'ready';
      this.turn = null;
      this.winner = -1;
    }

    get team() { return this.teams[this.cur]; }

    startTurn(now) {
      if (this.phase !== 'ready') return false;
      this.phase = 'turn';
      this.turn = { words: [], endsAt: now + this.seconds * 1000, pausedLeft: null };
      this._next();
      return true;
    }

    _next() {
      const way = this.way === 'mix' ? WAYS[pick(WAYS.length, this.rand)] : this.way;
      this.turn.words.push({ card: this.drawFn(), way, res: null });
    }

    get word() { return this.turn ? this.turn.words[this.turn.words.length - 1] : null; }

    get paused() { return !!(this.turn && this.turn.pausedLeft !== null); }

    /** Milliseconds left in the turn, never below zero. */
    timeLeft(now) {
      if (!this.turn) return 0;
      if (this.turn.pausedLeft !== null) return this.turn.pausedLeft;
      return Math.max(0, this.turn.endsAt - now);
    }

    pause(now) {
      if (this.phase !== 'turn' || this.paused) return false;
      this.turn.pausedLeft = this.timeLeft(now);
      return true;
    }

    resume(now) {
      if (!this.paused) return false;
      this.turn.endsAt = now + this.turn.pausedLeft;
      this.turn.pausedLeft = null;
      return true;
    }

    /** Call often. Returns true at the moment the time runs out. */
    tick(now) {
      if (this.phase === 'turn' && !this.paused && this.timeLeft(now) <= 0) {
        this.phase = 'last';
        return true;
      }
      return false;
    }

    /** The card on screen was guessed ('ok') or skipped ('skip'). */
    mark(res, now) {
      if (res !== 'ok' && res !== 'skip') return false;
      if (this.phase === 'turn' && this.paused) return false;
      if (this.phase === 'turn') this.tick(now);
      if (this.phase === 'turn') {
        this.word.res = res;
        this._next();
        return true;
      }
      if (this.phase === 'last') {
        this.word.res = res;
        this.phase = 'review';
        return true;
      }
      return false;
    }

    /** In review, flips one card between guessed and skipped. */
    toggle(i) {
      if (this.phase !== 'review') return false;
      const w = this.turn.words[i];
      if (!w || w.res === null) return false;
      w.res = w.res === 'ok' ? 'skip' : 'ok';
      return true;
    }

    turnScore() {
      if (!this.turn) return 0;
      let s = 0;
      for (const w of this.turn.words) {
        if (w.res === 'ok') s += 1;
        else if (w.res === 'skip' && this.penalty) s -= 1;
      }
      return s;
    }

    /** Ends the review: adds the points and passes the phone on. */
    confirm() {
      if (this.phase !== 'review') return false;
      const t = this.teams[this.cur];
      t.score = Math.max(0, t.score + this.turnScore());
      this.turn = null;
      this.cur += 1;
      if (this.cur >= this.teams.length) {
        this.cur = 0;
        const best = Math.max(...this.teams.map((x) => x.score));
        const leaders = this.teams.filter((x) => x.score === best);
        if (best >= this.target && leaders.length === 1) {
          this.winner = this.teams.indexOf(leaders[0]);
          this.phase = 'over';
          return true;
        }
        this.round += 1;
      }
      this.phase = 'ready';
      return true;
    }

    /** Teams in score order, best first; ties keep their playing order. */
    standings() {
      return this.teams.map((t, i) => ({ i, score: t.score }))
        .sort((a, b) => b.score - a.score || a.i - b.i);
    }
  }

  // ------------------------------------------------------- memory: pairs

  const PAIRS = {
    easy: { rows: 3, cols: 4 },
    medium: { rows: 3, cols: 6 },
    hard: { rows: 4, cols: 6 },
  };

  /**
   * Turn over two cards; a pair stays face up and the same player goes
   * again, a miss passes the turn on. Any number of players from one.
   */
  class Pairs {
    constructor(o) {
      const size = PAIRS[o.level];
      if (!size) throw new Error('bad level');
      const n = (size.rows * size.cols) / 2;
      if (o.icons < n) throw new Error('not enough pictures');
      this.rows = size.rows;
      this.cols = size.cols;
      const rand = o.rand || Math.random;
      const ids = sample(o.icons, n, rand);
      this.cards = shuffle(ids.concat(ids), rand).map((id) => ({ id, up: false, done: false, by: -1 }));
      this.players = o.players || 1;
      this.scores = new Array(this.players).fill(0);
      this.cur = 0;
      this.open = [];
      this.moves = 0;
      this.phase = 'play';
    }

    /** True while two cards that do not match are waiting to be turned back. */
    get waiting() { return this.open.length === 2; }

    /** Returns 'up' | 'match' | 'miss' | 'over', or null when the tap does nothing. */
    flip(i) {
      if (this.phase !== 'play' || this.waiting) return null;
      const c = this.cards[i];
      if (!c || c.up || c.done) return null;
      c.up = true;
      this.open.push(i);
      if (this.open.length < 2) return 'up';
      this.moves += 1;
      const [a, b] = this.open.map((k) => this.cards[k]);
      if (a.id === b.id) {
        a.done = b.done = true;
        a.by = b.by = this.cur;
        this.scores[this.cur] += 1;
        this.open = [];
        if (this.cards.every((x) => x.done)) { this.phase = 'over'; return 'over'; }
        return 'match';
      }
      return 'miss';
    }

    /** Turns a missed pair back over and passes the turn. */
    hide() {
      if (!this.waiting) return false;
      for (const k of this.open) this.cards[k].up = false;
      this.open = [];
      this.cur = (this.cur + 1) % this.players;
      return true;
    }
  }

  // ---------------------------------------------------- memory: sequence

  const SEQUENCE = {
    easy: { pads: 4, step: 650, lives: 2 },
    medium: { pads: 6, step: 520, lives: 1 },
    hard: { pads: 9, step: 400, lives: 1 },
  };

  /**
   * The pads light up in an order; repeat it. Each round adds one more.
   * A wrong pad shows the same order again while lives last.
   */
  class Sequence {
    constructor(o) {
      const s = SEQUENCE[o.level];
      if (!s) throw new Error('bad level');
      this.pads = s.pads;
      this.step = s.step;
      this.lives = s.lives;
      this.rand = o.rand || Math.random;
      this.seq = [];
      this.pos = 0;
      this.score = 0;
      this.phase = 'show';
    }

    /** Adds one pad to the order and starts showing it. */
    grow() {
      if (this.phase === 'over') return null;
      let p = pick(this.pads, this.rand);
      // Three of the same pad in a row reads like a stuck light, not a puzzle.
      const n = this.seq.length;
      if (n >= 2 && this.seq[n - 1] === p && this.seq[n - 2] === p) p = (p + 1) % this.pads;
      this.seq.push(p);
      this.pos = 0;
      this.phase = 'show';
      return this.seq;
    }

    /** The order has been shown; taps count from now. */
    listen() { if (this.phase === 'show') { this.phase = 'input'; this.pos = 0; return true; } return false; }

    /** Returns 'good' | 'round' | 'again' | 'over', or null when not listening. */
    press(p) {
      if (this.phase !== 'input') return null;
      if (p === this.seq[this.pos]) {
        this.pos += 1;
        if (this.pos < this.seq.length) return 'good';
        this.score = this.seq.length;
        this.phase = 'show';
        return 'round';
      }
      this.lives -= 1;
      this.pos = 0;
      if (this.lives <= 0) { this.phase = 'over'; return 'over'; }
      this.phase = 'show';
      return 'again';
    }
  }

  // ------------------------------------------------ memory: what changed
  //
  // easy   — 'missing': one picture is gone; pick it from four.
  // medium — 'changed': one picture turned into another; tap where.
  // hard   — 'swapped': two pictures changed places; tap both.

  const CHANGED = {
    easy: { kind: 'missing', start: 3, max: 8, look: 4000, perItem: 350, lives: 3 },
    medium: { kind: 'changed', start: 4, max: 10, look: 3500, perItem: 350, lives: 3 },
    hard: { kind: 'swapped', start: 5, max: 12, look: 3000, perItem: 300, lives: 3 },
  };

  /** How many pictures a round of `n` needs to exist in the set. */
  function changedNeeds(level, n) {
    const c = CHANGED[level];
    if (c.kind === 'missing') return n + 3;
    if (c.kind === 'changed') return n + 1;
    return n;
  }

  /**
   * One round. `before` and `after` are arrays of picture ids by cell
   * (null for an empty cell). `answer` is what a correct tap is:
   *   missing — the picture id that is gone (choose from `choices`)
   *   changed — the cell index
   *   swapped — the two cell indexes, smallest first
   */
  function changedRound(level, n, icons, rand) {
    const c = CHANGED[level];
    if (!c) throw new Error('bad level');
    if (icons < changedNeeds(level, n)) throw new Error('not enough pictures');
    const pool = sample(icons, icons, rand);
    const before = pool.slice(0, n);
    const look = c.look + n * c.perItem;
    if (c.kind === 'missing') {
      const gone = pick(n, rand);
      const after = before.slice();
      after[gone] = null;
      const choices = shuffle([before[gone]].concat(pool.slice(n, n + 3)), rand);
      return { kind: c.kind, before, after, answer: before[gone], choices, look };
    }
    if (c.kind === 'changed') {
      const at = pick(n, rand);
      const after = before.slice();
      after[at] = pool[n];
      return { kind: c.kind, before, after, answer: at, look };
    }
    // Swap two cells. Every picture is different, so a swap always shows.
    const [a, b] = sample(n, 2, rand).sort((x, y) => x - y);
    const after = before.slice();
    after[a] = before[b];
    after[b] = before[a];
    return { kind: c.kind, before, after, answer: [a, b], look };
  }

  /** Rounds get one picture bigger each time one is solved, up to the level's cap. */
  class Changed {
    constructor(o) {
      const c = CHANGED[o.level];
      if (!c) throw new Error('bad level');
      this.level = o.level;
      this.kind = c.kind;
      this.icons = o.icons;
      this.rand = o.rand || Math.random;
      this.n = c.start;
      this.max = Math.min(c.max, this._fit(o.icons));
      this.lives = c.lives;
      this.score = 0;
      this.round = null;
      this.picked = [];
      this.phase = 'look';
    }

    _fit(icons) { let n = 1; while (changedNeeds(this.level, n + 1) <= icons) n += 1; return n; }

    /** Deals a new round to look at. */
    deal() {
      if (this.phase === 'over') return null;
      this.round = changedRound(this.level, this.n, this.icons, this.rand);
      this.picked = [];
      this.phase = 'look';
      return this.round;
    }

    /** The pictures are hidden and shown again, changed; taps count now. */
    ask() { if (this.phase === 'look') { this.phase = 'answer'; return true; } return false; }

    /**
     * A tap: a picture id for 'missing', a cell index otherwise.
     * Returns 'pick' (first of two in a swap), 'right', 'wrong', 'over', or null.
     */
    answer(v) {
      if (this.phase !== 'answer') return null;
      const r = this.round;
      if (r.kind === 'swapped') {
        if (this.picked.includes(v)) return null;
        this.picked.push(v);
        if (!r.answer.includes(v)) return this._wrong();
        if (this.picked.length < 2) return 'pick';
        return this._right();
      }
      return v === r.answer ? this._right() : this._wrong();
    }

    _right() {
      this.score += 1;
      this.n = Math.min(this.max, this.n + 1);
      this.phase = 'done';
      return 'right';
    }

    _wrong() {
      this.lives -= 1;
      if (this.lives <= 0) { this.phase = 'over'; return 'over'; }
      this.phase = 'done';
      return 'wrong';
    }
  }

  return {
    seeded, shuffle, sample, LEVELS,
    newDeck, deckFits, drawCard,
    WAYS, WordGame,
    PAIRS, Pairs,
    SEQUENCE, Sequence,
    CHANGED, changedNeeds, changedRound, Changed,
  };
});
