/**
 * player.js — the ball.
 *
 * Acceleration rather than instant velocity, so momentum is something the
 * player manages rather than something that happens to them. Everything
 * forgiving about the jump lives here too: coyote time, buffering, and carrying
 * a moving platform's speed on the way off it.
 *
 * DOM-free, and it draws nothing — main.js does that. Which is what lets the
 * whole feel of the game be tested in node in a fraction of a second.
 */
import { CONFIG } from './config.js';
import { step } from './physics.js';

export class Ball {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.r = CONFIG.BALL.R;
    this.vx = 0; this.vy = 0;

    // Drawing only. A ball that slides without turning looks wrong, and one
    // whose turn does not match its speed looks worse.
    this.spin = 0;

    this.grounded = false;
    this.coyote = 0;        // seconds of grace left since leaving the ground
    this.buffer = 0;        // seconds left of a remembered jump press
    this.platform = null;   // the mover under us, if any
    this.jumped = false;    // jumped THIS step
    this.everJumped = false; // jumped at any point — for tests asking "did it?"

    this.warps = 0;         // portal trips so far; main.js snaps the camera on a new one
    this.portalLock = null; // the ring it came out of, until it has left it

    this.dying = 0;         // seconds of deflating left
    this.reviving = 0;      // seconds of re-inflating left

    // Touched the flag: the level is over. Latched and never cleared — a new
    // level means a new ball, which is why there is nothing anywhere that
    // sets this back to false. See the goal check in `update`.
    this.won = false;

    // Where a respawn puts the ball: the spawn to begin with, then the last
    // checkpoint reached. Set by whoever constructs the ball, because the ball
    // is handed its position and not the level.
    this.home = { x, y };
    // The level's actual start, fixed for the ball's whole life — unlike
    // `home`, this never moves to a checkpoint. Running out of hearts sends
    // the ball back here, and only that does: a fall with hearts left goes
    // to `home`.
    this.spawn = { x, y };

    // Every way of failing that actually RELOCATES the ball, counted
    // together — a fall, or running out of hearts. This used to be `falls`,
    // when falling out of the world was the only way to fail; a hazard used
    // to relocate the ball too, and now it usually does not, which is what
    // `hits` below is for.
    this.deaths = 0;

    // Hearts, and every way they are spent. `hits` counts every one, whether
    // or not it emptied the last heart; `deaths` above counts only the
    // relocations. A fresh level, or a relocation once hearts hit zero,
    // refills `hearts` to CONFIG.HEALTH.HEARTS — see `respawn()`.
    this.hearts = CONFIG.HEALTH.HEARTS;
    this.hits = 0;
    this.iframe = 0;          // seconds of invincibility left after a hit
    // Set the instant hearts reach zero, and read (then cleared) by
    // `respawn()`, which then starts the level over from its start.
    this.zeroHearts = false;
    // Set by `respawn()` when hearts ran out: the level is to be started
    // over. flow.js reads it and rebuilds the whole level, so crates, planks,
    // enemies, the boss and the clock all come back as authored. The ball
    // has already gone back to its start by then, so a ball used without
    // flow.js (the tests) gets the same restart in every way it can see.
    this.restarted = false;
  }

  /**
   * Send the ball back to its home — the last checkpoint reached, or the
   * level's start before any — or, once all its hearts are gone, back to the
   * level's own start with every checkpoint un-armed: the level starts over.
   *
   * Running out of hearts once cost only a trip to the last checkpoint (from
   * the scoring update until the polar levels). Oleksandr asked for it back
   * the way it was: three hearts are what a checkpoint protects, and losing
   * all three starts the level from the beginning.
   *
   * Every piece of carried state has to go, not just position. A leftover
   * upward velocity launches the ball off the respawn point; a leftover jump
   * in `buffer` fires the instant it lands; a leftover `platform` makes it
   * ride a platform elsewhere in the level.
   *
   * Needs `level` to put its buttons, enemies and planks back.
   */
  respawn(level) {
    const target = this.zeroHearts ? this.spawn : this.home;
    this.x = target.x;
    this.y = target.y;
    this.vx = 0; this.vy = 0;
    this.spin = 0;
    this.grounded = false;
    this.coyote = 0;
    this.buffer = 0;
    this.platform = null;
    this.portalLock = null;
    this.dying = 0;
    this.reviving = 0;
    // A moment of safety as it reappears, blinking as after a hit.
    this.iframe = CONFIG.HEALTH.RESPAWN_SAFE;
    // A fall or a run-out puts every button and timer back as the level
    // declared it, so a room is never left half-solved in a state nobody
    // chose. levels.mjs makes sure no checkpoint sits between a button and
    // the door it opens, which is what makes this safe.
    if (level) level.resetSenders();
    // And an aimed popper goes back to sleep, or a lob it threw before the
    // fall would land on a button or a plank wall after it.
    if (level) level.resetEnemies();
    if (level && level.resetCrumbles) level.resetCrumbles();
    if (this.zeroHearts) {
      this.hearts = CONFIG.HEALTH.HEARTS;
      this.zeroHearts = false;
      // A start over, not one respawn: home goes back to the start too, or
      // the next ordinary fall would skip back past the ground being redone.
      this.home.x = this.spawn.x;
      this.home.y = this.spawn.y;
      // And the checkpoints un-arm, or none could move `home` off the start
      // again: `takeCheckpoint` skips any already taken.
      if (level) for (const c of level.checkpoints) c.taken = false;
      this.restarted = true;
    }
  }

  /**
   * Lose a heart, if the ball is not already relocating or has already won.
   * Returns whether a heart was actually lost.
   *
   * The shared gate under `hit()` and `die()`: without the `dying` and `won`
   * checks, a ball still overlapping whatever hit it last — a spike it is
   * deflating on top of, the bottom of the world it fell through — would keep
   * losing hearts every single step.
   *
   * `opts.ignoreIframe` lets `die()` skip the invincibility gate that `hit()`
   * otherwise respects. A hazard touch's invincibility means "leave the ball
   * alone for a moment, it just got knocked back and is still in play" — but
   * a fall has already left the play space, so there is no "recover in
   * place" to wait for; it must always relocate, even if the ball is still
   * invincible from a hit moments earlier. Without this, a fall during that
   * 0.5s window would sit un-relocated, off-screen, until iframe expired.
   */
  _loseHeart(opts = {}) {
    if (this.won) return false;
    if (this.dying > 0) return false;
    if (!opts.ignoreIframe && this.iframe > 0) return false;
    this.hearts--;
    this.hits++;
    this.iframe = CONFIG.HEALTH.IFRAME;
    return true;
  }

  /** Begin the squash-and-respawn sequence. `outOfHearts` has the respawn start the level over. */
  _relocate(outOfHearts) {
    this.dying = CONFIG.DEFLATE.TIME;
    this.reviving = 0;
    this.vx = 0; this.vy = 0;
    this.zeroHearts = outOfHearts;
    this.deaths++;
  }

  /**
   * The ball has left the play space — fallen out of the level — and must
   * physically relocate. Costs a heart like anything else, but unlike `hit`
   * there is no "recover in place" available: the ball is gone from the
   * world, so it always relocates, whether or not that heart was its last.
   */
  die() {
    if (!this._loseHeart({ ignoreIframe: true })) return;
    this._relocate(this.hearts <= 0);
  }

  /**
   * Touched a spike or an enemy while still inside the level. With hearts
   * left, this is a flash and a knockback and the ball stays in play under
   * control; at zero hearts it is a relocation like a fall's, but all the
   * way back to the level's start, which begins again.
   *
   * @param knockDir -1 or 1: which way to push the ball, away from whatever
   *                  it touched.
   */
  hit(knockDir) {
    if (!this._loseHeart()) return;
    if (this.hearts <= 0) this._relocate(true);
    else {
      this.vx = knockDir * CONFIG.HEALTH.KNOCKBACK;
      this.vy = -CONFIG.HEALTH.KNOCKBACK_UP;
    }
  }

  /**
   * How the ball should be drawn right now: `sx`/`sy` multipliers, 1 when it
   * is whole. Deflating flattens it, re-inflating swells it back.
   *
   * State, not drawing — which is why it lives here and not in main.js, and
   * why it returns numbers rather than touching a context. It is here at all
   * so that it can be asserted in node: the squash happens off the bottom of
   * the screen when a ball falls out of the world, so until a spike kills one
   * in plain view there is nothing anywhere that can watch it happen.
   *
   * None of this touches `this.r`. That is the collision radius, and the
   * physics must not care what the drawing is doing.
   */
  squash() {
    const D = CONFIG.DEFLATE;
    if (this.dying > 0) {
      const t = 1 - this.dying / D.TIME;       // 0 at death, 1 at the end
      return { sx: 1 + D.SPREAD * t, sy: 1 - D.SQUASH * t };
    }
    if (this.reviving > 0) {
      const t = 1 - this.reviving / D.INFLATE; // 0 on arrival, 1 when done
      // One scale for both axes, so it comes back ROUND rather than as an
      // oval that snaps circular on the last frame.
      const s = D.INFLATE_FROM + (1 - D.INFLATE_FROM) * t;
      return { sx: s, sy: s };
    }
    return { sx: 1, sy: 1 };
  }

  update(dt, input, level) {
    const C = CONFIG;
    this.jumped = false;

    // --- deflating --------------------------------------------------------
    //
    // While the ball is deflating it is not simulated at all: no gravity, no
    // input, no resolution. Everything is deliberate. Gravity would drag the
    // squashed ball through the floor it died on; input would let the player
    // steer a corpse; and resolution against a spike it is still overlapping
    // would fight the death every step.
    //
    // The input is still DRAINED, though — `takeJump` is called and its result
    // thrown away — because a press held through the deflate would otherwise
    // sit in the buffer and fire the instant the ball came back, and the level
    // would resume with a jump nobody asked for.
    if (this.dying > 0) {
      input.takeJump();
      this.dying -= dt;
      if (this.dying <= 0) {
        this.dying = 0;
        this.respawn(level);
        this.reviving = C.DEFLATE.INFLATE;
      }
      return;
    }
    if (this.reviving > 0) this.reviving = Math.max(0, this.reviving - dt);
    if (this.iframe > 0) this.iframe = Math.max(0, this.iframe - dt);

    // A platform we are standing on moved this step, so we move with it. This
    // runs before anything else: the ball should be where the platform put it
    // before gravity and resolution have their say.
    if (this.platform) { this.x += this.platform.dx; this.y += this.platform.dy; }

    // --- along the ground -------------------------------------------------
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    // On ice a held button gets only a little grip, and letting go hardly
    // slows the ball at all (level twenty-nine on).
    const onIce = this.grounded && this.platform && this.platform.ice;
    // Wind pushes the ball along, up to WIND.MAX, and never slows it past
    // that: a ball already going faster than the gust keeps its speed. Rolling
    // with a gust, the ball's own top speed rises to the gust's.
    const push = level.windPush ? level.windPush(this) : 0;
    const top = push && Math.sign(push) === dir ? C.WIND.MAX : C.MAX_SPEED;
    // Deep snow (winter levels): a ball rolling in a drift cannot push past
    // DRIFT.MAX, and loses whatever it carries in over that, quickly. Only on
    // the ground: one hopping across keeps its speed, which is the way through.
    const deep = this.grounded && level.inDrift && level.inDrift(this);
    if (dir && !(deep && dir * this.vx >= C.DRIFT.MAX)) {
      this.vx += dir * C.ACCEL * (this.grounded ? (onIce ? C.ICE.GRIP : 1) : C.AIR_ACCEL) * dt;
      if (Math.abs(this.vx) > top) this.vx = Math.sign(this.vx) * top;
      if (deep && dir * this.vx > C.DRIFT.MAX) this.vx = dir * C.DRIFT.MAX;
    } else if (this.grounded && !dir) {
      // Rolling to a stop. Expressed as a rate, so it does not depend on dt.
      this.vx -= this.vx * Math.min(1, (onIce ? C.ICE.FRICTION : C.GROUND_FRICTION) * dt);
    }
    if (deep && Math.abs(this.vx) > C.DRIFT.MAX) {
      const over = Math.abs(this.vx) - C.DRIFT.MAX;
      this.vx -= Math.sign(this.vx) * over * Math.min(1, C.DRIFT.DRAG * dt);
    }
    if (push) {
      const way = Math.sign(push);
      const before = this.vx * way;
      let v = before + Math.abs(push) * dt;
      if (v > C.WIND.MAX) v = Math.max(before, C.WIND.MAX);
      this.vx = v * way;
    }

    // --- the jump ---------------------------------------------------------
    //
    // takeJump consumes a PRESS. Reading a held button here instead would make
    // the ball bounce the instant it touched anything, for ever.
    if (input.takeJump()) this.buffer = C.BUFFER;
    else this.buffer = Math.max(0, this.buffer - dt);

    if (this.buffer > 0 && this.coyote > 0) {
      this.vy = -C.JUMP_V;
      // Off a mover, take its speed with us. Without this, jumping off a moving
      // platform feels broken in a way players notice and cannot name.
      if (this.platform) this.vx += this.platform.vx;
      this.buffer = 0;
      this.coyote = 0;
      this.grounded = false;
      this.platform = null;
      this.jumped = true;
      this.everJumped = true;
    }

    // --- move, and be pushed back out ------------------------------------
    // Read before resolution, which takes speed away on contact — see "break
    // wood" below, which needs to know how hard the ball was going.
    // A fan's air: ease the ball's rise speed toward what the column wants.
    // Eased rather than pushed, so it floats the same way every time instead
    // of bobbing. A level with no fans answers null.
    const lift = level.fanTarget ? level.fanTarget(this) : null;
    if (lift !== null) this.vy += (lift - this.vy) * Math.min(1, C.FAN.GRIP * dt);

    const vxIn = this.vx;
    const contacts = step(this, level, dt, C);

    // Grounded is DERIVED from the contacts, never set by the terrain. That is
    // what makes standing on a slope, on a crate and on a moving platform all
    // work with no special case for any of them.
    let grounded = false, platform = null;
    for (const c of contacts) {
      if (c.ny < C.GROUND_NY) {
        grounded = true;
        if (c.seg.owner) platform = c.seg.owner;
      }
    }
    this.grounded = grounded;
    this.platform = platform;
    this.coyote = grounded ? C.COYOTE : Math.max(0, this.coyote - dt);

    // --- star orb ------------------------------------------------------------
    // Touching a lit one throws the ball up like a jump, from wherever it is:
    // a row of them carries it over a pit no single jump could cross.
    if (level.touchOrb && level.touchOrb(this)) {
      this.vy = -C.ORB.V;
      this.grounded = false;
      this.coyote = 0;
    }

    // --- bounce pad ---------------------------------------------------------
    //
    // Landing on a pad launches immediately, with no jump button needed and
    // no rest in between. It must not leave `grounded`, `coyote` or
    // `platform` as if this were an ordinary landing:
    //   - a lingering coyote window would let a jump pressed a moment later
    //     fire (using the coyote time this same landing just granted) and
    //     overwrite this velocity with the far weaker JUMP_V;
    //   - a lingering `platform` would make next call's "carry the
    //     platform's motion" line, right at the top of this function, add
    //     `undefined` to the ball's position — a pad has no dx/dy/vx/vy,
    //     the same class of bug crates hit before they got those fields.
    if (platform && platform.bounce) {
      this.vy = -C.BOUNCE.V;
      this.grounded = false;
      this.coyote = 0;
      this.platform = null;
      platform.squashT = C.BOUNCE.SQUASH_TIME;
    }

    // --- break wood -------------------------------------------------------
    //
    // A plank wall gives way to a ball hitting it side-on, heading into it,
    // at BREAKABLE.SPEED or more. The speed is handed back afterwards, so the
    // ball smashes through instead of stopping dead in the doorway it just
    // made. Anything slower, down to BREAKABLE.KNOCK, only rattles it.
    // Below KNOCK is leaning, not knocking, so it does not rattle it for ever
    // by resting or pushing against it — held against the wall, a move
    // button alone adds only about 13px/s of vx a step, comfortably under it.
    for (const c of contacts) {
      const wood = c.seg.owner;
      if (!wood || !wood.breakable || wood.broken) continue;
      if (Math.abs(c.nx) < C.CRATE.PUSH_NX || Math.abs(vxIn) < C.BREAKABLE.KNOCK) continue;
      if (Math.sign(c.nx) === Math.sign(vxIn)) continue;
      if (Math.abs(vxIn) >= C.BREAKABLE.SPEED) {
        level.breakWood(wood);
        this.vx = vxIn;
      } else {
        wood.bump();
      }
      break;
    }

    this.spin += (this.vx / this.r) * dt;

    // --- portals -----------------------------------------------------------
    // Into a ring and out of its twin, at the same speed. Nothing else about
    // the ball changes: a portal is a doorway, not a launcher.
    const out = level.warp ? level.warp(this) : null;
    if (out) {
      this.x = out.x;
      this.y = out.y;
      this.platform = null;
      this.grounded = false;
      this.warps++;
    }

    // --- shove a crate ----------------------------------------------------
    //
    // A push is a SIDE-ON contact with something movable while the player is
    // asking to go that way. Both halves matter: without the direction the
    // ball would drag a crate around merely by resting against it, and without
    // the side-on test it would push the crate along while standing on top of
    // it, which looks like the crate is haunted.
    //
    // The crate slides at its own speed rather than inheriting the ball's, so
    // it feels heavy and stays controllable — and because it is slower than
    // the ball, the ball stays pressed against it and the push continues for
    // as long as the button is held.
    if (dir) {
      for (const c of contacts) {
        const crate = c.seg.owner;
        if (!crate || !crate.movable) continue;
        // c.nx points from the crate towards the ball, so pushing right means
        // being on the crate's left, where nx is negative.
        if (Math.abs(c.nx) < C.CRATE.PUSH_NX) continue;
        if (Math.sign(c.nx) === Math.sign(dir)) continue;

        const moved = crate.tryPush(dir * C.CRATE.PUSH_SPEED * dt, dt, level.solidsFor(crate), C);
        if (moved) {
          // Travel WITH the crate, and at its speed. Without this the push
          // stutters badly and almost stops: resolution takes the ball's speed
          // away on contact, so the crate slides a millimetre out of reach, the
          // ball spends ten steps accelerating back into it, and a crate that
          // should slide at 150px/s crawls at twenty. Moving with it keeps the
          // contact alive, and being held to the crate's speed is what makes a
          // crate feel heavy in the hand instead of merely slow.
          this.x += moved;
          this.vx = dir * C.CRATE.PUSH_SPEED;
        }
        break;
      }
    }

    // --- the flag ---------------------------------------------------------
    //
    // Checked BEFORE the hazards, and that order is the whole of it. A ball
    // that reaches the flag while overlapping a spike must win rather than
    // die: the flag is the reward and it outranks the hazard. Put the hazard
    // first and which of the two happened would depend on how a level was
    // authored — a flag planted a little too close to a spike patch would
    // sometimes end the level and sometimes deflate the ball, with nothing
    // anywhere to explain the difference to a six-year-old.
    //
    // `level.goal` is null on a level that has none, and `won` must stay false
    // for those rather than measuring the distance to `undefined` — which
    // would come out NaN, compare false, and quietly work until the day the
    // arithmetic changed.
    if (!this.won && level.goal) {
      const g = CONFIG.GOAL.R;
      if ((this.x - level.goal.x) ** 2 + (this.y - level.goal.y) ** 2 <= g * g) {
        this.won = true;
        // Whole again, the instant it wins. Nothing calls `update` on a ball
        // whose level is over, so a half-spent re-inflate would freeze exactly
        // where it was and the ball would sit behind the results panel at
        // three-quarter size with the screen still half dimmed — for as long
        // as the panel was up. `dying` cannot be positive here at all, because
        // a deflating ball returns from `update` long before this line.
        this.reviving = 0;
      }
    }

    // --- hazards ----------------------------------------------------------
    //
    // Checked after movement and resolution, so the ball is asked about where
    // it actually ended up rather than where it was heading. Checked before
    // checkpoints, so a checkpoint standing in a patch of spikes cannot be
    // armed by the same step that kills you — which would make failing there
    // permanent.
    //
    // Stomping an enemy is checked FIRST, and if it happens is the only
    // thing that happens this step: landing on an enemy from above defeats
    // it instead of costing a heart, and must not also register as a side
    // hit from the same contact a moment later in the same step.
    if (level.stompEnemy(this)) {
      // The reward half of a stomp: an automatic little hop, no button
      // press needed, the same one-line-override idiom hit() uses for a
      // hazard's knockback below — just upward and welcome this time.
      // A flier throws harder: `stompV` is the biggest bounce of whatever
      // was stomped this step (levels.js).
      this.vy = -(level.stompV || C.ENEMY.STOMP_BOUNCE);
    } else {
      const knock = level.hazardKnockDir(this);
      if (knock !== null) this.hit(knock);
    }

    // --- checkpoints ------------------------------------------------------
    //
    // Checked after the move, so the checkpoint the ball is standing in this
    // step is the one that arms — and after the push, so a checkpoint reached
    // while shoving a crate still counts.
    // A checkpoint's `y` is its GROUND ANCHOR — the flag is drawn upward from
    // it — so home is that anchor lifted by the ball's radius and a little
    // daylight, which is where a ball RESTS on that floor. Homing to the
    // anchor itself puts the ball's centre exactly on the ground segment,
    // where the resolver has nothing to eject it out of: the ball falls
    // through the floor, dies, comes back inside the floor, and the level is
    // destroyed with no way out at all. Measured at 21 deaths in 20 seconds
    // before this line existed.
    const reached = level.takeCheckpoint(this.x, this.y);
    if (reached) {
      this.home.x = reached.x;
      this.home.y = reached.y - this.r - C.CHECKPOINT.CLEARANCE;
      // A checkpoint is a clean slate as well as a place to come back to:
      // damage taken on the way here should not make the stretch ahead
      // harder than the level intended.
      this.hearts = C.HEALTH.HEARTS;
    }

    // --- tell the wiring where we are --------------------------------------
    level.noteBall(this);

    // --- fell out of the world -------------------------------------------
    //
    // `bounds.h` is exactly the lowest the camera is ever allowed to show, so
    // a ball below it is off the bottom of the screen and is never coming back
    // under its own power. It fails the same way a spike fails it, through the
    // same `die`, so there is one fail path and not two.
    if (this.y - this.r > level.bounds.h) this.die();
  }
}
