/**
 * flow.js — the sequence of rounds: play a level, touch the flag, see the
 * panel, and move on.
 *
 * This used to be a handful of `let`s and an `if` in main.js, which is exactly
 * how Taras Town's main.js grew to 1800 lines, and nothing could test it
 * there: auto-advance, retry, the grid to level select and "the ball is not
 * simulated while the panel is up" all lived behind a DOM. None of them needs
 * one. So the whole state machine is here, DOM-free, and main.js is left with
 * the loop, the camera and the drawing — plus the one thing that genuinely
 * needs a browser, which is showing another screen. `tap` hands "levels" back
 * as a value for exactly that reason.
 *
 * It is handed an Input-shaped object rather than importing input.js, so
 * that node can drive it with the real Input on a fake canvas, and it owns
 * the switch that turns the game's controls off under the panel: the moment
 * the mode changes is the only moment that knows the controls must change.
 */
import { CONFIG } from './config.js';
import { LEVELS, loadLevel, nextLevel } from './levels.js';
import { Ball } from './player.js';
import { Panel } from './ui.js';

export class Flow {
  /**
   * @param input   anything with `left`, `right`, `takeJump()` and
   *                `setControls(on)` — the real Input in the game.
   * @param levels  the list to play through. LEVELS in the game; a list built
   *                for the purpose in a test, because moving on needs somewhere
   *                to move on to.
   * @param onStart called with this flow every time a level begins, including
   *                a retry. main.js builds the camera there, because a camera
   *                needs to know the screen and this file must not.
   * @param onWin   called with this flow on the step the flag is touched,
   *                before anything moves on — where main.js saves progress, so
   *                the next level is already open if the player leaves at once.
   */
  constructor(input, { levels = LEVELS, onStart = () => {}, onWin = () => {} } = {}) {
    this.input = input;
    this.levels = levels;
    this.onStart = onStart;
    this.onWin = onWin;
    this.levelIndex = 0;
    this.level = null;
    this.ball = null;
    // 'playing' until the flag, then 'won' while the panel is up. Two values,
    // and it should stay that way: a mode is the thing that quietly grows into
    // a tangle.
    this.mode = 'playing';
    this.wonFor = 0;          // seconds the results panel has been up
    // The finish's score and stars, worked out on the step the flag is
    // touched (see `scoreFor`). Null while a level is being played.
    this.result = null;
  }

  /**
   * Throw away the current level and start the one at `i`.
   *
   * Everything is rebuilt rather than reset — a new level object, so pushed
   * crates, taken checkpoints and the platforms' clock all come back as
   * authored with no bookkeeping, and a new ball, so `won` needs clearing
   * nowhere. A retry is this, called with the same index.
   */
  start(i) {
    this.levelIndex = i;
    this.result = null;
    this.level = loadLevel(this.levels[i]);
    this.ball = new Ball(this.level.spawn.x, this.level.spawn.y);
    this.mode = 'playing';
    this.wonFor = 0;
    this.input.setControls(true);
    this.onStart(this);
  }

  /**
   * One fixed step.
   *
   * The level keeps running while the panel is up, so the platforms carry on
   * moving behind it: a world that froze the instant you won would look like
   * the game had crashed at the moment of the reward.
   *
   * The ball does not. It is not updated at all once the level is won, which
   * is safe only because a won ball can be neither deflating nor re-inflating
   * — player.js makes that true at the goal check. It does mean the ball stays
   * wherever it won, even in mid-air, and a moving platform can slide through
   * it behind the panel; that is accepted, because the panel covers it and a
   * ball that went on rolling behind a results panel would be worse.
   *
   * Auto-advance is counted here, per step, rather than per frame, so that it
   * happens on exactly the step that reaches RESULTS.HOLD on every screen.
   * The comparison allows a hair of float error because `wonFor` is a sum of
   * 1/120ths, and 384 of them come to a shade under 3.2 rather than 3.2.
   */
  step(dt) {
    this.level.update(dt);

    if (this.mode === 'playing') {
      this.ball.update(dt, this.input, this.level);
      // All three hearts gone: the ball has squashed and gone back to the
      // level's start, and the level starts over with it, rebuilt as
      // authored — crates, planks, enemies, the boss and the clock — and
      // the score of this try with it. The new ball re-inflates where the
      // old one would have, with the same moment of safety.
      if (this.ball.restarted) {
        this.start(this.levelIndex);
        this.ball.reviving = CONFIG.DEFLATE.INFLATE;
        this.ball.iframe = CONFIG.HEALTH.RESPAWN_SAFE;
        return;
      }
      if (this.ball.won) {
        this.mode = 'won';
        this.result = scoreFor({
          time: this.level.time,
          pops: this.level.popped.size,
          hits: this.ball.hits,
          par: parFor(this.level.data),
        });
        this.onWin(this);
        // The controls go off, and every press in flight is dropped, on the
        // step the flag is touched. See Input.setControls for what each of
        // those presses would otherwise do.
        this.input.setControls(false);
      }
      return;
    }

    this.wonFor += dt;
    if (this.wonFor < CONFIG.RESULTS.HOLD - 1e-9) return;
    const next = nextLevel(this.levelIndex, this.levels);
    // Null means there is nowhere to go, so the last level stays on its panel
    // rather than promising a level that does not exist. Not a dead end:
    // retry and the grid to level select are both still on it.
    if (next !== null) this.start(next);
  }

  /**
   * A tap at (x, y) on a w-by-h screen, in CSS pixels.
   *
   * Returns what it did: 'retry' having restarted the level, 'levels' handed
   * back for the caller to act on, or null if it was not on a panel button —
   * which includes every tap while the level is being played.
   *
   * 'levels' is handed back rather than acted on because showing another screen
   * is the one thing in this whole flow that needs a browser, and keeping it
   * out is what lets node test everything else.
   */
  tap(x, y, w, h) {
    if (this.mode !== 'won') return null;
    const hit = Panel.at(x, y, w, h);
    if (hit === 'retry') { this.start(this.levelIndex); return 'retry'; }
    if (hit === 'levels') return 'levels';
    return null;
  }

  /**
   * A corner button pressed during play: 'restart' starts this level again
   * and is returned; 'levels' is returned for main.js to act on, because
   * showing another screen needs a DOM. Anything while the panel is up, or any
   * other name, does nothing and returns null.
   */
  act(name) {
    if (this.mode !== 'playing') return null;
    if (name === 'restart') { this.start(this.levelIndex); return 'restart'; }
    if (name === 'levels') return 'levels';
    return null;
  }

  /** How many of the panel's three stars this finish earned: see `scoreFor`. */
  get stars() {
    return this.result ? this.result.stars : 1;
  }

  /** The score the panel shows, 0 until the flag is touched. */
  get score() {
    return this.result ? this.result.score : 0;
  }

  /** The running score during play: the enemies popped so far. */
  get liveScore() {
    return this.level ? this.level.popped.size * CONFIG.SCORE.POP : 0;
  }
}

/** A level's par in seconds: its own `par`, else the table in CONFIG.SCORE. */
export function parFor(data) {
  return data.par ?? CONFIG.SCORE.PAR[data.id] ?? 60;
}

/**
 * The score for one finish, and its stars. Pure arithmetic on four numbers,
 * so a test can check every case without playing a level.
 *
 * @param time  seconds from the level's start (or its last retry) to the flag
 * @param pops  how many different enemies were popped
 * @param hits  hearts lost on the way, a fall included
 * @param par   the level's par, in seconds
 * @returns { score, stars, parts: { finish, pops, time, careful } }
 */
export function scoreFor({ time, pops, hits, par }) {
  const S = CONFIG.SCORE;
  const parts = {
    finish: S.FINISH,
    pops: S.POP * pops,
    time: S.PER_SECOND * Math.max(0, Math.floor(par - time)),
    careful: Math.max(0, S.CAREFUL - S.CAREFUL_LOSS * hits),
  };
  const score = parts.finish + parts.pops + parts.time + parts.careful;
  const stars = 1 + (time <= par ? 1 : 0) + (hits === 0 ? 1 : 0);
  return { score, stars, parts };
}
