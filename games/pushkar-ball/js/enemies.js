/**
 * enemies.js — the enemy types.
 *
 * Like a spike, an enemy is NOT a collider: the ball never bounces off one,
 * it rolls into (or lands on) one and something happens — a stomp defeats
 * it, anything else costs a heart via the same `Ball.hit()` a spike already
 * calls. That is what makes a walker and a fixed popper pure functions of level
 * time, the same trick levels.js's moving platforms already use: no physics
 * simulation needed to know where either one is at time *t*, which is what
 * lets a test assert an exact position with no browser.
 *
 * The roller is the one exception — see makeRoller's own comment. The
 * charger is written in the small state-machine shape below
 * (`enterState`/`runStates`), which every new enemy uses.
 */
import { circleHitsBox } from './hazards.js';
import { segmentHitsBox, step } from './physics.js';
// The boss's crown is wired like a door. circuits.js imports nothing, so
// this adds no cycle and nothing that touches the DOM.
import { powered, lampLit, parseNeed, lamp } from './circuits.js';

/**
 * Walker: paces back and forth, `x = patrolCenter + amplitude * sin(t * speed)`.
 *
 * @param e   level data: { x: patrolCenter, y, amplitude, speed? }
 * @param cfg CONFIG, handed in explicitly rather than imported, so a test can
 *            hand it a CONFIG built for the purpose if it ever needs to.
 */
export function makeWalker(e, cfg) {
  const W = cfg.ENEMY.WALKER;
  const speed = e.speed ?? W.SPEED;
  const w = {
    kind: 'walker',
    alive: true,
    r: W.R,
    x: e.x,
    y: e.y,

    /** Same signature every enemy type gets, even the ones that ignore most of it — see makeRoller. */
    update(dt, t, level, cfg) {
      w.x = e.x + e.amplitude * Math.sin(t * speed);
    },

    box() {
      return { x: w.x - w.r, y: w.y - w.r, w: w.r * 2, h: w.r * 2 };
    },

    /** A walker never throws anything. */
    activeProjectile(t) {
      return null;
    },
  };
  w.update(0, 0, null, cfg);
  return w;
}

const POPPER_FIXED = {
  // A timed popper has one state: its lob is a pure function of level time,
  // asked for directly by activeProjectile(t). This is level two's popper,
  // which keeps the lob it was tuned against through `fixed: true`.
  timed: { update() {} },
};

/** Is the ball in front of this aimed popper, within its range, near its height? */
function popperSees(p, level, P) {
  const b = level && level.ball;
  if (!b || b.dying) return false;
  const dx = b.x - p.x;
  return Math.sign(dx) === p.dir && Math.abs(dx) <= p.range && Math.abs(b.y - p.y) < P.LEVEL_TOL;
}

/**
 * The launch velocity that carries a lob from just above the popper to its
 * locked target in exactly its `flight` seconds. The aim arc and the lob both
 * ask this, so the arc he is warned with is the arc that flies.
 */
function lobVelocity(p, cfg) {
  const F = p.flight;
  const x0 = p.x, y0 = p.y - p.r;
  return { x0, y0, vx: (p.target.x - x0) / F, vy: (p.target.y - y0 - 0.5 * cfg.GRAVITY * F * F) / F };
}

/** The lob's position `s` seconds after launch: closed form, never integrated. */
function lobAt(p, s, cfg) {
  const L = p.lob;
  return { x: L.x0 + L.vx * s, y: L.y0 + L.vy * s + 0.5 * cfg.GRAVITY * s * s, r: cfg.ENEMY.POPPER.PROJ_R };
}

const POPPER_AIMED = {
  idle: {
    // The target is locked the moment it sees the ball, on the step it starts
    // aiming, and never moves after: the arc he sees is the arc that flies.
    // Never behind itself, never past its range.
    update(p, dt, level, cfg) {
      if (!popperSees(p, level, cfg.ENEMY.POPPER)) return;
      const b = level.ball;
      const reach = Math.min(Math.abs(b.x - p.x), p.range);
      p.target = { x: p.x + p.dir * reach, y: b.y };
      return 'aim';
    },
  },
  aim: {
    update(p, dt, level, cfg) { if (p.stateT >= cfg.ENEMY.POPPER.AIM) return 'fire'; },
  },
  fire: {
    enter(p) { p.lob = null; },
    update(p, dt, level, cfg) {
      if (!p.lob) {
        // `shot` is this lob's presser key, made once per shot: a button
        // sees one hit per lob, never a fresh one every step.
        p.lob = { ...lobVelocity(p, cfg), shot: {} };
      }
      const q = lobAt(p, p.stateT, cfg);
      p.lobNow = q;
      // Ends at the first solid thing it meets, past the target or not.
      // Planks break; anything else just stops it. Nothing here is random, so
      // where a lob ends depends only on where it was aimed.
      const bx = q.x - q.r, by = q.y - q.r, w = q.r * 2;
      const hit = level.near(q.x, q.y, q.r * 2).find((s) => segmentHitsBox(s, bx, by, w, w));
      if (hit || q.y > level.bounds.h) {
        if (hit && hit.owner && hit.owner.breakable && !hit.owner.broken) level.breakWood(hit.owner);
        return 'reload';
      }
    },
  },
  reload: {
    enter(p) { p.target = null; },
    update(p, dt, level, cfg) {
      // The lob's last position (the one that touched something) stays a
      // presser on the step fire ends AND on this state's first step, under
      // the same `shot` key — still one hit — so a lob ending against a
      // button's post counts as having touched its cap. (Fire's first sample
      // is at s = dt, since runStates ages a state before asking it.)
      if (p.stateT > dt * 1.5) p.lobNow = null;
      if (p.stateT >= cfg.ENEMY.POPPER.RELOAD) return 'idle';
    },
  },
};

/**
 * Popper: stationary, and one of two kinds.
 *
 * A fixed popper (`fixed: true`, level two's) lobs a soft round ball on a
 * timer. Its projectile is a closed-form parabola from its launch time,
 * asked for directly by `activeProjectile(t)`, never simulated step by step;
 * its one-state machine has nothing to do but age.
 *
 * An aimed popper (no `fixed`) waits until the ball is in front of it within
 * its `range`, locks the spot where the ball was, draws the dotted arc to it
 * for AIM seconds, then lobs onto exactly that arc. The lob ends at the
 * first solid thing it meets, breaking planks, and presses a button it hits
 * (Level.update puts it among the pressers). `activeProjectile` ignores `t`
 * for it: an aimed lob belongs to the machine, not the clock.
 *
 * @param e   level data: { x, y, dir?: 1|-1, fixed?, period?, phase?, range?, flight? }
 */
export function makePopper(e, cfg) {
  const P = cfg.ENEMY.POPPER;
  const dir = e.dir ?? 1;
  if (!e.fixed) {
    const p = {
      kind: 'popper', alive: true, r: P.R, x: e.x, y: e.y, dir,
      fixed: false,
      // How far ahead it notices and can reach: the level's, else CONFIG's.
      // Ask the loaded popper, never the config (levels.mjs does).
      range: e.range ?? P.RANGE,
      // How long a lob takes to reach the spot it locked: the level's, else
      // CONFIG's FLIGHT. A shorter flight is a lower arc. Ask the loaded
      // popper, never the config.
      flight: e.flight ?? P.FLIGHT,
      target: null, lob: null, lobNow: null,
      // Its body presses nothing and blocks nothing; its lob presses, through
      // its own loop in Level.update.
      presses: false, blocks: false,
      state: 'idle', stateT: 0,
      update(dt, t, level, cfg) { runStates(p, POPPER_AIMED, dt, level, cfg); },
      /** Back to sleep, with nothing aimed and nothing in flight. Called on every respawn. */
      reset() {
        p.state = 'idle'; p.stateT = 0;
        p.target = null; p.lob = null; p.lobNow = null;
      },
      box() { return { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 }; },
      /** The lob in flight, or null. Ignores `t`: an aimed lob is the machine's, not the clock's. */
      activeProjectile() { return p.state === 'fire' ? p.lobNow : null; },
    };
    return p;
  }

  const period = e.period ?? P.PERIOD;
  const phase = e.phase || 0;
  // Time-of-flight until the projectile returns to launch height — the
  // closed-form root of `0 = -VY0*t + 0.5*GRAVITY*t^2` other than t=0.
  const flight = (2 * P.VY0) / cfg.GRAVITY;

  const p = {
    kind: 'popper',
    alive: true,
    r: P.R,
    x: e.x,
    y: e.y,
    dir,
    fixed: true,
    presses: false,
    blocks: false,
    state: 'timed',
    stateT: 0,

    /** A fixed popper never moves; its state machine has nothing to do but age. */
    update(dt, t, level, cfg) { runStates(p, POPPER_FIXED, dt, level, cfg); },

    box() {
      return { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };
    },

    /**
     * Where the lobbed ball is at level time `t`, or null between launches.
     *
     * `cycle` is time since the most recent launch, wrapped into [0, period)
     * with a positive-modulo trick so a `t` before `phase` still gives a
     * sane answer rather than a negative cycle.
     */
    activeProjectile(t) {
      const since = t - phase;
      const cycle = ((since % period) + period) % period;
      if (cycle > flight) return null;
      return {
        x: p.x + dir * P.VX * cycle,
        y: p.y - P.VY0 * cycle + 0.5 * cfg.GRAVITY * cycle * cycle,
        r: P.PROJ_R,
      };
    },
  };
  return p;
}

/**
 * Roller: a spiky ball that rolls along the ground under real gravity and
 * ground collision — the same physics engine the player ball uses (see
 * physics.js's `step`), driven by a scripted horizontal push rather than
 * player input, reversing at the ends of its patrol range or when it hits a
 * wall.
 *
 * This is the one enemy that is NOT a pure function of level time — its
 * behaviour comes from the same real collision resolution the player ball
 * gets, which is the whole point (it behaves like a hazard that happens to
 * move, the way a ball naturally would on the level's own slopes) but also
 * means there is no closed form to test its position against. See
 * tests/offline/enemies.mjs check 4 for the weaker, still concrete proof
 * this gets instead: it stays inside its patrol range and never falls
 * through the ground.
 *
 * @param e   level data: { x, y, from, to, dir?: 1|-1 }
 */
export function makeRoller(e, cfg) {
  const R = cfg.ENEMY.ROLLER;
  const r = {
    kind: 'roller',
    alive: true,
    r: R.R,
    x: e.x,
    y: e.y,
    vx: (e.dir ?? 1) * R.SPEED,
    vy: 0,

    /**
     * @param level anything with `near(x, y, r)`, exactly what `step` itself
     *              asks for — the real Level already provides this.
     */
    update(dt, t, level, cfg) {
      if (r.x <= e.from) r.vx = Math.abs(r.vx);
      if (r.x >= e.to) r.vx = -Math.abs(r.vx);
      const contacts = step(r, level, dt, cfg);
      // A near-vertical contact normal means a wall, not the ground —
      // turn around rather than pushing uselessly into it until the patrol
      // bound above is reached, which could be a long way off.
      //
      // This assumes at most one wall-ish contact lands in a single step —
      // two in the same step would flip twice and net no reversal at all.
      // Not reachable by anything placed in a level yet (nothing puts a
      // roller near geometry narrower than its own diameter), but worth
      // knowing before a level ever does.
      for (const c of contacts) {
        if (Math.abs(c.nx) > 0.5) r.vx = -r.vx;
      }
    },

    box() {
      return { x: r.x - r.r, y: r.y - r.r, w: r.r * 2, h: r.r * 2 };
    },

    /** A roller never throws anything. */
    activeProjectile(t) {
      return null;
    },
  };
  return r;
}

/**
 * The shape every new enemy is written in: a table of named states, each an
 * `update(e, dt, level, cfg)` that returns the next state's name or nothing,
 * and optionally an `enter(e)`. `e.stateT` is seconds in the current state;
 * a timed state reads it itself.
 *
 * A state changes only on a timer, a distance check or a contact, never at
 * random — the same situation plays out the same way every time, which is
 * what lets a child learn it and Node test it.
 */
export function enterState(e, states, name) {
  e.state = name;
  e.stateT = 0;
  if (states[name].enter) states[name].enter(e);
}

/** One step of a state machine: age the state, ask it, and change if told to. */
export function runStates(e, states, dt, level, cfg) {
  e.stateT += dt;
  const next = states[e.state].update(e, dt, level, cfg);
  if (next && next !== e.state) enterState(e, states, next);
}

/**
 * Move a charger one step through the real physics, like the roller, and
 * report the contact in front of it, if any — something with a near-vertical
 * normal pointing back at it. Also keeps `grounded`, which the wiring reads.
 */
function stepCharger(c, level, dt, cfg) {
  const contacts = step(c, level, dt, cfg);
  c.grounded = contacts.some((k) => k.ny < -0.5);
  return contacts.find((k) => Math.abs(k.nx) > 0.5 && Math.sign(k.nx) === -c.dir) || null;
}

/** Is the ball on this charger's level, in front of it, and within its sight? */
function sees(c, level, K) {
  const b = level && level.ball;
  if (!b || b.dying) return false;
  const dx = b.x - c.x;
  return Math.sign(dx) === c.dir && Math.abs(dx) < c.see && Math.abs(b.y - c.y) < K.LEVEL_TOL;
}

const CHARGER = {
  patrol: {
    update(c, dt, level, cfg) {
      const K = cfg.ENEMY.CHARGER;
      if (c.x <= c.from) c.dir = 1;
      if (c.x >= c.to) c.dir = -1;
      if (sees(c, level, K)) return 'windup';
      // A shell in front turns it, as a wall would: only a charge flips one.
      const shell = touching(c, level, 'shell');
      if (shell && Math.sign(shell.x - c.x) === c.dir) c.dir = -c.dir;
      c.vx = c.dir * K.PATROL_SPEED;
      // Anything solid in front turns it round — planks included: only a
      // charge breaks wood.
      if (stepCharger(c, level, dt, cfg)) c.dir = -c.dir;
    },
  },
  windup: {
    enter(c) { c.vx = 0; },
    update(c, dt, level, cfg) {
      c.vx = 0;
      stepCharger(c, level, dt, cfg);
      if (c.stateT >= cfg.ENEMY.CHARGER.WINDUP) return 'charge';
    },
  },
  charge: {
    update(c, dt, level, cfg) {
      c.vx = c.dir * cfg.ENEMY.CHARGER.CHARGE_SPEED;
      // A charge into a shell flips it, and stops the charger as stone would.
      // A shell already flipped is not in the way: a charge passes through
      // it harmlessly, as it would through any enemy.
      const shell = touching(c, level, 'shell');
      if (shell && shell.state === 'patrol' && Math.sign(shell.x - c.x) === c.dir) {
        shell.flip(c.dir);
        return 'dazed';
      }
      const hit = stepCharger(c, level, dt, cfg);
      // Never past the end of its range. levels.mjs proves there is ground
      // under all of it, which is what "never charges off a ledge" rests on.
      const end = c.dir > 0 ? c.to : c.from;
      if (c.dir > 0 ? c.x >= end : c.x <= end) {
        c.x = end;
        return 'dazed';
      }
      if (!hit) return;
      const owner = hit.seg.owner;
      if (owner && owner.breakable) {
        level.breakWood(owner);
        return;
      }
      if (owner && owner.movable) {
        c.shoving = owner;
        c.shoveLeft = cfg.ENEMY.CHARGER.CRATE_SHOVE;
      }
      return 'dazed';
    },
  },
  dazed: {
    enter(c) { c.vx = 0; },
    update(c, dt, level, cfg) {
      c.vx = 0;
      stepCharger(c, level, dt, cfg);
      // A crate it ran into slides on a little, at a crate's own push speed,
      // through the crate's own tryPush — which refuses anything that would
      // put it inside something, so a shove can never wedge a crate.
      if (c.shoving) {
        const moved = c.shoving.tryPush(c.dir * cfg.CRATE.PUSH_SPEED * dt, dt, level.solidsFor(c.shoving), cfg);
        c.shoveLeft -= Math.abs(moved);
        if (!moved || c.shoveLeft <= 0) c.shoving = null;
      }
      if (c.stateT >= cfg.ENEMY.CHARGER.DAZED) return 'patrol';
    },
  },
  popped: {
    enter(c) { c.vx = 0; c.vy = 0; c.shoving = null; },
    update(c, dt, level, cfg) {
      const K = cfg.ENEMY.CHARGER;
      if (c.stateT < K.RETURN) return;
      // Never back on top of him. A keep-away box round home, not a sight
      // line: `sees` splits the axes (sight across, LEVEL_TOL up and down)
      // because it asks what the charger can notice, and this asks whether it
      // is about to appear on top of him, which has no front or back. Its own
      // `see` on both axes, so a level that widens a charger's reach widens
      // the room it gives him too. And never back inside a crate sitting on
      // its home: homeClear refuses that too.
      if (!homeClear(c, level, c.see)) return;
      c.x = c.home.x; c.y = c.home.y;
      c.dir = c.home.dir;
      c.alive = true;
      c.returnT = K.PUFF_TIME;
      return 'patrol';
    },
  },
};

/**
 * Charger: patrols, notices the ball in front of it, winds up, charges in a
 * straight line until it meets something, and sits dazed. See the spec,
 * docs/superpowers/specs/2026-09-18-charger-enemy-state-machines-design.md.
 *
 * Moves through the real physics, like the roller, so gates, stone, crates
 * and slopes stop it with no special case. Hurts on any contact except while
 * dazed; can be stomped only while dazed; a popped one comes back.
 *
 * @param e   level data: { x, y, from, to, dir?: 1|-1, see? } — x, y is home
 */
export function makeCharger(e, cfg) {
  const K = cfg.ENEMY.CHARGER;
  const c = {
    kind: 'charger',
    popShade: { fill: 'CHARGER_POP', edge: 'CHARGER_POP_EDGE' },
    alive: true,
    r: K.R,
    x: e.x,
    y: e.y,
    vx: 0,
    vy: 0,
    dir: e.dir ?? 1,
    from: e.from,
    to: e.to,
    // How far ahead it notices the ball. CONFIG's SEE unless the level says
    // otherwise: a charger whose yard is wider than the default sight can be
    // given enough to watch the whole of it, so a ball that misses the door is
    // noticed where it stands instead of having to find a sight line nothing
    // on screen shows.
    see: e.see ?? K.SEE,
    home: { x: e.x, y: e.y, dir: e.dir ?? 1 },
    grounded: false,
    shoving: null,
    shoveLeft: 0,
    returnT: 0,          // cosmetic: its return puff
    state: 'patrol',
    stateT: 0,

    // What Level.update and the hit rules ask of any enemy that uses the
    // world. The roadmap's "holds a plate while dazed" is `heavy`.
    // Two separate questions: does it press buttons (and weigh plates), and
    // does a closing gate refuse to come down on it. A charger does both.
    presses: true,
    blocks: true,
    get heavy() { return c.state === 'dazed'; },
    get stompable() { return c.state === 'dazed'; },
    get harmless() { return c.state === 'dazed'; },

    update(dt, t, level, cfg) {
      // stompEnemy only ever sets `alive`; the machine notices.
      if (!c.alive && c.state !== 'popped') enterState(c, CHARGER, 'popped');
      c.returnT = Math.max(0, c.returnT - dt);
      runStates(c, CHARGER, dt, level, cfg);
    },

    box() {
      return { x: c.x - c.r, y: c.y - c.r, w: c.r * 2, h: c.r * 2 };
    },

    /** A charger never throws anything. */
    activeProjectile(t) {
      return null;
    },
  };
  return c;
}

/**
 * May a popped enemy reappear at home? Not with the ball within `clear` on
 * either axis, and not inside a crate sitting there — both would put it on
 * top of something.
 */
function homeClear(e, level, clear) {
  const b = level && level.ball;
  if (b && Math.abs(b.x - e.home.x) < clear && Math.abs(b.y - e.home.y) < clear) return false;
  const h = { x: e.home.x - e.r, y: e.home.y - e.r, w: e.r * 2, h: e.r * 2 };
  return !((level && level.crates) || []).some((c) => c.x < h.x + h.w && c.x + c.w > h.x && c.y < h.y + h.h && c.y + c.h > h.y);
}

/** Another alive enemy of `kind` overlapping this one's box, if any. */
function touching(e, level, kind) {
  const a = e.box();
  return ((level && level.enemies) || []).find((o) => {
    if (o === e || !o.alive || o.kind !== kind) return false;
    const b = o.box();
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  });
}

/** Move a shell one step through the real physics; true if something solid is in front of it. */
function stepShell(s, level, dt, cfg) {
  const contacts = step(s, level, dt, cfg);
  s.grounded = contacts.some((k) => k.ny < -0.5);
  return contacts.some((k) => Math.abs(k.nx) > 0.5 && Math.sign(k.nx) === -s.dir);
}

/**
 * A crate falling onto this shell fast enough to flip it, if any. Crates
 * update before enemies in Level.update, so a crate on its landing step has
 * already had its vy zeroed — but it overlaps the shell's box, still falling,
 * on the steps before that, and that is when this sees it.
 */
function fallingCrateOn(s, level, S) {
  const a = s.box();
  return ((level && level.crates) || []).find((c) => c.vy >= S.FLIP_VY &&
    c.x < a.x + a.w && c.x + c.w > a.x && c.y + c.h > a.y && c.y < a.y + a.h);
}

const SHELL = {
  patrol: {
    update(s, dt, level, cfg) {
      const S = cfg.ENEMY.SHELL;
      const crate = fallingCrateOn(s, level, S);
      if (crate) { s.flip(s.x >= crate.x + crate.w / 2 ? 1 : -1); return; }
      if (s.x <= s.from) s.dir = 1;
      if (s.x >= s.to) s.dir = -1;
      s.vx = s.dir * S.PATROL_SPEED;
      // Anything solid in front turns it — a button's post included, which is
      // why a shell never presses buttons — and so does a charger it meets
      // walking. Only a charge flips it.
      const other = touching(s, level, 'charger');
      const blocked = stepShell(s, level, dt, cfg);
      if (blocked || (other && Math.sign(other.x - s.x) === s.dir && other.state !== 'charge')) s.dir = -s.dir;
    },
  },
  flipped: {
    update(s, dt, level, cfg) {
      const S = cfg.ENEMY.SHELL;
      s.vx = s.stateT < S.KICK_TIME ? s.kick * S.KICK : 0;
      // The kick never carries it out of its own range: levels.mjs proves
      // ground under the range, and nothing past it. A kick whose next step
      // would leave the range is spent there.
      const nx = s.x + s.vx * dt;
      if (nx < s.from || nx > s.to) { s.kick = 0; s.vx = 0; }
      stepShell(s, level, dt, cfg);
      // Backstop only: the line above should already have kept it inside.
      s.x = Math.min(s.to, Math.max(s.from, s.x));
      if (s.stateT >= S.FLIPPED) { s.kick = 0; return 'patrol'; }
    },
  },
  popped: {
    enter(s) { s.vx = 0; s.vy = 0; s.kick = 0; },
    update(s, dt, level, cfg) {
      const S = cfg.ENEMY.SHELL;
      if (s.stateT < S.RETURN) return;
      if (!homeClear(s, level, S.RETURN_CLEAR)) return;
      s.x = s.home.x; s.y = s.home.y; s.dir = s.home.dir;
      s.alive = true;
      s.returnT = S.PUFF_TIME;
      return 'patrol';
    },
  },
};

/**
 * Shell: armoured, slow, and heavy. Cannot be stomped upright; flipped by a
 * falling crate or a charger's dash, it lies harmless and stompable for
 * FLIPPED seconds, then rights itself. A popped one comes back. See the spec,
 * docs/superpowers/specs/2026-10-05-shell-aimed-popper-design.md.
 *
 * Not a collider: a crate that flips it lands on the floor through it, and
 * the shell is kicked out from under, through the real physics.
 *
 * @param e   level data: { x, y, from, to, dir?: 1|-1 } — x, y is home
 */
export function makeShell(e, cfg) {
  const S = cfg.ENEMY.SHELL;
  const s = {
    kind: 'shell',
    popShade: { fill: 'SHELL_POP', edge: 'SHELL_POP_EDGE' },
    alive: true,
    r: S.R,
    x: e.x,
    y: e.y,
    vx: 0,
    vy: 0,
    dir: e.dir ?? 1,
    from: e.from,
    to: e.to,
    home: { x: e.x, y: e.y, dir: e.dir ?? 1 },
    grounded: false,
    kick: 0,             // -1, 0 or 1: which way a flip knocked it
    returnT: 0,          // cosmetic: its return puff
    state: 'patrol',
    stateT: 0,

    // Weight, not buttons: it holds plates in every state it is there for
    // (Level.update skips it while popped), and a gate never closes on it;
    // it turns at a button's post.
    presses: false,
    blocks: true,
    heavy: true,
    get stompable() { return s.state === 'flipped'; },
    get harmless() { return s.state === 'flipped'; },

    /** Knocked onto its back. `dir` is which way it is kicked: -1, 1, or 0 for not at all. */
    flip(dir) {
      if (!s.alive || s.state === 'flipped') return;
      s.kick = dir;
      enterState(s, SHELL, 'flipped');
    },

    /**
     * A respawn: home, upright, patrolling, alive, nothing carried over —
     * not a kick, not a fall speed, not a return puff.
     */
    reset() {
      s.x = s.home.x; s.y = s.home.y; s.dir = s.home.dir;
      s.vx = 0; s.vy = 0;
      s.kick = 0;
      s.alive = true;
      s.grounded = false;
      s.returnT = 0;
      enterState(s, SHELL, 'patrol');
    },

    update(dt, t, level, cfg) {
      // stompEnemy only ever sets `alive`; the machine notices.
      if (!s.alive && s.state !== 'popped') enterState(s, SHELL, 'popped');
      s.returnT = Math.max(0, s.returnT - dt);
      runStates(s, SHELL, dt, level, cfg);
    },

    box() {
      return { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 };
    },

    /** A shell never throws anything. */
    activeProjectile(t) {
      return null;
    },
  };
  return s;
}

const FLIER = {
  fly: {
    update(f, dt, level) {
      f.place(level ? level.time : 0);
    },
  },
  popped: {
    update(f, dt, level, cfg) {
      const F = cfg.ENEMY.FLIER;
      f.place(level ? level.time : 0);
      if (f.stateT < F.RETURN) return;
      const b = level && level.ball;
      if (b && Math.abs(b.x - f.x) < F.RETURN_CLEAR && Math.abs(b.y - f.y) < F.RETURN_CLEAR) return;
      f.alive = true;
      f.returnT = F.PUFF_TIME;
      return 'fly';
    },
  },
};

/**
 * Flier: a winged bug floating on a sine of level time — the same reason
 * platforms do, so it is where it was on every attempt. It never touches the
 * ground and uses nothing in the world: it presses no button, weighs no
 * plate, holds no gate. Touched from the side it hurts like any enemy;
 * stomped, it pops and throws the ball a whole jump high (STOMP_BOUNCE), so a
 * row of them is a way across. A popped one comes back once RETURN has passed
 * and the ball is RETURN_CLEAR away from where it now floats.
 *
 * @param e   level data: { x, y, axis?: 'x'|'y', dist?, period?, phase? } — x, y
 *            is the middle of its float
 */
export function makeFlier(e, cfg) {
  const F = cfg.ENEMY.FLIER;
  const f = {
    kind: 'flier',
    popShade: { fill: 'FLIER_POP', edge: 'FLIER_POP_EDGE' },
    alive: true,
    r: F.R,
    x: e.x,
    y: e.y,
    vx: 0,
    vy: 0,
    dir: 1,
    home: { x: e.x, y: e.y },
    axis: e.axis || 'y',
    dist: e.dist ?? F.DIST,
    period: e.period ?? F.PERIOD,
    phase: e.phase || 0,
    grounded: false,
    returnT: 0,
    state: 'fly',
    stateT: 0,
    stompBounce: F.STOMP_BOUNCE,
    presses: false,
    blocks: false,
    heavy: false,

    /** Put it where its float has it at level time `t`, facing the way it goes. */
    place(t) {
      const a = (t / f.period + f.phase) * Math.PI * 2;
      const off = Math.sin(a) * f.dist;
      const v = Math.cos(a);
      f.x = f.home.x + (f.axis === 'x' ? off : 0);
      f.y = f.home.y + (f.axis === 'y' ? off : 0);
      if (f.axis === 'x' && Math.abs(v) > 1e-6) f.dir = v > 0 ? 1 : -1;
    },

    /** A respawn: alive, floating, nothing carried over. */
    reset() {
      f.alive = true;
      f.returnT = 0;
      enterState(f, FLIER, 'fly');
    },

    update(dt, t, level, cfg) {
      if (!f.alive && f.state !== 'popped') enterState(f, FLIER, 'popped');
      f.returnT = Math.max(0, f.returnT - dt);
      runStates(f, FLIER, dt, level, cfg);
    },

    box() {
      return { x: f.x - f.r, y: f.y - f.r, w: f.r * 2, h: f.r * 2 };
    },

    /** A flier never throws anything. */
    activeProjectile() {
      return null;
    },
  };
  f.place(0);
  return f;
}

// --- The boss (level thirty) -------------------------------------------------

/** Where the floor, wall or ledge under x is: the highest stone top at or below `from`. */
function landingY(level, x, from, floor) {
  let y = floor;
  for (const w of level.walls || []) {
    if (x < w.x || x > w.x + w.w) continue;
    if (w.y >= from && w.y < y) y = w.y;
  }
  return y;
}

/** Is the ball on the boss's floor, inside its arena, and in sight? */
function bossSees(b, level, B) {
  const ball = level && level.ball;
  if (!ball || ball.dying) return false;
  if (ball.x < b.arena[0] || ball.x > b.arena[1]) return false;
  return Math.abs(ball.x - b.x) < B.SEE && Math.abs(ball.y - b.y) < B.LEVEL_TOL;
}

/** One step through the real physics; the contact in front of it, if any. */
function stepBoss(b, level, dt, cfg) {
  const contacts = step(b, level, dt, cfg);
  b.grounded = contacts.some((k) => k.ny < -0.5);
  return contacts.find((k) => Math.abs(k.nx) > 0.5 && Math.sign(k.nx) === -b.dir) || null;
}

/** The boss has run into stone: dazed, the screen shakes, and (later on) the roof drops stones. */
function bossCrash(b, level, cfg) {
  const B = b.B;
  level.fx.shake = Math.max(level.fx.shake, B.SHAKE);
  const n = B.STONES[b.phase] || 0;
  const ball = level.ball;
  const mid = ball ? ball.x : b.x;
  for (let i = 0; i < n; i++) {
    const x = Math.max(b.arena[0] + B.STONE_R, Math.min(b.arena[1] - B.STONE_R, mid + (i - (n - 1) / 2) * B.STONE_GAP));
    const land = landingY(level, x, b.floor - B.STONE_DROP + B.STONE_R, b.floor);
    b.stones.push({ x, top: b.floor - B.STONE_DROP, land, y: b.floor - B.STONE_DROP, vy: 0, t: 0, r: B.STONE_R });
  }
}

const BOSS = {
  // Asleep at home until the ball comes into its arena.
  sleep: {
    enter(b) { b.vx = 0; },
    update(b, dt, level, cfg) {
      b.vx = 0;
      stepBoss(b, level, dt, cfg);
      const ball = level && level.ball;
      if (ball && !ball.dying && ball.x > b.wake && ball.x < b.arena[1]) return 'roar';
    },
  },
  // A roar: the screen shakes and the fight gate comes down.
  roar: {
    enter(b) { b.vx = 0; },
    update(b, dt, level, cfg) {
      b.vx = 0;
      stepBoss(b, level, dt, cfg);
      level.fx.shake = Math.max(level.fx.shake, 0.15);
      if (b.stateT >= b.B.ROAR) return 'walk';
    },
  },
  // Pacing its floor. The moment the ball is on that floor and in sight it
  // turns to face it and winds up.
  walk: {
    update(b, dt, level, cfg) {
      const B = b.B;
      if (bossSees(b, level, B)) {
        b.dir = Math.sign(level.ball.x - b.x) || b.dir;
        return 'windup';
      }
      if (b.x <= b.from) b.dir = 1;
      if (b.x >= b.to) b.dir = -1;
      b.vx = b.dir * B.WALK[b.phase];
      if (stepBoss(b, level, dt, cfg)) b.dir = -b.dir;
    },
  },
  windup: {
    enter(b) { b.vx = 0; },
    update(b, dt, level, cfg) {
      const B = b.B;
      b.vx = 0;
      stepBoss(b, level, dt, cfg);
      // It keeps its eyes on the ball for the first half of the wind-up, then
      // commits: a ball that moves late is charged where it was.
      const ball = level.ball;
      if (ball && b.stateT < B.WINDUP[b.phase] / 2) b.dir = Math.sign(ball.x - b.x) || b.dir;
      if (b.stateT >= B.WINDUP[b.phase]) return 'charge';
    },
  },
  charge: {
    update(b, dt, level, cfg) {
      const B = b.B;
      b.vx = b.dir * B.CHARGE[b.phase];
      const hit = stepBoss(b, level, dt, cfg);
      const end = b.dir > 0 ? b.to : b.from;
      const past = b.dir > 0 ? b.x >= end : b.x <= end;
      if (hit || past) {
        if (past) b.x = end;
        bossCrash(b, level, cfg);
        return 'dazed';
      }
    },
  },
  dazed: {
    enter(b) { b.vx = 0; },
    update(b, dt, level, cfg) {
      b.vx = 0;
      stepBoss(b, level, dt, cfg);
      if (b.stateT >= b.B.DAZED[b.phase]) return 'walk';
    },
  },
  // A good stomp: it reels away from the ball, then gets up angrier.
  hurt: {
    enter(b) { b.vx = 0; },
    update(b, dt, level, cfg) {
      const B = b.B;
      const slide = Math.max(0, 1 - b.stateT / B.HURT);
      b.vx = b.knock * 260 * slide;
      const was = b.dir;
      b.dir = Math.sign(b.vx) || b.dir;
      if (stepBoss(b, level, dt, cfg)) b.vx = 0;
      b.dir = was;
      if (b.stateT >= B.HURT) return 'angry';
    },
  },
  // Between phases: it hops and lands with a shockwave along the floor.
  angry: {
    enter(b) { b.vx = 0; b.landed = false; },
    update(b, dt, level, cfg) {
      const B = b.B;
      b.vx = 0;
      stepBoss(b, level, dt, cfg);
      const hop = 0.7;
      b.lift = b.stateT < hop ? Math.sin((b.stateT / hop) * Math.PI) * 60 : 0;
      if (!b.landed && b.stateT >= hop) {
        b.landed = true;
        level.fx.shake = Math.max(level.fx.shake, B.SHAKE);
        for (const way of [-1, 1]) b.waves.push({ x: b.x + way * b.r, dir: way, gone: 0 });
      }
      if (b.stateT >= B.ANGRY) return 'walk';
    },
  },
  beaten: {
    enter(b) { b.vx = 0; b.lift = 0; },
    update() {},
  },
};

/**
 * A boss's numbers: CONFIG.BOSS, with a named set laid over it when the
 * level asks for one (`tune: 'KING'`, level forty). Every by-phase list in
 * the set must have one entry per phase, which the levels suite checks.
 */
export function bossTune(e, cfg) {
  const B = cfg.BOSS;
  return e.tune ? { ...B, ...B[e.tune] } : B;
}

const FIGHTING = new Set(['roar', 'walk', 'windup', 'charge', 'dazed', 'hurt', 'angry']);

/**
 * The boss: a big horned beast with a crown of lamps.
 *
 * It sleeps until the ball comes into its arena, then roars (the fight gate
 * shuts behind the ball) and paces its floor. On that floor, in sight, the
 * ball is charged: a wind-up, then a straight run that ends in whatever stone
 * it meets, where it sits dazed. Dazed is the only time a stomp can land, and
 * a stomp only counts while EVERY lamp on its crown is lit; with any lamp
 * dark, the ball bounces off with a clank. The lamps are wired exactly like a
 * door's (`needs`, '!id' a ring that wants its toggle off), and each of its
 * three phases wears its own set, so the toggles must be set again between
 * stomps. From the second phase on, every crash drops stones from the roof,
 * shown first as shadows, and every angry landing sends a shockwave along the
 * floor both ways.
 *
 * A respawn sends it home asleep, but it keeps the stomps it has taken.
 * Beaten, it pops (and counts as a pop), and the gate wired to 'won' opens.
 *
 * Moves through the real physics like the charger. Never holds or throws
 * anything (CLAUDE.md): the stones come from the roof its crash shakes.
 *
 * @param e  level data: { x, y, from, to, arena: [lo, hi], wake, dir?, phases: [{ needs }] }
 */
export function makeBoss(e, cfg) {
  const B = bossTune(e, cfg);
  const b = {
    kind: 'boss',
    B,
    popShade: { fill: `${B.LOOK}_POP`, edge: `${B.LOOK}_POP_EDGE` },
    alive: true,
    defeated: false,
    r: B.R,
    x: e.x,
    y: e.y,
    vx: 0,
    vy: 0,
    dir: e.dir ?? -1,
    from: e.from,
    to: e.to,
    arena: e.arena,
    wake: e.wake,
    floor: e.y + B.R,
    phases: e.phases,
    hp: e.phases.length,
    home: { x: e.x, y: e.y, dir: e.dir ?? -1 },
    grounded: false,
    knock: 1,
    lift: 0,
    landed: false,
    clankT: 0,
    hurtT: 0,
    stones: [],
    waves: [],
    lastBounce: B.STOMP_BOUNCE,
    state: 'sleep',
    stateT: 0,
    presses: false,
    heavy: false,
    blocks: true,

    get phase() { return Math.min(b.phases.length - 1, b.phases.length - b.hp); },
    get needs() { return b.phases[b.phase].needs; },
    get fighting() { return FIGHTING.has(b.state); },
    get stompable() { return b.state === 'dazed'; },
    get harmless() { return b.state === 'dazed' || b.state === 'hurt' || b.state === 'beaten'; },
    get stompBounce() { return b.lastBounce; },

    /** Every lamp on its crown lit: the only time a stomp counts. */
    open(level) { return powered(b.needs, level.senders || []); },

    /** A ball landing on it while it is dazed. */
    onStomp(level) {
      if (!b.open(level)) {
        b.lastBounce = B.CLANK_BOUNCE;
        b.clankT = 0.35;
        return;
      }
      b.lastBounce = B.STOMP_BOUNCE;
      b.hp--;
      b.hurtT = 0.6;
      level.fx.flash = Math.max(level.fx.flash, 0.35);
      level.fx.shake = Math.max(level.fx.shake, B.SHAKE);
      const ball = level.ball;
      b.knock = ball && ball.x > b.x ? -1 : 1;
      if (b.hp <= 0) {
        b.defeated = true;
        enterState(b, BOSS, 'beaten');
        b.stones = [];
        b.waves = [];
        level.fx.flash = 0.8;
        level.pop(b);
        return;
      }
      enterState(b, BOSS, 'hurt');
    },

    /** A respawn: home and asleep, with the stomps it has taken kept. */
    reset() {
      if (b.defeated) return;
      b.x = b.home.x; b.y = b.home.y; b.dir = b.home.dir;
      b.vx = 0; b.vy = 0; b.lift = 0;
      b.stones = []; b.waves = [];
      b.clankT = 0; b.hurtT = 0;
      enterState(b, BOSS, 'sleep');
    },

    update(dt, t, level, cfg) {
      b.clankT = Math.max(0, b.clankT - dt);
      b.hurtT = Math.max(0, b.hurtT - dt);
      if (b.alive) runStates(b, BOSS, dt, level, cfg);
      // The arena darkens as the fight goes on, and lifts once it is over.
      const want = b.fighting ? B.DARK[b.phase] : 0;
      level.fx.dark += (want - level.fx.dark) * Math.min(1, 2 * dt);
      // Stones: a shadow for STONE_WARN, then a fall, then gone where they land.
      for (const s of b.stones) {
        s.t += dt;
        if (s.t < B.STONE_WARN) continue;
        s.vy += cfg.GRAVITY * dt;
        s.y += s.vy * dt;
        if (s.y + s.r >= s.land) { s.done = true; level.particles.push(...crumbs(s.x, s.land - s.r, cfg)); }
      }
      b.stones = b.stones.filter((s) => !s.done);
      // Waves run along the floor until their range is spent or stone stops them.
      for (const w of b.waves) {
        w.x += w.dir * B.WAVE_SPEED * dt;
        w.gone += B.WAVE_SPEED * dt;
        if (w.gone > B.WAVE_RANGE || w.x < b.arena[0] || w.x > b.arena[1]) w.done = true;
        for (const wall of level.walls || []) {
          if (w.x > wall.x && w.x < wall.x + wall.w && wall.y < b.floor && wall.y + wall.h >= b.floor - 1) w.done = true;
        }
      }
      b.waves = b.waves.filter((w) => !w.done);
    },

    /** A falling stone or a wave this body touches, if any: hurts like an enemy. */
    hurtsAt(body) {
      for (const s of b.stones) {
        if (s.t < B.STONE_WARN) continue;
        if (circleHitsBox(body.x, body.y, body.r, { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 })) return s;
      }
      for (const w of b.waves) {
        if (circleHitsBox(body.x, body.y, body.r, { x: w.x - B.WAVE_W / 2, y: b.floor - B.WAVE_H, w: B.WAVE_W, h: B.WAVE_H })) return w;
      }
      return null;
    },

    box() {
      return { x: b.x - b.r, y: b.y - b.r, w: b.r * 2, h: b.r * 2 };
    },

    /** It throws nothing. */
    activeProjectile() {
      return null;
    },
  };
  return b;
}

/** A stone breaking where it lands: grey bits at fixed angles. */
function crumbs(x, y, cfg) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + (i / 4) * Math.PI;
    out.push({ x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, angle: a, life: 0.4, shade: { fill: 'STONE', edge: 'STONE_EDGE' } });
  }
  return out;
}

/**
 * Which alive enemy this body is touching, or null.
 *
 * One question for a whole level's enemies, the same shape `spikeHit` in
 * hazards.js already gives for spikes — `levels.js`'s `hazardKnockDir` builds on
 * this. (`stompEnemy` asks for every enemy touched, not the first, so it
 * tests each box itself.)
 */
export function enemyHit(body, enemies) {
  for (const e of enemies) {
    if (!e.alive) continue;
    if (circleHitsBox(body.x, body.y, body.r, e.box())) return e;
  }
  return null;
}

/** Which alive enemy's active projectile this body is touching, or null. */
export function projectileHit(body, enemies, t) {
  for (const e of enemies) {
    if (!e.alive) continue;
    const proj = e.activeProjectile(t);
    if (!proj) continue;
    const box = { x: proj.x - proj.r, y: proj.y - proj.r, w: proj.r * 2, h: proj.r * 2 };
    if (circleHitsBox(body.x, body.y, body.r, box)) return proj;
  }
  return null;
}

/**
 * Draw every alive enemy, and any popper's active projectile.
 *
 * Called inside the world transform, so everything here is in world units —
 * the same calling convention `drawSpikes` in hazards.js already uses.
 * Projectiles are drawn in their own pass, after every enemy body, so one
 * always sits on top of the popper that threw it rather than under it.
 */
export function drawEnemies(ctx, enemies, time, cfg, level) {
  for (const e of enemies) {
    if (e.kind === 'boss') drawBossHazards(ctx, e, time, cfg);
    if (!e.alive) continue;
    if (e.kind === 'boss') drawBoss(ctx, e, time, cfg, level);
    else if (e.kind === 'popper') drawPopper(ctx, e, cfg);
    else if (e.kind === 'charger') drawCharger(ctx, e, time, cfg);
    else if (e.kind === 'shell') drawShell(ctx, e, time, cfg);
    else if (e.kind === 'flier') drawFlier(ctx, e, time, cfg);
    else drawSpikyBody(ctx, e, cfg);
  }
  for (const e of enemies) {
    if (!e.alive || e.kind !== 'popper' || e.state !== 'aim' || !e.target) continue;
    drawAimArc(ctx, e, cfg);
  }
  for (const e of enemies) {
    if (!e.alive || e.kind !== 'popper') continue;
    const p = e.activeProjectile(time);
    if (p) drawProjectile(ctx, p, cfg);
  }
}

/**
 * A flier: a round amber bug with dark stripes and two beating wings, and the
 * same angry face every enemy wears. No sting and nothing held (CLAUDE.md).
 */
function drawFlier(ctx, e, time, cfg) {
  const C = cfg.COLOURS;
  const F = cfg.ENEMY.FLIER;
  const beat = Math.sin(time * F.FLAP * Math.PI * 2);
  ctx.fillStyle = C.FLIER_WING;
  ctx.strokeStyle = C.FLIER_EDGE;
  ctx.lineWidth = 1.5;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(e.x + side * e.r * 0.35, e.y - e.r * 0.75);
    ctx.rotate(side * (0.5 + 0.35 * beat));
    ctx.beginPath();
    ctx.ellipse(side * e.r * 0.45, -e.r * 0.25, e.r * 0.62, e.r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
  ctx.fillStyle = C.FLIER_BODY;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = C.FLIER_STRIPE;
  for (const k of [0.45, 0.8]) ctx.fillRect(e.x - e.r, e.y + e.r * k - e.r * 0.12, e.r * 2, e.r * 0.2);
  ctx.restore();
  ctx.strokeStyle = C.FLIER_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
  ctx.stroke();
  drawAngryFace(ctx, e.x, e.y - e.r * 0.15, e.r * 0.55, cfg);
  if (e.returnT > 0) {
    ctx.globalAlpha = e.returnT / F.PUFF_TIME;
    ctx.strokeStyle = C.FLIER_POP;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * (1.6 - 0.6 * e.returnT / F.PUFF_TIME), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** A walker or a roller: a ring of spikes around a angry face. */
function drawSpikyBody(ctx, e, cfg) {
  const C = cfg.COLOURS;
  const n = 8; // spikes around the rim
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 0.5) / n) * Math.PI * 2;
    ctx.lineTo(e.x + Math.cos(a0) * e.r, e.y + Math.sin(a0) * e.r);
    ctx.lineTo(e.x + Math.cos(a1) * e.r * 1.5, e.y + Math.sin(a1) * e.r * 1.5);
  }
  ctx.closePath();
  ctx.fillStyle = C.ENEMY;
  ctx.fill();
  ctx.strokeStyle = C.ENEMY_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawAngryFace(ctx, e.x, e.y, e.r * 0.5, cfg);
}

/** A popper: a squat body with two short horns, facing whichever way it throws. */
function drawPopper(ctx, e, cfg) {
  const C = cfg.COLOURS;
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
  ctx.fillStyle = C.ENEMY;
  ctx.fill();
  ctx.strokeStyle = C.ENEMY_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Two short horns on top — the shape difference from drawSpikyBody's full
  // ring of spikes is what tells a popper apart from a walker at a glance.
  ctx.beginPath();
  ctx.moveTo(e.x - e.r * 0.5, e.y - e.r * 0.8);
  ctx.lineTo(e.x - e.r * 0.3, e.y - e.r * 1.4);
  ctx.lineTo(e.x - e.r * 0.1, e.y - e.r * 0.8);
  ctx.moveTo(e.x + e.r * 0.5, e.y - e.r * 0.8);
  ctx.lineTo(e.x + e.r * 0.3, e.y - e.r * 1.4);
  ctx.lineTo(e.x + e.r * 0.1, e.y - e.r * 0.8);
  ctx.closePath();
  ctx.fillStyle = C.ENEMY_EDGE;
  ctx.fill();

  drawAngryFace(ctx, e.x, e.y, e.r * 0.5, cfg);
}

/**
 * A charger: a low, wide body with two horns pointing the way it faces, a
 * heavy brow and the shared angry face — a different silhouette from the
 * walker's ring of spikes, so the two never read as the same thing.
 *
 * The pose is the warning, and there is no text: a crouch, a pawing foot and
 * dust for the wind-up; a lean and streaks for the charge; a wobble and
 * stars for dazed, the stars going one by one as the daze runs out. Nothing
 * held, nothing thrown.
 */
function drawCharger(ctx, e, time, cfg) {
  const C = cfg.COLOURS, K = cfg.ENEMY.CHARGER;
  const r = e.r, d = e.dir;
  const feet = e.y + r;
  let squash = 1, lean = 0, paw = 0;
  // The wind-up's 0.82 squash is also what tests/browser/chargers.mjs sees
  // the crouch by: it takes the body-colour count to about 0.8 of a standing
  // charger's, under that suite's 0.9 threshold. Squash less than about 0.88
  // and the suite has to be told.
  if (e.state === 'windup') { squash = 0.82; paw = Math.sin(e.stateT * 28) * r * 0.25; }
  if (e.state === 'charge') lean = 0.22;
  if (e.state === 'dazed') lean = Math.sin(time * 9) * 0.12;

  // Behind the body: dust while winding up, streaks while charging.
  if (e.state === 'windup') {
    ctx.fillStyle = C.CHARGER_DUST;
    for (let i = 0; i < 3; i++) {
      const grow = (e.stateT * 3 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(e.x - d * (r * 1.1 + grow * r), feet - r * 0.2 - grow * r * 0.5, r * (0.18 + 0.2 * grow), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (e.state === 'charge') {
    ctx.strokeStyle = C.CHARGER_DUST;
    ctx.lineWidth = 4;
    for (const k of [0.3, 0.8, 1.3]) {
      ctx.beginPath();
      ctx.moveTo(e.x - d * r * 1.4, feet - r * k);
      ctx.lineTo(e.x - d * r * 2.4, feet - r * k);
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(e.x, feet);
  // Any lean turns about the foot on the side that goes down — the front
  // foot for a charge's nose-down lean, either foot as the daze wobbles —
  // never about the middle: turned about the middle, the charge's lean
  // pushed the front leg through the ground. A positive turn lowers the +x
  // side, so the sign of the turn picks the foot.
  const pivot = Math.sign(lean * d) * r * 0.75;
  ctx.translate(pivot, 0);
  ctx.rotate(lean * d);
  ctx.translate(-pivot, 0);
  ctx.scale(d, squash);           // draw facing right; the scale mirrors it

  // Stubby legs, the front one pawing during the wind-up.
  ctx.fillStyle = C.CHARGER_EDGE;
  ctx.fillRect(-r * 0.8, -r * 0.35, r * 0.4, r * 0.35);
  ctx.fillRect(r * 0.35 + paw, -r * 0.35, r * 0.4, r * 0.35);

  // A low dome of a body, wider than it is tall.
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.35, r * 1.2, r * 1.2, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = C.CHARGER_BODY;
  ctx.fill();
  ctx.strokeStyle = C.CHARGER_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Two horns out of the front of the head, pointing forward. The brow's
  // fillRect below shares this fill style.
  ctx.fillStyle = C.CHARGER_EDGE;
  for (const up of [0.95, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(r * 0.55, -r * up - r * 0.12);
    ctx.lineTo(r * 1.55, -r * up - r * 0.35);
    ctx.lineTo(r * 0.75, -r * up + r * 0.14);
    ctx.closePath();
    ctx.fill();
  }

  // A heavy brow over the face.
  ctx.fillRect(r * 0.05, -r * 1.12, r * 0.95, r * 0.16);
  ctx.restore();

  // The shared face, drawn unmirrored so it never reads backwards, pushed
  // towards the front.
  drawAngryFace(ctx, e.x + d * r * 0.5, feet - r * 0.8 * squash, r * 0.42, cfg);

  // Dazed: stars round its head, one fewer each third of the daze.
  if (e.state === 'dazed') {
    const left = Math.ceil(3 * (1 - e.stateT / K.DAZED));
    ctx.fillStyle = C.CHARGER_STAR;
    for (let i = 0; i < left; i++) {
      const a = time * 3 + (i / 3) * Math.PI * 2;
      drawStar(ctx, e.x + Math.cos(a) * r * 0.9, feet - r * 1.9 + Math.sin(a) * r * 0.25, r * 0.28);
    }
  }

  // Coming back: a puff that swells and fades.
  if (e.returnT > 0) {
    const f = 1 - e.returnT / K.PUFF_TIME;
    ctx.globalAlpha = 1 - f;
    ctx.fillStyle = C.CHARGER_DUST;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(e.x + Math.cos(a) * r * (0.6 + f), e.y + Math.sin(a) * r * (0.6 + f), r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

/**
 * A shell: a shiny armoured dome with a jagged rim and narrowed eyes peering
 * from a pale head under its front edge. Flipped, the dome is upside down,
 * its pale belly up, four stubby legs wave in the air, and stars circle it,
 * one fewer each quarter of the flip. Nothing held, nothing thrown.
 */
function drawShell(ctx, e, time, cfg) {
  const C = cfg.COLOURS, S = cfg.ENEMY.SHELL;
  const r = e.r, d = e.dir;
  const feet = e.y + r;
  const flipped = e.state === 'flipped';

  ctx.save();
  if (flipped) {
    // Upside down: the dome's crown rests on the ground, rocking a little,
    // and its pale belly faces the sky with four legs waving off it.
    ctx.translate(e.x, feet - r * 1.05);
    ctx.rotate(Math.sin(time * 6) * 0.12);
    ctx.strokeStyle = C.SHELL_EDGE;
    ctx.lineWidth = r * 0.22;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const lx = -r * 0.75 + i * r * 0.5;
      const wave = Math.sin(time * 12 + i * 1.7) * r * 0.25;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx + wave, -r * 0.6);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.scale(1, -1);
  } else {
    ctx.translate(e.x, feet - r * 0.3);
    ctx.scale(d, 1);
    // A head poking out under the front rim, pale so the face on it reads.
    ctx.beginPath();
    ctx.ellipse(r * 1.0, -r * 0.15, r * 0.55, r * 0.48, 0, 0, Math.PI * 2);
    ctx.fillStyle = C.SHELL_SHINE;
    ctx.fill();
    ctx.strokeStyle = C.SHELL_EDGE;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // The dome.
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.15, r * 1.05, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = C.SHELL_BODY;
  ctx.fill();
  ctx.strokeStyle = C.SHELL_EDGE;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Armour plates: two curved seams across the dome.
  ctx.lineWidth = 2;
  for (const k of [-0.4, 0.4]) {
    ctx.beginPath();
    ctx.moveTo(r * k * 1.6, 0);
    ctx.quadraticCurveTo(r * k * 0.9, -r * 0.7, 0, -r * 1.05);
    ctx.stroke();
  }

  if (flipped) {
    // The belly: a pale flat plate across the open side.
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.05, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = C.SHELL_SHINE;
    ctx.fill();
    ctx.strokeStyle = C.SHELL_EDGE;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    // A jagged rim: six teeth pointing down along its edge.
    ctx.fillStyle = C.SHELL_EDGE;
    for (let i = 0; i < 6; i++) {
      const x0 = -r * 1.15 + i * (r * 2.3 / 6);
      ctx.beginPath();
      ctx.moveTo(x0, -1);
      ctx.lineTo(x0 + r * 2.3 / 12, r * 0.3);
      ctx.lineTo(x0 + r * 2.3 / 6, -1);
      ctx.closePath();
      ctx.fill();
    }
  }

  // The shine: a curved highlight high on the dome, toward the back.
  ctx.strokeStyle = C.SHELL_SHINE;
  ctx.lineWidth = r * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.8, r * 0.72, 0, Math.PI * 1.18, Math.PI * 1.45);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.restore();

  // Upright: the shared face on the head under the front rim, unmirrored.
  if (!flipped) drawAngryFace(ctx, e.x + d * r * 1.05, feet - r * 0.45, r * 0.5, cfg);

  // Flipped: stars circling it, one fewer each quarter of the flip.
  if (flipped) {
    const left = Math.ceil(4 * (1 - e.stateT / S.FLIPPED));
    ctx.fillStyle = C.CHARGER_STAR;
    for (let i = 0; i < left; i++) {
      const a = time * 3 + (i / 4) * Math.PI * 2;
      drawStar(ctx, e.x + Math.cos(a) * r * 1.1, feet - r * 2.1 + Math.sin(a) * r * 0.25, r * 0.26);
    }
  }

  // Coming back: a puff that swells and fades.
  if (e.returnT > 0) {
    const f = 1 - e.returnT / S.PUFF_TIME;
    ctx.globalAlpha = 1 - f;
    ctx.fillStyle = C.SHELL_POP;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(e.x + Math.cos(a) * r * (0.6 + f), e.y + Math.sin(a) * r * (0.6 + f), r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

/** A five-pointed cartoon star. */
/**
 * The boss: a broad violet beast on four stubby feet, two pale curved horns,
 * narrowed yellow eyes and bared teeth (CLAUDE.md's narrow exception for this
 * game's older audience: shape and expression only, nothing held). Its crown
 * is a stone band of lamps wired like a door's. While any lamp is dark a pale
 * shield arches over its back; once every lamp is lit the shield is gone and
 * a soft green spot glows there instead, which is where to land. Dazed, its
 * eyes go to stars and stars circle its horns. Its health is three pips over
 * the crown.
 */
function drawBoss(ctx, e, time, cfg, level) {
  const C = cfg.COLOURS, B = e.B, L = B.LOOK;
  const r = e.r, d = e.dir;
  const feet = e.y + r - (e.lift || 0);
  const lit = level ? e.open(level) : false;
  let squash = 1, lean = 0;
  if (e.state === 'windup') squash = 0.84 + Math.sin(e.stateT * 30) * 0.03;
  if (e.state === 'charge') lean = 0.18;
  if (e.state === 'dazed') lean = Math.sin(time * 7) * 0.08;
  if (e.state === 'hurt') lean = -0.25 * e.knock * d;
  if (e.state === 'sleep') squash = 0.9 + Math.sin(time * 2) * 0.02;

  // Its glow, stronger as the fight goes on.
  if (e.phase > 0 || e.state === 'charge') {
    const g = ctx.createRadialGradient(e.x, feet - r, r * 0.6, e.x, feet - r, r * 2.1);
    const a = 0.18 + (0.24 / (e.phases.length - 1)) * e.phase + 0.06 * Math.sin(time * 6);
    g.addColorStop(0, `rgba(${C[L + '_GLOW']}, ${a})`);
    g.addColorStop(1, `rgba(${C[L + '_GLOW']}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(e.x, feet - r, r * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dust behind it: puffs while it stamps, streaks while it charges.
  ctx.fillStyle = C.CHARGER_DUST;
  ctx.strokeStyle = C.CHARGER_DUST;
  if (e.state === 'windup' || e.state === 'roar') {
    for (let i = 0; i < 4; i++) {
      const grow = (e.stateT * 2.5 + i / 4) % 1;
      ctx.beginPath();
      ctx.arc(e.x - d * (r * 1.1 + grow * r * 1.2), feet - r * 0.2 - grow * r * 0.6, r * (0.15 + 0.22 * grow), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (e.state === 'charge') {
    ctx.lineWidth = 5;
    for (const k of [0.3, 0.8, 1.3, 1.7]) {
      ctx.beginPath();
      ctx.moveTo(e.x - d * r * 1.3, feet - r * k);
      ctx.lineTo(e.x - d * r * 2.6, feet - r * k);
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(e.x, feet);
  ctx.rotate(lean * d);
  ctx.scale(d, squash);
  const hit = e.hurtT > 0 && Math.floor(time * 20) % 2 === 0;

  // Feet.
  ctx.fillStyle = C[L + '_EDGE'];
  for (const fx of [-0.7, -0.25, 0.25, 0.7]) {
    const step = e.state === 'walk' || e.state === 'charge' ? Math.sin(time * (e.state === 'charge' ? 22 : 9) + fx * 4) * 4 : 0;
    ctx.beginPath();
    ctx.ellipse(fx * r, -6 + Math.min(0, step), r * 0.2, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Back spikes: a row of stone plates along its hump.
  ctx.fillStyle = C[L + '_EDGE'];
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.62 + i * 0.12);
    const bx = Math.cos(a) * r * 1.15, by = -r + Math.sin(a) * -r * 0.95;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + 6);
    ctx.lineTo(bx - 2, by - 20);
    ctx.lineTo(bx + 9, by + 6);
    ctx.closePath();
    ctx.fill();
  }

  // Body: a big hump, and a paler belly.
  ctx.fillStyle = hit ? '#FFFFFF' : C[L];
  ctx.strokeStyle = C[L + '_EDGE'];
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, -r, r * 1.2, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C[L + '_BELLY'];
  ctx.beginPath();
  ctx.ellipse(r * 0.25, -r * 0.55, r * 0.75, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // The soft spot on its back, only while every lamp is lit.
  if (lit) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 8);
    ctx.fillStyle = C[L + '_SOFT'];
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.ellipse(-r * 0.15, -r * 1.85, r * 0.45, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Horns: two pale curves sweeping up and back from its brow.
  ctx.fillStyle = C[L + '_HORN'];
  ctx.strokeStyle = C[L + '_EDGE'];
  ctx.lineWidth = 2;
  for (const hx of [0.55, 0.95]) {
    ctx.beginPath();
    ctx.moveTo(r * hx - 8, -r * 1.55);
    ctx.quadraticCurveTo(r * (hx - 0.1), -r * 2.35, r * (hx - 0.55), -r * 2.45);
    ctx.quadraticCurveTo(r * (hx + 0.05), -r * 2.05, r * hx + 8, -r * 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Face, at the front.
  const fx = r * 0.75, fy = -r * 1.15;
  if (e.state === 'dazed' || e.state === 'hurt' || e.state === 'beaten') {
    ctx.fillStyle = C[L + '_EYE'];
    for (const ex of [-0.22, 0.22]) drawStar(ctx, fx + ex * r, fy, 8);
  } else if (e.state === 'sleep') {
    ctx.strokeStyle = C[L + '_EDGE'];
    ctx.lineWidth = 3;
    for (const ex of [-0.22, 0.22]) {
      ctx.beginPath();
      ctx.moveTo(fx + ex * r - 7, fy);
      ctx.lineTo(fx + ex * r + 7, fy);
      ctx.stroke();
    }
  } else {
    // Narrowed eyes that glow brighter while it stamps.
    const glow = e.state === 'windup' || e.state === 'charge' ? 1 : 0.85;
    ctx.fillStyle = C[L + '_EYE'];
    ctx.globalAlpha = glow;
    for (const ex of [-0.22, 0.22]) {
      ctx.beginPath();
      ctx.moveTo(fx + ex * r - 9, fy - 6);
      ctx.lineTo(fx + ex * r + 9, fy - 1);
      ctx.lineTo(fx + ex * r + 7, fy + 5);
      ctx.lineTo(fx + ex * r - 8, fy + 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Teeth.
  ctx.fillStyle = C[L + '_HORN'];
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const x = fx - r * 0.35 + (i / 6) * r * 0.7;
    const y = fy + r * 0.35 + (i % 2 === 0 ? 0 : 9);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.lineTo(fx + r * 0.35, fy + r * 0.28);
  ctx.lineTo(fx - r * 0.35, fy + r * 0.28);
  ctx.closePath();
  ctx.fill();

  // The shield, while any lamp is dark: a pale arch over its back.
  if (!lit && e.state !== 'beaten') {
    const shine = e.clankT > 0 ? 0.9 : 0.5 + 0.15 * Math.sin(time * 4);
    ctx.globalAlpha = shine;
    ctx.fillStyle = C[L + '_SHIELD'];
    ctx.strokeStyle = 'rgba(220, 240, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -r * 1.05, r * 1.45, r * 1.3, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // The crown above it, unflipped so its lamps read left to right the same
  // way the lamps on a door's pole read bottom to top.
  const needs = e.needs;
  const P = cfg.CIRCUIT;
  const top = feet - r * 2 * squash - 30;
  const n = needs.length;
  const gap = P.LAMP_R * 2.8;
  const w = n * gap + 10;
  // A king's crown is gold, with points along its top.
  const crown = C[L + '_CROWN'];
  if (crown) {
    ctx.fillStyle = crown;
    ctx.strokeStyle = C[L + '_EDGE'];
    ctx.lineWidth = 2;
    const pts = n + 1;
    for (let i = 0; i < pts; i++) {
      const px = e.x - w / 2 + (i / (pts - 1)) * w;
      ctx.beginPath();
      ctx.moveTo(px - 9, top - P.LAMP_R - 5);
      ctx.lineTo(px, top - P.LAMP_R - 22);
      ctx.lineTo(px + 9, top - P.LAMP_R - 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.fillStyle = crown || cfg.COLOURS.WALL;
  ctx.strokeStyle = crown ? C[L + '_EDGE'] : cfg.COLOURS.WALL_EDGE;
  ctx.lineWidth = 2;
  ctx.fillRect(e.x - w / 2, top - P.LAMP_R - 6, w, P.LAMP_R * 2 + 12);
  ctx.strokeRect(e.x - w / 2, top - P.LAMP_R - 6, w, P.LAMP_R * 2 + 12);
  needs.forEach((need, i) => {
    const sid = parseNeed(need).id;
    const s = level && level.senders.find((x) => x.id === sid);
    lamp(ctx, e.x - (n - 1) * gap / 2 + i * gap, top, P.LAMP_R, s ? s.colour : C.LAMP_OFF, level ? lampLit(need, level.senders) : false, parseNeed(need).invert, cfg);
  });
  // Its health: a pip for each stomp still to take.
  const total = e.phases.length;
  for (let i = 0; i < total; i++) {
    ctx.fillStyle = i < e.hp ? C[L + '_SOFT'] : 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(e.x - (total - 1) * 9 + i * 18, top - P.LAMP_R - (crown ? 32 : 18), 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stars round a dazed head.
  if (e.state === 'dazed') {
    ctx.fillStyle = C[L + '_EYE'];
    for (let i = 0; i < 3; i++) {
      const a = time * 4 + i * (Math.PI * 2 / 3);
      drawStar(ctx, e.x + Math.cos(a) * r * 0.9, feet - r * 2.3 + Math.sin(a) * 8, 6);
    }
  }
}

/** The boss's stones (a shadow first, then the stone) and its shockwaves. */
function drawBossHazards(ctx, e, time, cfg) {
  const C = cfg.COLOURS, B = e.B;
  for (const s of e.stones) {
    const warn = Math.min(1, s.t / B.STONE_WARN);
    ctx.fillStyle = C.SHADOW;
    ctx.beginPath();
    ctx.ellipse(s.x, s.land - 2, s.r * (0.6 + 0.8 * warn), 5 + 2 * warn, 0, 0, Math.PI * 2);
    ctx.fill();
    if (s.t < B.STONE_WARN) continue;
    ctx.fillStyle = C.STONE;
    ctx.strokeStyle = C.STONE_EDGE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rr = s.r * (0.85 + 0.15 * ((i * 37) % 3) / 2);
      ctx.lineTo(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  for (const w of e.waves) {
    ctx.fillStyle = C.WAVE;
    ctx.strokeStyle = C.WAVE_EDGE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w.x - B.WAVE_W / 2, e.floor);
    ctx.quadraticCurveTo(w.x - w.dir * 4, e.floor - B.WAVE_H * 2, w.x + B.WAVE_W / 2, e.floor);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawStar(ctx, cx, cy, s) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr = i % 2 === 0 ? s : s * 0.45;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Narrowed eyes and a strip of bared teeth — the "sharper, still unarmed"
 * look every enemy shares. Shape and expression only, never a held object,
 * per CLAUDE.md's narrow exception for this game's older audience.
 */
function drawAngryFace(ctx, cx, cy, s, cfg) {
  const C = cfg.COLOURS;
  ctx.fillStyle = C.ENEMY_EYE;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * s * 0.2, cy - s * 0.5);
    ctx.lineTo(cx + side * s * 0.9, cy - s * 0.2);
    ctx.lineTo(cx + side * s * 0.9, cy - s * 0.35);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  const teeth = 4;
  for (let i = 0; i <= teeth; i++) {
    const x = cx - s * 0.6 + (i / teeth) * s * 1.2;
    const y = cy + s * 0.3 + (i % 2 === 0 ? 0 : s * 0.3);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.lineTo(cx + s * 0.6, cy + s * 0.15);
  ctx.lineTo(cx - s * 0.6, cy + s * 0.15);
  ctx.closePath();
  ctx.fill();
}

/**
 * The warning: dots along exactly the curve the lob will fly, from the popper
 * to the spot it locked. Drawn for the whole AIM, so nothing an aimed popper
 * throws is ever a surprise.
 */
function drawAimArc(ctx, p, cfg) {
  const F = p.flight;
  const L = lobVelocity(p, cfg);
  ctx.save();
  const P = cfg.ENEMY.POPPER, N = P.ARC_DOTS;
  ctx.fillStyle = cfg.COLOURS.POPPER_ARC;
  ctx.strokeStyle = cfg.COLOURS.POPPER_ARC_EDGE;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = P.ARC_ALPHA;
  for (let i = 1; i <= N; i++) {
    const s = (i / N) * F;
    ctx.beginPath();
    ctx.arc(L.x0 + L.vx * s, L.y0 + L.vy * s + 0.5 * cfg.GRAVITY * s * s, P.ARC_DOT_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** A popper's lobbed ball — steel, the same as a spike, not a shaped weapon. */
function drawProjectile(ctx, p, cfg) {
  const C = cfg.COLOURS;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fillStyle = C.SPIKE;
  ctx.fill();
  ctx.strokeStyle = C.SPIKE_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
}
