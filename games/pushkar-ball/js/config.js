/**
 * config.js — Every tunable number and colour in Pushkar Ball lives here.
 *
 * If the roll feels too slow, the jump too floaty, the stop too sudden or a
 * colour wrong, this is the ONLY file you need to open. Nothing here imports
 * anything, so any value can be changed and the page reloaded.
 *
 * The physics numbers below are a STARTING POINT, not a result. They were
 * chosen so the arithmetic comes out sane — the jump clears 131px, a 200px gap
 * is comfortable at speed — and they are expected to change once someone has
 * played it with a thumb rather than reasoned about it.
 */
export const CONFIG = {
  // ---------------------------------------------------------------------
  // Time
  // ---------------------------------------------------------------------
  // The simulation runs at a fixed rate and the drawing at whatever the screen
  // offers. Fixed-step is what makes the physics identical on a 60Hz phone and
  // a 144Hz monitor, and what makes it reproducible in node — which is how it
  // gets tested at all.
  STEP: 1 / 120,
  // A backgrounded tab hands back one enormous delta on return. Without this
  // clamp the world fast-forwards, usually straight through a floor.
  MAX_FRAME: 0.25,

  // ---------------------------------------------------------------------
  // What the player can see
  // ---------------------------------------------------------------------
  // World units visible vertically, on every screen. A small phone therefore
  // sees a little less HORIZONTALLY than a wide desktop, rather than seeing
  // less of the level — a platformer where the small screen shows less is
  // secretly harder on the small screen, which is not a difficulty anyone chose.
  VIEW_H: 540,

  // ---------------------------------------------------------------------
  // The ball
  // ---------------------------------------------------------------------
  BALL: { R: 20 },

  GRAVITY: 2200,        // px/s²
  ACCEL: 1600,          // px/s², rolling on the ground
  AIR_ACCEL: 0.45,      // multiplier on ACCEL while airborne — you can steer in
                        // the air, but far less than on the ground
  MAX_SPEED: 420,       // px/s horizontal
  GROUND_FRICTION: 6.0, // per second; how fast an unpushed ball rolls to a stop
  RESTITUTION: 0.18,    // how much of an impact comes back. A ball bounces a
                        // little; a ball that bounces a lot is a nuisance.
  REST_EPS: 40,         // px/s below which an impact is absorbed rather than
                        // returned, so a resting ball actually rests
  JUMP_V: 760,          // px/s upward impulse — clears 131px
  COYOTE: 0.10,         // s after leaving the ground that a jump still works
  BUFFER: 0.12,         // s before landing that a jump press is remembered
  GROUND_NY: -0.6,      // a contact normal at least this far up counts as ground

  // ---------------------------------------------------------------------
  // The camera
  // ---------------------------------------------------------------------
  CAMERA: {
    LERP: 8,            // horizontal follow, per second
    LERP_Y: 2.5,        // vertical follow, much slower on purpose: a camera
                        // that tracks every jump exactly is nauseating
    DEADZONE_Y: 90,     // world units of vertical slack before it follows at all
    // Where a resting ball's FEET should sit on the screen, as a fraction of
    // its height — so 0.60 puts the ground about three fifths of the way
    // down and leaves two fifths of the screen as land.
    //
    // This replaced a fixed BIAS_Y of 110 world units, which had an accident
    // in it. A settled camera rests `BIAS_Y - DEADZONE_Y` below the ball;
    // that came to 20, the ball's radius is also 20, and the two cancelled
    // exactly — so the ground landed on the precise middle of every screen,
    // whatever its size. On a phone a 50/50 split passes unnoticed. On a
    // 1200px-tall window it reads as a hard half-and-half horizon with a
    // featureless field of green under it.
    //
    // A fraction cannot be honoured everywhere, and that is the point of
    // GROUND_CLEAR below. On a 280px-tall screen the thumb buttons occupy the
    // bottom 124px — 44% of everything — so a ball three fifths of the way
    // down would sit under a thumb, which is exactly what raising it fixed in
    // the first place. So this is a target, not a promise: it is honoured
    // wherever there is room and given up where there is not.
    GROUND_AT: 0.60,

    // The daylight, in CSS pixels, that must remain between the ball and the
    // top of the nearest on-screen button. This is the hard constraint that
    // outranks GROUND_AT, and tests/offline/camera.mjs is what holds it.
    GROUND_CLEAR: 26,
    // The hard floor under the slow vertical follow: the ball's CENTRE is
    // never drawn closer than this to the top of the view, in world units.
    //
    // LERP_Y is 2.5 on purpose, so a fast climb outruns the camera — in the
    // air, or once past the deadzone; on the ground inside it, camera.js now
    // eases to rest, at the same LERP_Y, so it still trails a fast one. Driving
    // level eleven's 200-unit slope onto room B's roof with this clamp
    // disabled leaves the ball's centre about 15 CSS px from the top edge at
    // 740x280, with no ground under it; the clamp lifts that to 39. (The
    // screenshot that started this showed the ball level with the hearts row.
    // 15 is what driving the same slope in the simulation gives, and a slower
    // approach gives more, so the screenshot is the anecdote and this is the
    // claim.)
    //
    // Worse, and unreported until it was measured: an ordinary bounce off
    // level five's pad already threw the WHOLE ball above the top of the view
    // at 740x280 — its centre 30 to 40 units past the edge depending on the
    // approach, and its radius is 20. This constant is what fixes that too,
    // which is why tests/offline/camera.mjs checks a pad-height lift as well
    // as a climb.
    //
    // It must stay BELOW the tightest flat-ground jump apex, or the camera
    // would follow jumps, which is exactly what LERP_Y exists to prevent.
    // That apex is not re-derived here, because it is printed: camera.mjs
    // reports it for every screen on every run, and the tightest is 104, at
    // 740x280 — so 75 leaves 29 of slack under it. For orientation only, a
    // settled ball's centre sits `VIEW_H/2 + (feet - cssH/2)/scale - BALL.R`
    // below the view's top, which for today's values comes to 231 at 740x280,
    // 267 at 568x320 and 304 on everything taller. Do not subtract a jump
    // from those to get the apex: the fixed 1/120s step clears about 128, not
    // the closed form's 131, and a camera two seconds into settling is still
    // a couple of units short of rest. The printed figure is the one to
    // trust.
    TOP_CLEAR: 75,
    LOOKAHEAD: 0.35,    // seconds of vx to look ahead, so a fast ball can see
                        // what it is about to hit

    // The reveal: when something the player did opens a door or a bridge
    // that is off the screen, the camera leans toward it for this long and
    // then eases back. On a 568x320 phone a button can be up to CIRCUIT.SEE
    // (900) from what it drives, and the view is only ~958 across with the
    // ball in its middle — so without this, the cause is on screen and the
    // effect is not. The wire is the clue before pressing; this is the proof
    // after it.
    REVEAL_TIME: 1.2,   // seconds
    // How far inside the view's edge the ball's CENTRE must stay while the
    // camera leans away from it: its radius plus 40, so the whole ball and a
    // little ground round it stay in sight. Leaning must never lose the ball.
    REVEAL_MARGIN: 60,
  },

  // ---------------------------------------------------------------------
  // Crates
  // ---------------------------------------------------------------------
  // A wooden crate can be pushed. It is how you get somewhere the jump alone
  // will not reach: shove one up against a high ledge and jump off it.
  CRATE: {
    // How fast a pushed crate slides, in px/s. Deliberately far slower than
    // the ball's own MAX_SPEED of 420, because a crate that shot away at the
    // speed of the ball would feel weightless — and because a child needs to
    // be able to stop pushing before the crate is somewhere useless.
    PUSH_SPEED: 150,
    // How side-on a contact has to be before it counts as a push, as |nx|.
    // Without this the ball pushes the crate along merely by standing on it,
    // which looks like the crate is haunted.
    PUSH_NX: 0.6,
    // How far a crate is allowed to be lifted by whatever it is pushed onto,
    // per step. This is what lets a crate ride up a gentle slope while still
    // being stopped dead by a wall.
    STEP_UP: 6,
  },

  // ---------------------------------------------------------------------
  // Breakable wood
  // ---------------------------------------------------------------------
  // A plank wall. Wood gives way and stone never does: a crate gives way by
  // sliding, planks by breaking. It stops everything — ball, crate, roller —
  // until the ball rolls into it hard, and then it is gone for the rest of that
  // play of the level, respawns included. See
  // docs/superpowers/specs/2026-09-15-moving-spikes-and-breakable-wood-design.md.
  BREAKABLE: {
    // How fast the ball must be heading into it, in px/s. Not a skill test —
    // from rest the ball passes this in about 28px — but it separates rolling
    // into the planks from leaning on them, which is what lets a slow knock
    // rattle them and teach "harder" without a word.
    SPEED: 300,
    // px/s into the planks below which contact is leaning, not knocking, so
    // it neither rattles nor breaks. Held against them, a move button alone
    // adds ACCEL*dt — about 13px/s a step — which is well under this, so a
    // child leaning on the wall does not see it rattle for ever.
    KNOCK: 60,
    WOBBLE_TIME: 0.3,    // s a slower knock rattles it for
    WOBBLE_PX: 5,        // how far the rattle moves the drawing, never the collider
    BOARD_W: 15,         // one board, so a wall is drawn as w / BOARD_W boards
  },

  // ---------------------------------------------------------------------
  // Checkpoints
  // ---------------------------------------------------------------------
  // A checkpoint is not a collider and never touches the segment world: it is
  // a place the ball remembers, so that failing costs the stretch since the
  // last one and nothing more.
  CHECKPOINT: {
    // Capture is a BOX around the ball's centre, not a circle, and it is
    // shaped like the flag that is drawn: `R` to either side of the pole, and
    // everything from the top of the pole down to `R` below its foot.
    //
    // A circle was the first attempt and it was wrong on the vertical. Its
    // window shrank to nothing as the ball rose, so a jump begun a little
    // before the flag sailed clean over it without arming — and silent
    // non-arming is exactly what makes a checkpoint worse than no checkpoint,
    // because the player believes it armed. A ball that clears the box has
    // genuinely flown over the whole flag, which is at least honest.
    //
    // Generous sideways for the same reason: at MAX_SPEED the ball covers
    // 3.5px per step, so `R` is many steps wide and cannot be tunnelled
    // through at any speed the ball can reach.
    R: 46,
    POLE_H: 70,          // drawn height, and how high capture reaches
    // Daylight between the ball and the floor when it comes back. A
    // checkpoint's `y` is its GROUND ANCHOR — the pole is drawn upward from
    // it — so respawning the ball's centre at that `y` puts the centre exactly
    // on the ground segment, where the resolver does not eject it: the ball
    // falls through the floor, dies, comes back inside the floor again and
    // the level is destroyed with no way out. The respawn point is therefore
    // the anchor lifted by the ball's own radius plus this, so the ball
    // settles rather than starting embedded, and so it follows BALL.R if that
    // is ever retuned.
    CLEARANCE: 4,
    // The pennant, as drawn: half the pole's width, then how far the flag
    // reaches out from it and where its point and its bottom corner sit.
    POLE_W2: 2.5,
    FLAG_OUT: 38,
    FLAG_MID: 13,
    FLAG_DROP: 26,
  },

  // ---------------------------------------------------------------------
  // The bounce pad
  // ---------------------------------------------------------------------
  // A trampoline: landing on its top launches the ball straight up, no
  // button press needed and no timing window to miss. It cannot be stood
  // on — every contact bounces. V is chosen so it clears a wall no ordinary
  // jump can: JUMP_V's own 760 only ever reaches 131px, but V here reaches
  // roughly V² / (2·GRAVITY) ≈ 327px on its own — and that arithmetic was
  // checked by actually simulating a ball bouncing off a stand-in pad at a
  // stone wall, not trusted alone. See
  // docs/superpowers/specs/2026-09-13-bounce-pad-and-level-five-design.md.
  BOUNCE: {
    V: 1200,        // px/s upward impulse on contact
    W: 100,         // width, world units — a crate's own footprint
    // How far the pad's solid box extends DOWN from its ground anchor,
    // matching the moving platforms' own thickness. It is embedded in the
    // ground it sits on and only its top, flush with that ground, is ever
    // reachable — which is what lets a level place one directly in a
    // rolling path with no step to climb first.
    H: 28,
    POST_H: 20,           // drawn support posts, above the ground
    SQUASH: 0.5,          // fraction of drawn height it flattens to on contact
    // How long the whole squash-and-spring-back animation takes, drawn as a
    // straight-line ease from flattened back to full height. One number
    // rather than a separate squash/release pair: unlike the ball's own
    // deflate (which holds flat before swelling back), a trampoline starts
    // easing out immediately, so there is no separate "stay flat" phase to
    // give its own duration.
    SQUASH_TIME: 0.14,
    POST_INSET: 10,       // drawn posts sit this far in from each edge
    POST_LINE_W: 5,       // drawn posts' stroke width
    PAD_RY: 9,            // drawn pad ellipse's vertical radius
  },

  // ---------------------------------------------------------------------
  // The pressure switch and its gate
  // ---------------------------------------------------------------------
  // A weight-triggered puzzle: push a crate onto the plate to hold a gate
  // open, then walk through — the crate stays behind, since nothing in this
  // game lets the ball pull one back. Only a crate presses a switch, never
  // the ball itself, so the puzzle is always about planning where the
  // weight ends up, not about standing somewhere. See
  // docs/superpowers/specs/2026-09-13-pressure-switch-and-scenery-design.md.
  SWITCH: {
    H: 14,          // drawn plate thickness above its ground anchor
    PRESS_DEPTH: 6, // how far the plate sinks, drawn, while pressed
    // How quickly the drawn dip animates. Purely visual — pressed/unpressed
    // itself is instantaneous the moment a crate's box overlaps the plate;
    // this only softens how sinking and rising are DRAWN.
    PRESS_TIME: 0.15,
  },
  GATE: {
    // Seconds for a full swing, either direction, closed to open or back.
    // A gate slides its own height straight up — the "portcullis into a
    // slot above" reading, not a wall that simply vanishes, since this game
    // has no precedent for solid geometry disappearing outright and that
    // would read as a glitch rather than a mechanism.
    OPEN_TIME: 0.6,
  },

  // Wiring: buttons, timers, lamps and wires. A plate is SWITCH, above — it
  // keeps its old name because level six has always called it that.
  CIRCUIT: {
    // A button's stone post. 50 tall so it reads as a post and not a kerb,
    // and so a jump (which clears 131) hops it with room to spare.
    POST_W: 30,
    POST_H: 50,
    // How close to the capped side a presser has to come to press it. The
    // presser is stopped by the post itself, so this only has to be more
    // than floating-point dust.
    REACH: 4,
    CAP_R: 11,       // drawn radius of the cap, which is also the sender's lamp
    RING_W: 5,       // drawn width of a timer's ring
    LAMP_R: 8,       // drawn radius of one of a receiver's lamps
    // A plate's lamp, let into the 14-thick slab (SWITCH.H) with a pale rim
    // round it so it reads against the dark stone. It was 4 and all but
    // vanished.
    PLATE_LAMP_R: 5.5,
    LAMP_GAP: 22,    // between a receiver's lamps, centre to centre
    // How high a bridge's first lamp sits on its signal pole, above the deck.
    // Well above a floor button's cap (POST_H / 2 = 25 up), so a wire that
    // runs along the ground at cap height passes BEHIND the pole rather than
    // into its lamp. At 22 it did: level nine's t2 wire ran straight through
    // the bridge's yellow lamp on its way to the gate, and the ledge button's
    // wire came down to meet it just over t2's post, so both read as wired to
    // the bridge.
    POLE_H: 60,
    WIRE_W: 3,
    // A wire's dark sheath, this much wider than the wire, drawn under it so
    // a wire reads against the pale hills. How much of an unlit wire's own
    // colour shows over its sheath: never 1, so an unlit wire is never the
    // lit colour (tests/browser/wiring.mjs counts exact lit pixels).
    WIRE_SHEATH: 2,
    WIRE_UNLIT_ALPHA: 0.5,
    // A sender and every receiver it drives are at most this far apart
    // horizontally — how far the camera's reveal (CAMERA.REVEAL_*) will lean
    // to show a door opening. It is NOT "fits on one screen": the ball sits
    // mid-screen, so a 568x320 phone shows only ~480 ahead of it. A reveal
    // limited to REVEAL_MARGIN from the ball can frame both ends up to about
    // this far. levels.mjs enforces it.
    SEE: 900,
    // Seconds of a timer left at which a bridge it drives starts to shake.
    WARN: 1.0,
  },
  BRIDGE: {
    OPEN_TIME: 0.8,  // seconds to slide fully out, or fully back in
    H: 18,           // drawn thickness — only the top is solid
    SHAKE: 2,        // drawn wobble while warning, in units
  },

  BEAM: {
    // Seconds for a full swing between a beam's minAngle and maxAngle, in
    // either direction. Reuses the gate's own "OPEN_TIME"-style single
    // duration, the same bounded, non-instant lerp idiom.
    SWING_TIME: 1.0,
    // Radians of TARGET angle added per world-unit a resting crate's centre
    // sits past the fulcrum (positive = toward the far/exit end; negative
    // offsets, a crate still on the near/entry side, are clamped away by
    // the target's own minAngle floor and so contribute nothing). Only a
    // crate weighs a beam down, never the ball itself — the same rule the
    // pressure switch already follows, so the puzzle is always about where
    // the crate ends up, not about standing somewhere. See
    // docs/superpowers/specs/2026-09-13-balance-beam-design.md.
    ANGLE_PER_OFFSET: 0.0145,
  },

  // ---------------------------------------------------------------------
  // Levels 16-20: belts, crumbling planks, fans and the flier
  // ---------------------------------------------------------------------
  // Four things added together in Dec 2026, each taught on a level of its
  // own and then mixed. None of them changes anything levels 1-15 use.

  // A conveyor belt: a strip of ground that carries whatever stands on it.
  // Flush with the ground like a bounce pad, its box running DOWN into it, so
  // rolling on is as smooth as rolling on grass. A level gives each belt its
  // own `speed` (px/s, negative carries left); the ball adds it to its own
  // rolling, and a jump off keeps it, the way a moving platform's does.
  BELT: {
    H: 28,            // solid depth below the surface, buried like a pad's
    SPEED: 180,       // px/s, used when a level gives none
    STRIPE: 46,       // px between the drawn arrows
    ROLLER_R: 9,      // drawn end rollers
  },

  // A crumbling plank: wood, so it gives way. Stand on it and it shakes for
  // SHAKE seconds, then drops away; it is back BACK seconds later, once the
  // ball is clear of where it was. Rolled across at speed it holds, so it
  // asks the player to keep moving, not to stop and think.
  CRUMBLE: {
    H: 22,            // plank thickness
    SHAKE: 0.45,      // s of warning before it drops
    BACK: 2.6,        // s gone before it may come back
    CLEAR: 60,        // px the ball must be from it for it to come back
    FALL: 900,        // px/s², how fast the drawn plank drops away
    WOBBLE: 3,        // px, drawn shake
  },

  // A fan: a grate in the ground blowing a column of air straight up. Inside
  // the column the ball's upward speed is eased toward UP, less near the top
  // (FADE), so it rises steadily, floats, and is steered out of the column
  // sideways. Eased, not pushed, so it never bounces about in the air: the
  // same float every time.
  FAN: {
    UP: 700,          // px/s, the rise speed it eases toward
    GRIP: 6,          // per s, how quickly the ball's speed is eased toward it
    FADE: 160,        // px below the column's top where the lift starts to fade
    H: 20,            // the grate's solid depth below the ground, buried
    STREAKS: 10,      // drawn air streaks across the column
    STREAK_SPEED: 260, // px/s the drawn streaks rise
  },

  // Ice (level twenty-nine on): a pale slab flush with the ground, laid
  // before it like a belt so it wins the colinear tie. On it the ball keeps
  // almost all of its speed when no button is held, and a held button only
  // gets a little grip, so a run-up takes longer and a stop takes much
  // longer. Like every carrier it owes dx, dy, vx and vy, all zero.
  ICE: {
    H: 24,            // solid depth below the surface, buried like a belt's
    GRIP: 0.35,       // fraction of ACCEL a held button gets on ice
    FRICTION: 0.35,   // per second, in place of GROUND_FRICTION
    SHINE: 70,        // px between the drawn shine marks
  },

  // Wind (level twenty-nine on): a stretch of air that blows sideways on a
  // schedule of level time, like a platform, so it blows at the same moments
  // on every attempt. `dir` is which way it pushes. For WARN seconds before
  // it starts, its leaves stir, which is the warning. While it blows it adds
  // PUSH px/s^2 to the ball's sideways speed: more than the ball's own air
  // steering, less than its grip on the ground, so a jump into it is blown
  // back and a roll into it only crawls.
  WIND: {
    PUSH: 1300,       // px/s^2 while blowing
    MAX: 520,         // px/s, the fastest it will blow the ball along
    WARN: 0.8,        // s of stirring leaves before a gust
    STREAKS: 9,       // drawn streaks across the stretch
    STREAK_SPEED: 520, // px/s the drawn streaks fly
  },

  // Portals (level twenty-nine on): a pair of rings. Roll into one and the
  // ball comes out of the other at the same speed; it must leave that ring
  // before either will take it again, so it never flickers back and forth.
  PORTAL: {
    R: 38,            // drawn radius of a ring
    TAKE: 24,         // px from a ring's centre that takes the ball
    SPIN: 2.4,        // turns per second of the drawn swirl
  },

  // Icicles (level thirty-one on): hang from a rock ceiling, shake when the
  // ball comes under them, then drop. Rolling on through at speed is past
  // before one lands; stopping under one is a heart. A dropped icicle grows
  // back after BACK seconds, once the ball has gone.
  ICICLE: {
    W: 26,            // px across the root
    LEN: 64,          // px root to tip, unless the level says
    TRIGGER: 120,     // px either side that sets one shaking
    SHAKE: 0.35,      // s it shakes before it lets go
    GRAVITY: 2200,    // px/s^2 it falls at
    BACK: 2.5,        // s before a dropped one grows back
    GROW: 0.6,        // s it takes to grow back
  },

  // Star orbs (level thirty-two on): a glowing orb in the air. Touch it and
  // it throws the ball upward like a jump, and goes out for BACK seconds.
  // A row of them carries the ball over a pit no jump could cross.
  ORB: {
    R: 22,            // drawn radius
    TAKE: 34,         // px from its centre that the ball's centre touches it
    V: 820,           // px/s upward it gives the ball
    BACK: 1.6,        // s before it lights again
    SPARKS: 8,        // sparkles thrown when one is used
  },

  // Geysers (level thirty-three on): a vent in the ground that bubbles, then
  // erupts on a clock, like a gust of wind but upward. While it erupts it
  // lifts the ball like a fan, higher, and hard; when it stops the ball
  // falls. Ride one up onto a ledge, or wait for it to stop to roll over.
  GEYSER: {
    UP: 700,          // px/s rise speed the column wants
    FADE: 70,         // px at the top over which that eases to nothing
    WARN: 0.9,        // s of bubbling before it erupts
    DROPS: 14,        // drawn spray drops in the column
  },

  // Winter (levels thirty-five to thirty-eight).
  //
  // A snowdrift: deep snow lying on the ground. A ball rolling through it
  // is held to MAX and loses anything faster at DRAG per second, but only
  // while it touches the snow: a ball hopping across keeps its speed. So a
  // drift under icicles, or before a gap, asks for hops, not a slog.
  DRIFT: {
    MAX: 150,         // px/s, the most a ball rolling in deep snow keeps
    DRAG: 7,          // per s, how quickly faster speed is lost in it
    H: 30,            // drawn height of the heap above the ground
  },
  // A snowball: rolls along the ground from `x` towards `to` on a clock, one
  // every `period` seconds, and bursts at the end. It hurts; jump it. Its
  // place is a sum of level time, the same on every try.
  SNOWBALL: {
    R: 26,            // radius
    SPEED: 240,       // px/s, unless the level gives its own
    FORGIVE: 6,       // px the ball may sink into it before it counts
    GROW: 0.5,        // s a new one takes to roll out of its heap at full
                      // size (it hurts only as much as it has grown), and
                      // twice as fast it crumbles away at the end of its run
  },
  // A level whose weather changes as it goes (`skies`): each stretch's sky,
  // ground and weather fade in over FADE px of the camera's travel.
  SKIES: {
    FADE: 900,
  },

  // The boss of level thirty: a big horned beast that charges like a
  // charger, wears a crown of lamps, and can only be stomped while it is
  // dazed AND every lamp on its crown is lit. Three phases, one per stomp;
  // each phase reads its own entry of these. See enemies.js's makeBoss.
  BOSS: {
    R: 46,                    // half its hit box
    WALK: [100, 130, 160],    // px/s it paces, by phase
    CHARGE: [430, 500, 560],  // px/s of a charge, by phase
    WINDUP: [1.1, 0.85, 0.65], // s of stamping before a charge, by phase
    DAZED: [5.0, 4.3, 3.8],   // s it sits dazed after a crash, by phase
    SEE: 1400,                // px it notices the ball across its floor
    LEVEL_TOL: 70,            // px of height still "on its floor"
    ROAR: 1.6,                // s it roars on waking
    HURT: 1.0,                // s it reels after a good stomp
    ANGRY: 1.4,               // s it stamps between phases
    CLANK_BOUNCE: 520,        // px/s up for a ball that lands on it, lamps unlit
    STOMP_BOUNCE: 700,        // px/s up for a good stomp
    // Stones the roof drops when it crashes, by phase: how many, and how far
    // apart, centred on where the ball was.
    STONES: [0, 3, 5],
    STONE_GAP: 170,
    STONE_WARN: 0.9,          // s a stone's shadow shows before it falls
    STONE_R: 18,
    STONE_DROP: 520,          // px above the floor a stone falls from
    // The shockwave it sends both ways along the floor as it lands from an
    // angry stamp (before phases two and three).
    WAVE_SPEED: 380,
    WAVE_H: 26,
    WAVE_W: 34,
    WAVE_RANGE: 900,
    SHAKE: 0.5,               // s of screen shake on a crash
    SHAKE_PX: 9,              // px of it, at its strongest
    DARK: [0.0, 0.18, 0.32],  // how far the arena darkens, by phase
    LOOK: 'BOSS',             // which COLOURS it wears: BOSS, BOSS_EDGE, ...

    // The Storm King of level forty (`tune: 'KING'`): the same beast, in
    // frost blue under a gold crown, with five phases instead of three, so
    // every by-phase list here has five entries. Anything not given here is
    // the boss's own number above.
    KING: {
      LOOK: 'KING',
      WALK: [100, 115, 130, 145, 160],
      CHARGE: [430, 470, 500, 530, 560],
      WINDUP: [1.1, 0.95, 0.85, 0.75, 0.65],
      DAZED: [5.0, 4.7, 4.4, 4.1, 3.8],
      STONES: [0, 2, 3, 4, 5],
      DARK: [0.0, 0.12, 0.2, 0.28, 0.36],
    },
  },

  // ---------------------------------------------------------------------
  // Failing
  // ---------------------------------------------------------------------
  // How long a relocate takes — the squash-and-respawn sequence `_relocate()`
  // in player.js drives, whether that is a fall with hearts to spare (back to
  // the checkpoint) or the level-start relocate once hearts run out (see
  // HEALTH below). Short on purpose: every extra tenth of a second is a
  // punishment on top of the setback. Long enough to read as something that
  // happened, short enough not to be a wait.
  DEFLATE: {
    TIME: 0.42,          // s squashing flat where it stood
    INFLATE: 0.28,       // s swelling back up at home
    DIM: 0.30,           // how dark the screen goes, 0..1
    // The shape of the squash and the swell, as multipliers on how the ball is
    // DRAWN. None of these touches `ball.r`: that is the collision radius, and
    // the physics must not care what the drawing is doing.
    //
    // They are here rather than typed into main.js because this file is meant
    // to hold every number anybody would ever reach for, and "the puddle is
    // too flat" or "it comes back too suddenly" are exactly the sort of thing
    // that gets said once a child has watched it happen twenty times.
    SQUASH: 0.82,        // fraction of its height a fully deflated ball loses
    SPREAD: 0.45,        // fraction of its width it gains as it flattens. A
                         // HINT of being squeezed sideways, not a conservation
                         // law: at full squash the drawn ball covers about a
                         // quarter of its round area, and actually preserving
                         // that area would need it five and a half times wider,
                         // which looks absurd rather than physical.
    // How big it is the instant it arrives home, before swelling back to 1.
    // Not 0: a ball that starts from literally nothing reads as appearing out
    // of thin air rather than being pumped back up.
    //
    // Named for what it is and not `SEED`, which in this repo means generation
    // ORDER — the sibling game stores a child's furniture under a building's
    // seed — so a reader scanning this block would parse "the deflate is
    // randomised" and need the comment to talk them back out of it.
    INFLATE_FROM: 0.25,
  },

  // ---------------------------------------------------------------------
  // Health
  // ---------------------------------------------------------------------
  // Three hearts, replacing "any hazard touch is instant" for spikes and
  // falling out of the level (and covering enemies, which arrived with it) —
  // added Sep 2026 once this game's audience became 12, not 6. See
  // docs/superpowers/specs/2026-09-10-health-enemies-curriculum-design.md.
  HEALTH: {
    HEARTS: 3,
    // Seconds of invincibility after a hit. Without it, rolling across a
    // spike patch at speed — many steps of contact in a row — could drain
    // every heart from a single mistake before the ball is even clear of it.
    IFRAME: 0.5,
    // A non-fatal hit's knockback, in px/s: away from whatever was touched,
    // horizontally, plus a small upward bump so it reads as a hop rather
    // than a shove — a purely horizontal knock is easy to miss at a glance.
    KNOCKBACK: 260,
    KNOCKBACK_UP: 200,
    // Seconds of safety after coming back from a fail, blinking like a hit.
    // Without it a walker patrolling past a checkpoint, or a lob already in
    // the air, could hit the ball the instant it reappears, before a thumb
    // has had time to do anything.
    RESPAWN_SAFE: 1.5,
  },

  // ---------------------------------------------------------------------
  // Spikes
  // ---------------------------------------------------------------------
  // ---------------------------------------------------------------------
  // Score
  // ---------------------------------------------------------------------
  // Every level, old and new, is scored the same way when the flag is
  // touched (flow.js `scoreFor`):
  //
  //   FINISH                                  for getting there at all
  // + POP for each enemy popped               each enemy counts ONCE, so
  //                                           waiting for a shell or charger
  //                                           to come back and popping it
  //                                           again earns nothing
  // + PER_SECOND for each whole second under the level's PAR
  // + CAREFUL, less CAREFUL_LOSS for each heart lost (a fall loses one too),
  //   never below nothing
  //
  // And the panel's three stars: one for finishing, one for finishing within
  // PAR, one for finishing without losing a single heart.
  //
  // PAR is seconds, per level id. Each is the slowest time finish.mjs's
  // scripted run takes over thirty tries, times one and a half, rounded up
  // to five — so the time star is always reachable, and finish.mjs fails if
  // a level ever gets slower than its par. Level seven has no scripted route,
  // so its par is a hand estimate from its length.
  // Levels twenty-one to twenty-five are puzzles, so their par is the
  // scripted run times two: a first-time player needs a moment to think.
  // So are levels thirty and forty, the bosses: par is the scripted run times
  // two.
  SCORE: {
    FINISH: 1000,
    POP: 100,
    PER_SECOND: 10,
    CAREFUL: 300,
    CAREFUL_LOSS: 100,
    PAR: {
      1: 75, 2: 60, 3: 70, 4: 65, 5: 50, 6: 80, 7: 60, 8: 55, 9: 55, 10: 55,
      11: 60, 12: 40, 13: 30, 14: 30, 15: 70, 16: 30, 17: 30, 18: 40, 19: 30, 20: 35,
      21: 30, 22: 45, 23: 50, 24: 35, 25: 35,
      26: 50, 27: 50, 28: 55, 29: 70, 30: 100,
      31: 80, 32: 65, 33: 90, 34: 85,
      35: 85, 36: 80, 37: 80, 38: 80,
      39: 100, 40: 375,
    },
    // The running score during play, top-centre, clear of the hearts on the
    // left and the corner buttons on the right. Digits only.
    HUD_TOP: 20,       // top of the digits, from the top of the screen
    HUD_SIZE: 26,
    // The level's own number, small in the results panel's top-left corner,
    // now that the big digit in the middle of the panel is the score.
    TAG_X: 34,         // centre, from the panel's left edge
    TAG_Y: 30,         // centre, from the panel's top edge
    TAG_SIZE: 20,
  },

  SPIKE: {
    H: 26,               // drawn height above the ground they stand on
    TOOTH_W: 20,         // one tooth, so a patch is drawn as w / TOOTH_W teeth
    // How far the ball may sink into a spike patch before it counts, in world
    // units. Measured off the BALL'S RADIUS, not carved out of the hazard's
    // box — `hitsSpikes` tests a circle this much smaller than the one drawn,
    // against the rectangle the patch is actually drawn in.
    //
    // That distinction is the whole point and it was got wrong first time.
    // Insetting the hazard's box instead is the identical arithmetic on every
    // edge — the kill zone still begins `BALL.R - FORGIVE` outside the
    // picture — so the number read as a promise the code was not keeping, and
    // it also collapsed on a patch narrower than twice itself.
    //
    // Forgiveness, deliberately: a hazard whose hit box matches its picture
    // kills on a graze that looked like a miss, and a six-year-old cannot tell
    // that apart from the game cheating. Being killed by something you clearly
    // touched is fair; being killed by something you clearly missed is not,
    // and only one of those two mistakes is worth risking.
    //
    // Bounded on both sides. It must stay under BALL.R or the effective ball
    // shrinks to a point and the spikes barely work; and under H, or a ball
    // rolling along the floor steps straight over a patch. Both bounds are
    // asserted in tests/offline/hazards.mjs.
    //
    // Its authority is limited whatever it is set to, because BALL.R is 20 and
    // this can only ever be a fraction of it: a rolling ball's leading edge is
    // always a good way in front of its centre. If the spikes still feel like
    // they reach too far once a thumb has tried them, the honest lever is the
    // ball's radius or the shape of the test, not this number.
    FORGIVE: 5,

    // A rising patch — levels 2, 3, and (added Sep 16 2026) four of level
    // 4's five patches — climbs from H to this and back on a sine of level
    // time. Tall enough that no unaided jump clears it: a jump's underside
    // peaks 131px up, so this leaves 44px after FORGIVE, and
    // tests/offline/risers.mjs holds it to at least 30. See
    // docs/superpowers/specs/2026-09-15-moving-spikes-and-breakable-wood-design.md
    // and docs/superpowers/specs/2026-09-16-level3-roller-and-level4-rising-spikes-design.md.
    // Level 4's fifth patch, over its tunnel, is deliberately excluded: it
    // has no `rise` at all and keeps its own separately-tuned static height,
    // because that patch's own lesson is "waiting never helps, you must find
    // another way," and giving it a cycle would blur that lesson with this
    // one.
    RISE_H: 180,
    // Seconds for one whole rise and fall. A route that waits for the patch to
    // stay under a threshold for its crossing finished cleanly at 3-5s
    // (simulated at 90px; the suite now uses a stricter 75); 7s lost a run.
    // If level 2 stops finishing cleanly, 5 is the proven slow value.
    CYCLE_SLOW: 6,       // level 2; level 4's two patches near its spawn
    CYCLE_FAST: 3.5,     // level 3; level 4's two later patches
  },

  // ---------------------------------------------------------------------
  // Enemies
  // ---------------------------------------------------------------------
  // Three types — see js/enemies.js. None of them chase off-screen or swarm.
  // Jumping on top of any of them defeats it instead of costing a heart; any
  // other contact goes through the same Ball.hit() a spike already uses.
  ENEMY: {
    // How close, vertically, the ball's centre must be to an enemy's own top
    // edge before a downward landing counts as a stomp rather than a side
    // hit, in world units. Generous for the same reason SPIKE.FORGIVE is: a
    // stomp that looked close enough and wasn't reads as the game cheating.
    STOMP_MARGIN: 14,
    // The little hop a stomp gives the ball, and the handful of triangles
    // that fly off the defeated enemy — a reward this time, not a setback,
    // so it borrows HEALTH.KNOCKBACK_UP's one-line-override idiom rather
    // than adding a new kind of impulse. An initial guess of 550 broke
    // level 2's already-tuned enemy placements against finish.mjs (a bonus
    // mid-jump stomp perturbs arrival timing at whatever margin comes
    // next); 300 was found by a binary search against the same suite and
    // has real margin below the 390 break point (~90px/s).
    STOMP_BOUNCE: 300,     // px/s upward impulse on a successful stomp
    POP: {
      COUNT: 6,            // triangles flying off, evenly spaced
      SPEED: 180,          // px/s outward
      LIFE: 0.45,          // s before a piece is gone
      SIZE: 14,            // each triangle's drawn size at full life, px
    },
    WALKER: {
      R: 22,          // collision and drawing radius
      SPEED: 1.4,     // rad/s inside the sine — see enemies.js's makeWalker
    },
    POPPER: {
      R: 24,          // the popper's own stationary body
      PROJ_R: 12,     // the lobbed ball
      VX: 160,        // px/s, the projectile's horizontal launch speed
      VY0: 520,       // px/s, its upward launch speed
      PERIOD: 3.0,    // s between launches, unless a level authors its own
      // The aimed popper (sub-project 3). Every one a guess awaiting a thumb.
      RANGE: 360,     // px ahead it notices the ball and can reach; a level may set its own `range`
      LEVEL_TOL: 160, // px of height difference it still notices across
      AIM: 1.0,       // s the dotted arc is drawn before it fires — the warning
      FLIGHT: 1.1,    // s a lob takes from the popper to the spot it locked
      RELOAD: 1.2,    // s after a lob ends before it looks again
      ARC_DOTS: 12,   // dots drawn along the aim arc — a guess
      ARC_DOT_R: 4,   // px, each dot's radius — a guess
      ARC_ALPHA: 0.85, // the arc's opacity — a guess
    },
    ROLLER: {
      R: 20,
      SPEED: 140,     // px/s, its patrol push speed
    },
    // The charger — see enemies.js's makeCharger and the spec,
    // docs/superpowers/specs/2026-09-18-charger-enemy-state-machines-design.md.
    // Every one of these is a guess awaiting a thumb.
    CHARGER: {
      R: 26,              // half its hit box; drawn a little wider, never taller
      PATROL_SPEED: 120,  // px/s — slow, a third of the ball's top speed
      SEE: 240,           // px ahead it notices the ball, about six ball-widths
      LEVEL_TOL: 60,      // px of height difference still "on its own level"
      WINDUP: 0.8,        // s of crouch and puff before a charge — the warning
      CHARGE_SPEED: 480,  // px/s — faster than the ball's 420, so a jump, not a run
      DAZED: 3.5,         // s it sits stunned after a charge: stompable, harmless.
                          // Was 3.0, raised 2026-09-20: level eleven's room B
                          // spent 56% of it on the dash to the door against
                          // finish.mjs's 60% limit. The knob rather than that
                          // level's geometry, because the geometry fix — pull
                          // room B's door left — shortens the only timed thing
                          // in the room until 2c is measuring nothing. Level
                          // ten only gets an easier stomp.
      RETURN: 4.0,        // s a popped charger stays gone at the least
      CRATE_SHOVE: 60,    // px a charge slides a crate it runs into
      PUFF_TIME: 0.4,     // s its return puff is drawn for
    },
    // The shell — see enemies.js's makeShell and the spec,
    // docs/superpowers/specs/2026-10-05-shell-aimed-popper-design.md.
    // Every one of these is a guess awaiting a thumb.
    SHELL: {
      R: 26,              // half its hit box, the charger's 26 (config.js)
      PATROL_SPEED: 80,   // px/s — slower than the charger's 120; it never chases
      FLIPPED: 4.0,       // s on its back: harmless, stompable, counting down
      FLIP_VY: 250,       // px/s a crate must be falling at to flip it, not merely resting
      KICK: 180,          // px/s sideways it is knocked, away from what flipped it
      KICK_TIME: 0.35,    // s that kick lasts
      RETURN: 4.0,        // s before a popped shell may come back
      RETURN_CLEAR: 240,  // px the ball must be from its home for it to come back
      PUFF_TIME: 0.5,     // s of return puff, cosmetic
    },
    // The flier: a winged bug that floats on a sine of level time, never
    // touching the ground. Stomping one gives a full jump's bounce, not a
    // stomp's little hop, so a row of them is a way across a gap no jump
    // could clear. A popped one comes back, like a shell. Its hit box is a
    // circle's box like every enemy's. See enemies.js's makeFlier.
    FLIER: {
      R: 20,              // half its hit box
      DIST: 50,           // px it floats either way, used when a level gives none
      PERIOD: 2.6,        // s for one full float, used when a level gives none
      STOMP_BOUNCE: 760,  // px/s up for the ball that lands on it: JUMP_V
      RETURN: 3.0,        // s a popped flier stays gone at the least
      RETURN_CLEAR: 200,  // px the ball must be from it for it to come back
      FLAP: 14,           // wing beats a second, drawn
      PUFF_TIME: 0.4,     // s of return puff, cosmetic
    },
  },

  // ---------------------------------------------------------------------
  // The flag, and what happens after it
  // ---------------------------------------------------------------------
  GOAL: {
    // How close the ball's CENTRE gets before the level is won. Generous, for
    // the same reason a checkpoint's radius is: the flag is the reward, and a
    // reward you have to line up precisely is a reward withheld.
    //
    // A circle here rather than the flag-shaped box a checkpoint uses, and
    // that difference is deliberate rather than an oversight. A checkpoint
    // needs the box because sailing over one without arming it is a silent
    // failure the player cannot see — the game goes on looking normal and
    // punishes them later. Flying over the flag is not silent at all: the
    // level does not end, and the player simply comes back and rolls into it.
    // So the honest generous shape is enough here, and being reachable from
    // ABOVE is what a circle gives that matters — the last flag in level one
    // is arrived at off a moving platform.
    R: 52,
  },

  RESULTS: {
    // Seconds the panel is shown before the next level starts on its own.
    // Long enough to see what happened and to reach a button; short enough
    // that a child who just wants to keep playing is not made to wait.
    HOLD: 3.2,

    // The panel, in CSS pixels. Fixed rather than a fraction of the screen,
    // so it is the same size on a phone and a desktop — everything on it is a
    // thumb target or a digit to be read, and neither of those wants to shrink
    // because the window did. Nor is it clamped to a small screen: its rows
    // are laid out from the top and from the bottom, so the face needs every
    // one of PANEL_H's pixels, and a squeezed panel would put its digit over
    // its buttons without complaint. The smallest screen supported is 280px
    // tall, and tests/offline/buttons.mjs proves it fits on every one it knows.
    PANEL_W: 300,
    PANEL_H: 200,

    // The three rows on its face, measured DOWN from the top of the panel in
    // CSS pixels, except the buttons which are measured up from the bottom.
    // Absolute rather than multiples of each other because the one thing that
    // matters here is that the rows do not collide, and rows that each scale
    // off a different number collide the first time one of them is retuned.
    // With the numbers below, the stars end at 62, the number's band runs 67
    // to 111, and the buttons begin at 116 — so all three rows are clear of
    // each other by 5px with nothing relying on how WIDE anything is.
    STAR_R: 20,
    STAR_TOP: 42,        // centre of the row of stars
    STAR_SPACING: 2.5,   // between star centres, as a multiple of STAR_R
    NUMBER_Y: 89,        // centre of the level number
    // The digit's height. Digits are the one kind of text he reads reliably,
    // so this is the only place in the whole game where the legibility of type
    // matters at all — and it wants to be big.
    //
    // It sits in a row of its OWN, above the buttons rather than between them,
    // which is what lets it be this big. Between them it would have had to
    // stay narrower than the gap, and "level 10" is twice as wide as "level 1"
    // — so the layout would have been correct for nine levels and then quietly
    // wrong, with no test able to see it without measuring text in a browser.
    NUMBER_SIZE: 44,
    BUTTON_R: 34,        // the retry and level-select buttons
    BUTTON_LIFT: 16,     // from the bottom of the panel to the bottom of them
    GAP: 26,             // between the two of them
    // Daylight, in CSS pixels, between either panel button's HIT circle and
    // the hit circle of any game control. The controls are switched off while
    // the panel is up, so this is a second line of defence rather than the
    // first — but on a narrow phone the two sets of buttons would otherwise
    // sit almost on top of each other, and `Panel.box` lifts the whole panel
    // to keep this much between them.
    CLEAR: 8,
    // How close the panel may be pushed to the top of the screen while it is
    // being lifted clear of the controls.
    TOP_MARGIN: 8,
  },

  // ---------------------------------------------------------------------
  // The hills behind the level
  // ---------------------------------------------------------------------
  // Two bands, drawn in screen space with the camera folded into the phase, so
  // they are endless and cost nothing at either end of a long level.
  //
  // SPAN is the sine's wavelength divided by 2*PI, in screen pixels, and it is
  // the number that matters: the first pass at this used 520, which is a
  // wavelength of 3267px, so on an 844px phone less than a sixth of a wave was
  // ever on screen and both "hills" drew as flat washes tilted slightly. They
  // only read as hills once a crest and a trough both fit. FACTOR is how much
  // slower than the world the band moves, and TOP is where it sits as a
  // fraction of screen height.
  //
  // HILL_FARTHEST repeated the same mistake on arrival: it first shipped with
  // span 200, a wavelength of 200*2*PI ≈ 1257px, so at this project's own
  // mandated narrow check width of 568px only ≈45% of one wave ever crossed
  // the screen — the same "flat wash" failure the paragraph above already
  // documents, just short of it rather than past it. It was brought down to
  // 160: a wavelength of 160*2*PI ≈ 1005px, which is ≈1.77x the 568px check
  // width — comfortably more than one full crest-and-trough on the narrowest
  // screen this project checks, and still a longer wavelength than HILL_FAR's
  // own proven span of 140 (wavelength ≈880px, ≈1.55x 568px), so the farthest
  // band still reads as rolling more gently/broadly than the one in front of
  // it, the way real distant hills do.
  PARALLAX: [
    // Farthest first: `drawParallax` draws in array order, so this must
    // come before HILL_FAR or it would paint over it instead of sitting
    // behind it. Slower (a smaller factor) and higher (a smaller top) than
    // HILL_FAR, for the usual parallax reason things farther away move less
    // and sit higher in the frame.
    { colour: 'HILL_FARTHEST', factor: 0.12, top: 0.52, amp: 55, span: 160 },
    { colour: 'HILL_FAR', factor: 0.25, top: 0.62, amp: 40, span: 140 },
    { colour: 'HILL_NEAR', factor: 0.45, top: 0.74, amp: 30, span: 95 },
  ],

  // ---------------------------------------------------------------------
  // Sun and clouds
  // ---------------------------------------------------------------------
  // Both drawn in screen space, before the hills, so they sit farthest back
  // of anything. The sun barely moves — X/Y are fixed fractions of the
  // screen — since a real sun this far away wouldn't visibly shift as the
  // level scrolls. Clouds do drift, using the same wrap-around trick the
  // hills use for an endless band, but discrete shapes instead of a
  // continuous sine, since a cloud is a puff, not a wave.
  SUN: {
    X: 0.78, Y: 0.20,   // screen fractions
    R: 46,
    GLOW: 2.2,          // glow radius as a multiple of R
  },
  CLOUDS: {
    COUNT: 4,
    FACTOR: 0.08,       // parallax factor, slower than any hill band
    // Screen fraction. Clouds drift horizontally through every x a long
    // level's camera.x can produce — that is the whole point of the
    // wrap-around trick — so the only way to keep one off the top-left
    // hearts HUD is for their band to never overlap it vertically at
    // either mandated screen size, not to rely on where the drift happens
    // to be at any one moment. It shipped at 0.14, whose un-staggered row
    // spans y 30-60 (568x320) and 24-54 (740x280) in CSS px — both cutting
    // straight through the hearts' own 23-48, so a level long enough to
    // wrap a cloud through x0-124 (any level, given enough travel) put a
    // cloud on top of a heart, caught during Task 9's visual pass on level
    // 6. 0.26 clears the hearts' bottom (48) by 10px on the shorter
    // 740x280 screen's un-staggered row — the tighter of the two sizes —
    // with the staggered row and the taller 568x320 screen clearing by
    // more, and stays well above GROUND_AT's 60%-of-screen target.
    TOP: 0.26,          // screen fraction
    STAGGER: 34,        // every other cloud sits this much lower
    SIZE: 46,
  },

  // ---------------------------------------------------------------------
  // Ground texture
  // ---------------------------------------------------------------------
  // Everything below is positioned deterministically from world X through
  // `groundHash` in main.js — the same reasoning the hills' own sine phase
  // already follows: nothing here is saved, and nothing jitters between
  // frames, because the same X always hashes to the same texture.
  GROUND_TEXTURE: {
    STRATA_DEPTHS: [50, 110],      // px below the surface, each one line
    ROCK_SPACING: 90,              // px between rock candidates
    ROCK_MIN_DEPTH: 20,
    ROCK_MAX_DEPTH: 140,
    ROCK_R: 10,
    FLOWER_SPACING: 70,            // px between flower candidates
    FLOWER_CHANCE: 0.35,           // fraction of candidates that get one
    FLOWER_R: 3,
  },

  // ---------------------------------------------------------------------
  // Water (decorative only)
  // ---------------------------------------------------------------------
  // A cosmetic band drawn wherever two ground polylines leave a gap between
  // them — not a hazard and not the buoyancy/floating-crate mechanic from
  // the original Red Ball 4-inspired list, which is a separate, unscoped
  // item. The ball still simply falls through a gap exactly as it always
  // has; this only gives the gap something to fall PAST, the way the
  // reference screenshots showed water below a cliff edge.
  WATER: {
    DEPTH_BELOW: 30,        // px below the lower of the two cliff edges
    RIPPLE_OFFSETS: [40, 90],
  },

  // ---------------------------------------------------------------------
  // The controls on screen
  // ---------------------------------------------------------------------
  UI: {
    BUTTON_R: 40,       // the two move buttons
    JUMP_R: 52,         // the jump button, deliberately the biggest thing there
    EDGE: 20,           // gap from the screen edge
    GAP: 14,            // gap between the two move buttons
    HIT: 1.3,           // hit radius as a multiple of the drawn one. A thumb is
                        // not a mouse pointer, and a jump that did not happen
                        // because the press was four pixels low is
                        // indistinguishable from a bug.

    // The two corner buttons during play — restart and level select, top-right.
    // Smaller than the controls: they are pressed rarely and on purpose, and a
    // thumb resting near the top of the screen should find the world, not them.
    // GAP must keep their HIT circles apart: 2 * R * (HIT - 1) is 13.2 here, so
    // 18 leaves daylight. tests/offline/buttons.mjs checks it on every screen.
    CORNER_R: 22,
    CORNER_EDGE: 14,    // from the top and right edges of the screen
    CORNER_GAP: 18,     // between the two buttons' drawn edges
  },

  // ---------------------------------------------------------------------
  // The hearts HUD
  // ---------------------------------------------------------------------
  // Top-left, out of the way of every thumb control, which all live along
  // the bottom. Reuses the results panel's star colours rather than
  // inventing a red or pink — the ball is the only red thing anywhere on
  // purpose (see COLOURS.BALL below), and a heart drawn in that family would
  // be picked up as a second ball by every browser suite that finds the ball
  // by its hue.
  HEARTS_UI: {
    R: 14,
    GAP: 10,      // between heart centres
    EDGE: 20,     // from the left edge of the screen
    TOP: 20,      // from the top of the screen
  },

  // ---------------------------------------------------------------------
  // Colours
  // ---------------------------------------------------------------------
  // The ball is the only RED thing anywhere, on purpose: the browser suites
  // find it by the colour of its pixels, since the game carries no test-only
  // code. Adding anything red to the world will break them, loudly.
  COLOURS: {
    SKY_TOP: '#4FC3F7',
    SKY_LOW: '#B3E5FC',
    // A third, farthest band behind the existing two, for more depth. Pale
    // and desaturated relative to HILL_FAR/HILL_NEAR, the way real distant
    // hills read hazier — and, checked against IS_BALL in
    // tests/browser/_helpers.mjs the same way every colour here is: r-b is
    // small and negative, nowhere near being mistaken for the ball.
    HILL_FARTHEST: '#CFE8DA',

    // Both a warm yellow, the same family FLAG and the results panel's star
    // already use — checked the same way against IS_BALL: r-b clears 60,
    // but green sits far enough above blue that the second clause fails, so
    // neither is ever picked up as the ball.
    SUN: '#FFE066',
    SUN_GLOW: 'rgba(255, 224, 128, 0.30)',
    CLOUD: 'rgba(255, 255, 255, 0.85)',
    HILL_FAR: '#8ED6A0',
    HILL_NEAR: '#63BE7B',
    GROUND: '#7ED957',
    GROUND_EDGE: '#4E9E38',
    // Both small r-b, well clear of IS_BALL regardless of green — dark
    // enough to read as buried dirt and rock rather than anything else
    // drawn here.
    GROUND_STRATA: '#4A3222',
    GROUND_ROCK: '#8B7D6B',
    // Two flowers plus plain white. FLOWER_C's r-b clears 60 on its own,
    // but the same second-clause check every warm colour here gets (green
    // sits far enough above blue) keeps it clear of IS_BALL, the same
    // reasoning FLAG and SUN already rely on.
    FLOWER_A: '#FFFFFF',
    FLOWER_B: '#FFD3E0',
    FLOWER_C: '#FFF3B0',
    // Both blue-dominant — r-b is strongly negative for each, nowhere near
    // IS_BALL regardless of green.
    WATER: '#2E9CCA',
    WATER_RIPPLE: '#BFE9F5',
    // Wood gives way; stone never does. A crate gives way by sliding and a
    // plank wall by breaking, and both are drawn in this wood. The level's
    // boundary walls are boxes too, and they used to be drawn in exactly this
    // wood, which made the rule a lie the moment crates became pushable — so
    // the walls have their own stone colours below.
    CRATE: '#C98A4B',
    CRATE_LINE: '#9C6631',
    WALL: '#9AA7B0',
    WALL_EDGE: '#78868F',
    PLATFORM: '#B0BEC5',
    PLATFORM_EDGE: '#78909C',
    // Bright and unlike anything else drawn, on purpose: the pad is a new
    // idea and should not be mistaken for a stone step or a crate at a
    // glance. The posts stay stone-grey — matching this game's existing
    // colour language that grey means fixed and immovable — since the pad
    // as a whole cannot be pushed or climbed, only bounced off.
    BOUNCE_PAD: '#FF9F1C',
    BOUNCE_POST: '#9E9E9E',
    // The switch plate: dark and raised, unlike ordinary ground, so "put
    // something here" is legible without a word — the same way wood-vs-
    // stone already is. The gate is drawn in the same stone family a wall
    // already uses (WALL/WALL_EDGE), on purpose: it isn't pushable, so it
    // must never read as wood.
    SWITCH_PLATE: '#5E6B73',
    SWITCH_PLATE_EDGE: '#3E474D',
    // One colour per sender, in the order a level lists them, so a lamp on a
    // door matches the button that lights it. Checked against IS_BALL in
    // tests/browser/_helpers.mjs: the blue, purple and green have r < b, and
    // the yellow's green channel is far too high — none can be taken for the
    // ball. Told apart by lightness as well as hue.
    WIRE: ['#2F80ED', '#F2C94C', '#9B51E0', '#27AE60'],
    LAMP_OFF: '#4A5358',
    RING_TRACK: '#E8EDF0',
    // A stone-family grey, distinct from CRATE's wood — the beam itself
    // cannot be pushed, only ridden or weighed down by a crate, so it must
    // never read as pushable the way the gate already doesn't.
    BEAM: '#8D99A6',
    BEAM_PIVOT: '#6B7680',
    BALL: '#E8402A',
    BALL_LIGHT: '#FF8A72',
    BALL_MARK: '#A32615',
    FLAG_POLE: '#EFEFEF',
    FLAG: '#FFC93C',
    // Green, not red. The browser suites find the ball by being the only
    // thing on screen of the ball's hue, so a red flag would be picked up as
    // a second ball and every position they measure would be the average of
    // the two.
    CHECK_OFF: '#9AA7B0',
    CHECK_ON: '#41C98A',
    // Steel, and checked by hand against IS_BALL in the browser helpers: it
    // is bluer than it is red, so it can never be mistaken for the hero.
    SPIKE: '#B9C4CC',
    SPIKE_EDGE: '#7C8B95',
    // Violet, not red or pink: r-b is negative for all three of these, so
    // none of them can ever be picked up as the ball by IS_BALL in
    // tests/browser/_helpers.mjs, the same reasoning FLAG and the results
    // panel's colours already follow.
    ENEMY: '#8B5FBF',
    ENEMY_EDGE: '#5E3D8A',
    ENEMY_EYE: '#2A1B40',
    POPPER_ARC: '#FFFFFF',   // the aimed popper's dotted aim arc; drawn at reduced alpha
    POPPER_ARC_EDGE: '#2A1B40', // each dot's dark rim, so white dots still show on the pale SKY_LOW
    // The charger's own body, so it never reads as a walker. It is the one
    // enemy whose stomp rule is conditional — safe only while dazed — and
    // level twelve puts it beside a shell and a popper. Blue: red minus blue
    // is deeply negative, so it can never be picked up as the ball by
    // IS_BALL in tests/browser/_helpers.mjs, the same reasoning ENEMY, FLAG
    // and the results panel already follow. Darker than the sky, and it is
    // only ever seen against grass.
    CHARGER_BODY: '#2E6BC6',
    CHARGER_EDGE: '#1B4380',
    // A popped charger's debris: its own shade, NOT CHARGER_BODY. The browser
    // suite finds a charger by counting CHARGER_BODY pixels, and debris drawn
    // in it would be counted as charger while it flew.
    CHARGER_POP: '#7FA8E0',
    CHARGER_POP_EDGE: '#4F78B0',
    // The charger's dust and dazed stars. Neither can read as the ball to
    // IS_BALL in tests/browser/_helpers.mjs: the dust's red is only 41 above
    // its blue (the test needs 60), and the stars' green is far above their
    // blue, not barely above it.
    CHARGER_DUST: '#D9CBB0',
    CHARGER_STAR: '#FFD84A',
    // The shell: its own colours, like the charger, because its rules differ
    // and the browser suite counts SHELL_BODY to find it.
    SHELL_BODY: '#2FA37A',
    SHELL_EDGE: '#1C6B4F',
    SHELL_SHINE: '#B8F0D8',
    SHELL_POP: '#8FD9B9',
    SHELL_POP_EDGE: '#4F9F7F',
    // Levels 16-20. Every one checked against IS_BALL in
    // tests/browser/_helpers.mjs (red minus blue over 60 AND green barely above
    // blue): the greys and blues are bluer than they are red; the amber,
    // yellow and peach have green far above blue, so the second clause fails.
    BELT: '#46505A',
    BELT_EDGE: '#2B3238',
    BELT_ARROW: '#F2C94C',
    BELT_ROLLER: '#9AA7B0',
    CRUMBLE: '#D9A066',      // paler wood than a crate, with cracks
    CRUMBLE_LINE: '#9C6631',
    FAN_GRATE: '#5E6B73',
    FAN_BLADE: '#B0BEC5',
    FAN_AIR: 'rgba(255, 255, 255, 0.55)',
    FLIER_BODY: '#F2A93B',
    FLIER_EDGE: '#9C6A1E',
    FLIER_STRIPE: '#5A3E12',
    FLIER_WING: 'rgba(255, 255, 255, 0.75)',
    FLIER_POP: '#F7CD86',
    FLIER_POP_EDGE: '#B88A3E',
    // The dusk sky some of levels 16-20 are played under (`theme: 'dusk'`).
    DUSK_TOP: '#3F5FA8',
    DUSK_LOW: '#FFD8A8',
    DUSK_SUN: '#FFC98B',
    DUSK_HILL_FARTHEST: '#A9B8D6',
    DUSK_HILL_FAR: '#6F9F8A',
    DUSK_HILL_NEAR: '#4F8F64',
    ICE: '#CDEBFA',
    ICE_EDGE: '#7FB6D6',
    ICE_SHINE: 'rgba(255, 255, 255, 0.9)',
    WIND: 'rgba(255, 255, 255, 0.7)',
    LEAF: '#7CC36A',
    LEAF_EDGE: '#4F8F3E',
    PORTAL_A: '#3FD3E0',     // the first pair of rings: teal
    PORTAL_B: '#A57BF2',     // the second: violet
    PORTAL_C: '#F2D14B',     // the third: gold
    PORTAL_CORE: 'rgba(20, 30, 70, 0.75)',
    BOSS: '#5B3E9E',
    BOSS_EDGE: '#2E1F5A',
    BOSS_BELLY: '#8E79C9',
    BOSS_HORN: '#E8D9A8',
    BOSS_EYE: '#FFD23F',
    BOSS_SHIELD: 'rgba(130, 200, 255, 0.45)',
    BOSS_SOFT: '#7FE3B0',    // the soft spot on its back, once its lamps are lit
    BOSS_POP: '#B8A3F0',
    BOSS_POP_EDGE: '#5B3E9E',
    BOSS_GLOW: '160, 120, 255',  // r, g, b of the glow round it
    // The Storm King (level forty): frost blue, a gold crown.
    KING: '#2F6FA8',
    KING_EDGE: '#13304F',
    KING_BELLY: '#8FC3E8',
    KING_HORN: '#F4EBD0',
    KING_EYE: '#FFE066',
    KING_SHIELD: 'rgba(200, 160, 255, 0.45)',
    KING_SOFT: '#9BF0C4',
    KING_POP: '#A9D6F5',
    KING_POP_EDGE: '#2F6FA8',
    KING_GLOW: '120, 200, 255',
    KING_CROWN: '#F2B632',
    STONE: '#8C8F99',
    STONE_EDGE: '#4F525C',
    SHADOW: 'rgba(20, 20, 40, 0.35)',
    WAVE: 'rgba(170, 150, 255, 0.85)',
    WAVE_EDGE: '#5B3E9E',
    // The storm the boss's level is played under (`theme: 'storm'`).
    STORM_TOP: '#1D1840',
    STORM_LOW: '#5A4F8C',
    STORM_SUN: '#E6E9F5',   // a pale moon
    STORM_HILL_FARTHEST: '#3D3770',
    STORM_HILL_FAR: '#35505E',
    STORM_HILL_NEAR: '#2F5A49',
    // Icicles, star orbs and geysers (levels thirty-one to thirty-three).
    ICICLE: '#DDF3FF',
    ICICLE_EDGE: '#7FB6D6',
    ICICLE_SHINE: 'rgba(255, 255, 255, 0.95)',
    ROCK_ROOF: '#6F7C8C',      // the rock ceiling icicles hang from
    ROCK_ROOF_EDGE: '#465261',
    ORB: '#FFF3A8',
    ORB_EDGE: '#E8B923',
    ORB_GLOW: 'rgba(255, 236, 140, 0.35)',
    ORB_SPARK: '#FFF7CF',
    GEYSER: 'rgba(200, 240, 255, 0.75)',
    GEYSER_EDGE: '#5E8FA8',
    GEYSER_VENT: '#4A5560',
    // Three skies, one per level (`theme`): frost (31), night (32), ember (33).
    // Every colour checked against IS_BALL: none is red minus blue over 60
    // with green barely above blue. The ember ones are yellow-orange, with
    // green well above blue, for that reason.
    FROST_TOP: '#7FA7D9',
    FROST_LOW: '#DCEBF7',
    FROST_SUN: '#FFFFFF',
    FROST_HILL_FARTHEST: '#B9CBE3',
    FROST_HILL_FAR: '#9DB7D4',
    FROST_HILL_NEAR: '#E4EEF7',
    FROST_GROUND: '#EEF5FB',
    FROST_GROUND_EDGE: '#A9C6DD',
    SNOW: 'rgba(255, 255, 255, 0.9)',
    AURORA_A: 'rgba(110, 240, 190, 0.30)',
    AURORA_B: 'rgba(150, 130, 255, 0.25)',
    NIGHT_TOP: '#0A1230',
    NIGHT_LOW: '#22346B',
    NIGHT_SUN: '#F4F1DC',    // a moon
    NIGHT_HILL_FARTHEST: '#1C2A55',
    NIGHT_HILL_FAR: '#1A3A4A',
    NIGHT_HILL_NEAR: '#1F4A3A',
    STAR: '#FFFFFF',
    NIGHT_CLOUD: '#33477A',
    NIGHT_GROUND: '#3E7A52',
    NIGHT_GROUND_EDGE: '#2A5638',
    EMBER_CLOUD: '#E9C2A6',
    FIREFLY: 'rgba(220, 255, 140, 0.95)',
    FIREFLY_GLOW: 'rgba(220, 255, 140, 0.25)',
    EMBER_TOP: '#3B1F5C',
    EMBER_LOW: '#F2A65A',
    EMBER_SUN: '#FFD27A',
    EMBER_HILL_FARTHEST: '#6B3F6E',
    EMBER_HILL_FAR: '#4E3352',
    EMBER_HILL_NEAR: '#2E2A3E',
    EMBER_GROUND: '#D9A35E',
    EMBER_GROUND_EDGE: '#9C6E3A',
    SPARK: 'rgba(255, 214, 120, 0.9)',
    // Winter and the weather that changes along a level (35-38). Checked
    // against IS_BALL like the skies above: blues and greys are bluer than
    // they are red; the autumn oranges and the leaves have green well above
    // blue.
    AUTUMN_TOP: '#7C93B5',
    AUTUMN_LOW: '#E9D9BE',
    AUTUMN_SUN: '#FFE3A1',
    AUTUMN_HILL_FARTHEST: '#B7AFA0',
    AUTUMN_HILL_FAR: '#C9944A',
    AUTUMN_HILL_NEAR: '#A7843A',
    AUTUMN_GROUND: '#8FA04E',
    AUTUMN_GROUND_EDGE: '#5F7034',
    AUTUMN_CLOUD: '#EFE8DC',
    LEAF_A: '#E8A23A',
    LEAF_B: '#D8B640',
    LEAF_C: '#B8862E',
    RAIN_TOP: '#55657E',
    RAIN_LOW: '#A9B5C4',
    RAIN_SUN: '#D7DEE8',
    RAIN_HILL_FARTHEST: '#8994A6',
    RAIN_HILL_FAR: '#6E8A86',
    RAIN_HILL_NEAR: '#5D7F62',
    RAIN_CLOUD: '#8E9AAC',
    RAIN: 'rgba(205, 220, 240, 0.55)',
    BLIZZARD_TOP: '#8C9BB0',
    BLIZZARD_LOW: '#E3E9F0',
    BLIZZARD_SUN: '#F2F5FA',
    BLIZZARD_HILL_FARTHEST: '#C8D2DE',
    BLIZZARD_HILL_FAR: '#B4C2D2',
    BLIZZARD_HILL_NEAR: '#DCE5EE',
    BLIZZARD_CLOUD: '#CDD6E2',
    BLIZZARD_HAZE: 'rgba(235, 242, 250, 0.22)',
    SPRING_TOP: '#5FA8E8',
    SPRING_LOW: '#D6F0FF',
    SPRING_GROUND: '#7CC25E',
    SPRING_GROUND_EDGE: '#4E8F3A',
    PETAL: 'rgba(255, 236, 246, 0.9)',
    DRIFT: '#F4F8FC',
    DRIFT_EDGE: '#B9CFE2',
    DRIFT_SHADE: 'rgba(160, 190, 220, 0.45)',
    SNOWBALL: '#F7FAFD',
    SNOWBALL_EDGE: '#9DB8D0',
    SNOWBALL_SHADE: 'rgba(150, 180, 210, 0.5)',
    THIN_ICE: 'rgba(205, 235, 250, 0.85)',
    THIN_ICE_EDGE: '#8EC0DC',
    THIN_ICE_CRACK: 'rgba(255, 255, 255, 0.95)',
    DIM: '#0B1E2A',      // what the screen dims towards during a deflate
    // The results panel. Every one of these was checked by hand against
    // IS_BALL in tests/browser/_helpers.mjs, which calls a pixel the ball when
    // red minus blue exceeds 60 AND green is barely above blue. Both greys are
    // BLUER than they are red, so they fail the first clause outright; the
    // panel itself is white, where red and blue are equal, and blending white
    // over anything only moves a colour towards that equality. The star is the
    // one that needed the arithmetic: 255-60 is 195, which passes the first
    // clause, but (201-60)*4 is 564 and that is not less than 195, so it fails
    // the second. It is a warm yellow, not a red — the same reasoning that
    // already lets FLAG be this exact colour.
    PANEL: 'rgba(255,255,255,0.94)',
    PANEL_EDGE: '#78868F',
    PANEL_INK: '#33444F',
    STAR_ON: '#FFC93C',
    STAR_OFF: '#D8DEE2',
    BUTTON: 'rgba(255,255,255,0.30)',
    BUTTON_HELD: 'rgba(255,255,255,0.58)',
    BUTTON_MARK: '#FFFFFF',
    // The corner buttons sit on pale sky, sometimes over the sun, where the
    // controls' white-on-translucent-white would nearly vanish. A dark
    // translucent disc instead, so a white picture reads on both — and still
    // see-through enough that the ball shows if it ever passes behind. Checked
    // by hand against IS_BALL in tests/browser/_helpers.mjs, blended at 0.42
    // over sky, sun and ground: the disc is blue-dominant (r - b is negative),
    // so it cannot be taken for the ball however it is blended.
    CORNER: 'rgba(20, 40, 60, 0.42)',
    CORNER_MARK: '#FFFFFF',
  },
};
