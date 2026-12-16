# Pushkar Ball

A rolling ball you push around a hilly landscape: momentum you have to manage,
slopes that read as slopes, a jump that forgives a late thumb, platforms that
slide back and forth on a schedule you can learn, and wooden crates you can
shove around to reach places the jump alone will not. No violence, nothing
scary, and almost no words on the screen.

**Play:** https://tauruskin.github.io/taras-town/games/pushkar-ball/ (or tap
its tile from the hub at https://tauruskin.github.io/taras-town/)

It is an original game. It takes its feel from the Red Ball games and nothing
else from them — no artwork, no names, no level layouts.

---

## What is here, and what is not

**Forty levels**, chosen from a level-select screen rather than played
in a fixed order: level one is always open, and finishing a level opens the
next one. A tile shows its level's number, a star once it is finished, three
small stars for the best run so far, a highlight
on the one open tile not yet finished, and an unresponsive padlock on anything
still locked. Progress — which levels are open, which are finished — is saved
on the device, and a private-mode browser, or any storage that refuses to
save, gets a playable game with no memory rather than an error.

Falling down a hole with hearts left sends the ball back to its level's last
checkpoint — the start of the level, if none has been reached yet — and costs
nothing else: no screen to dismiss, no wait. Losing all three hearts starts
the level over: the ball goes back to the very start with its hearts
refilled, the checkpoints are forgotten, and the level is rebuilt as it was
authored, crates, planks, enemies, the clock and this try's score included.
Either way the ball blinks for `HEALTH.RESPAWN_SAFE` seconds where it
arrives, and nothing can hurt it in that time. (For a while in December 2026
a run-out sent the ball to its last checkpoint instead; Oleksandr asked for
the full restart back.)

**A score on every level.** The number at the top counts up as enemies are
popped; at the flag the panel shows the level's score and up to three stars:
one for finishing, one for finishing within the level's par time, and one for
not losing a heart. The score is `SCORE.FINISH`, plus `SCORE.POP` for each
enemy popped (each counts once), plus `SCORE.PER_SECOND` for each whole second
under par, plus `SCORE.CAREFUL` less `SCORE.CAREFUL_LOSS` per heart lost. The
best score and stars per level are saved beside the progress
(`pushkar-ball-best`), and are only ever raised. That is the
hub's rule rather than a design flourish — where a game can be failed, failing
has to be harmless and instantly undone.

Deliberately absent, and not to be built ahead of time: gems, and sound of any
kind. Every number in `js/config.js` is a guess until somebody has played it
with a thumb, and anything built on top of those numbers before that happens
is work thrown away. The original plan is in
[`docs/superpowers/specs/2026-09-08-pushkar-ball-design.md`](../../docs/superpowers/specs/2026-09-08-pushkar-ball-design.md);
level select and the corner buttons were added later and are documented in
[`docs/superpowers/specs/2026-09-15-level-select-and-corner-buttons-design.md`](../../docs/superpowers/specs/2026-09-15-level-select-and-corner-buttons-design.md),
the wiring of levels 8 and 9 in
[`docs/superpowers/specs/2026-09-18-wiring-buttons-timers-bridges-design.md`](../../docs/superpowers/specs/2026-09-18-wiring-buttons-timers-bridges-design.md),
the charger of levels 10 and 11 in
[`docs/superpowers/specs/2026-09-18-charger-enemy-state-machines-design.md`](../../docs/superpowers/specs/2026-09-18-charger-enemy-state-machines-design.md),
and the shell and the aimed popper of levels 12 to 15 in
[`docs/superpowers/specs/2026-10-05-shell-aimed-popper-design.md`](../../docs/superpowers/specs/2026-10-05-shell-aimed-popper-design.md).

## How it's built

Plain HTML, CSS and JavaScript ES modules. No framework, no build step, no
dependencies. **The files in this repository are exactly the files that get
served.**

Nothing is loaded from another website, and **there are no image files and no
audio files at all** — every hill, crate, flag and the ball itself is drawn
with shapes by the code, and when this game gets sound it will be synthesised
in code. Nothing leaves the device: no accounts, no analytics, no third-party
requests, and this game has no network code in it whatsoever.

## Running it on your own computer

From the **repository root**, not from this folder:

```
python -m http.server 8778
```

Then open <http://127.0.0.1:8778/games/pushkar-ball/index.html>.

Serving from the root matters, and so does the fact that every path in the
game is relative. GitHub Pages serves this site from a sub-folder, so a leading
`/` on any path silently looks at the top of the whole site instead and the
file is quietly not there.

## Controls

Touch first, because the hub is a phone app:

| Where | What |
|---|---|
| Bottom left, two round buttons | roll left, roll right |
| Bottom right, the big one | jump |
| Top right, two small round buttons | restart the level (curved arrow), level select (grid) |

Every one is a picture, never a word. A keyboard works at the same time and
neither disables the other, so a phone with a keyboard attached does not have
to choose: **←/→ or A/D** to roll, **space, ↑ or W** to jump.

The results panel that appears on finishing a level carries the same two
pictures: a curved arrow to play the level again, and a grid to level select.
Level select itself has the house, top-left, back to the hub of all games.

**Every button's position comes from `js/ui.js`**, and `js/config.js`'s `UI`
block holds its size. Nothing else may decide where a button is, and no test
may ever contain a button coordinate — see `tests/README.md` for what happens
when one does.

## The modules

| File | What it does | Touches the DOM? |
|---|---|---|
| `js/config.js` | every tunable number and colour | never |
| `js/physics.js` | segments, the broad-phase grid, circle-vs-segment resolution, the step, and the two box questions a crate asks | never |
| `js/levels.js` | the level data, the loader that expands it, moving platforms, crates, belts, crumbling planks and fans | never |
| `js/enemies.js` | walker, roller, popper (fixed or aimed), charger, shell and flier; the state-machine shape every new enemy is written in | update never; drawing on a canvas handed in |
| `js/circuits.js` | wiring: plates, buttons, timers, the AND/NOT needs, and the drawing of lamps, wires and bridges | canvas only, handed in |
| `js/player.js` | the ball: acceleration, friction, jump, coyote time, buffering, spin, pushing, respawning | never |
| `js/camera.js` | follow with lookahead and a vertical deadzone, clamped to the level | never |
| `js/ui.js` | where every on-screen button is, and what it looks like | canvas only |
| `js/input.js` | the on-screen buttons and the keyboard, as one thing | yes |
| `js/save.js` | which levels are open and finished, in `localStorage` under `pushkar-ball-save`; the storage is handed in, and every failure gives a fresh game | never |
| `js/weather.js` | the themed skies' effects: aurora, stars and shooting stars, fireflies, snow and rising sparks | canvas only, handed in |
| `js/main.js` | canvas sizing, the loop, and the drawing of the world | yes |

**The modules marked "never" must stay that way.** They must not touch
`document`, `window`, `Image` or `Audio`, at import time or in their update
paths. This is not tidiness — it is the whole reason the simulation can be
imported straight into Node and tested exactly, in a couple of seconds, with
no browser anywhere. Drawing belongs to the caller.

`js/main.js` holds the loop and the drawing and nothing else. Taras Town's
`main.js` reached 1800 lines by becoming the place anything went when it had no
obvious home. That is a cost being paid over there, not a pattern to copy: HUD
drawing belongs in `ui.js`, and an entity's update and drawing belong with the
entity.

## How the physics works

**Everything solid is a line segment.** A box is four segments, a slope is one,
a bowl is a polyline of several. There is no other kind of collider. That one
decision is what makes a rolling ball worth having: a grid of tiles is simpler
to write and has no honest slopes, and slopes are the entire point of a ball.

**A segment's normal comes from its winding order**, never from a hand-written
number: the normal is the left-hand perpendicular of `a → b`, and *only that
side is solid*. So ground polylines are **authored left to right**, which puts
their solid side up. Author one right to left and you get ground you fall
straight through, which is the one likely mistake — so the loader marks
polyline segments and the `levels` test suite fails on any whose normal does
not point upward.

**Screen coordinates throughout: y increases downward.** Gravity is positive,
and an upward-facing normal has `ny < 0`. Getting that backwards is the easiest
way to lose an hour in here.

**The step is a fixed 1/120 s**, driven by an accumulator fed from
`requestAnimationFrame`, with the frame delta clamped so a backgrounded tab
cannot hand back one enormous jump and fast-forward the ball through the floor.
Fixed-step is why the physics is identical on a 60Hz phone and a 144Hz monitor,
why a whole family of bugs where jump height depends on frame rate cannot
happen, and — because it makes the simulation deterministic — why Node can
test it at all. A step that would move the ball more than half its radius is
subdivided; at the tuned speeds that never fires, and it is the difference
between a fast ball and a ball that tunnels.

**Being on the ground is derived, never declared.** The terrain does not set a
flag. Resolution returns the contacts it made, and if any of them had a normal
pointing mostly up the ball is grounded and its coyote timer resets. That is
what makes jumping off a slope, off a crate, off a moving platform and out of a
bowl all work without a single special case for any of them.

Two smaller things that exist because of specific bugs: below `REST_EPS` an
impact is absorbed rather than bounced back, or a resting ball jitters for ever
and never reads as grounded twice running, which makes jumping fail at random;
and resolution runs twice per sub-step, because two segments meeting at a
corner each push the ball out and the second can undo part of the first.

## The forgiveness in the jump

Three things nobody notices when they work and everybody feels when they do
not, all in `js/player.js`:

- **Coyote time** — a jump still works for `COYOTE` seconds after the ball has
  left the ground, so running off an edge and jumping does what you meant.
- **Jump buffering** — a press up to `BUFFER` seconds *before* landing fires on
  landing, so an early thumb is not simply ignored.
- **Moving platforms carry you** — while grounded on one, the platform's
  movement is added to the ball's position, and its velocity is added to the
  ball's on jump. Without that second half, jumping off a moving platform feels
  broken in a way players notice and cannot name.

Jump is a **consumed press**, not a held button. Held would bounce the ball off
anything it touched, for ever.

## Crates

**Wood gives way; stone never does.** That rule holds everywhere with no
exceptions, which is the only way a child is going to learn it — there is no
text to explain it and there is not going to be any. A crate gives way by
sliding. A plank wall — upright boards with daylight between them — gives way
by breaking, when the ball rolls into it at `BREAKABLE.SPEED`; a slower knock
rattles and cracks it, and once broken it stays broken for the rest of the
level. The level's boundary walls are boxes in the data exactly like a crate
is, and they used to be drawn in the same wood; they are stone now, because
the day crates started moving, that shared colour became a picture telling a
child to keep shoving at something that will never give.

A crate is deliberately **not** a general rigid body. It moves sideways only
when something pushes it, and downwards only by falling straight onto whatever
is under it. It cannot tumble, spin, or slide off on its own. That is a
restriction worth having rather than a shortcut: the one genuinely bad thing a
crate could do is end up somewhere that makes the level impossible, and a crate
that only ever goes where it is pushed cannot manage that by itself.

The rest of what keeps a crate safe:

- **It cannot be pushed into anything.** A move that would end with the crate
  inside a wall, another crate or the ground is refused outright. The ball
  pushing it has no idea what is on the far side, so this is the only thing
  between a child and a crate shoved out through the level's boundary.
- **A small rise lifts it instead of stopping it** (`CRATE.STEP_UP`), so a
  crate can be walked up the foot of a slope but is still stopped dead by
  anything wall-shaped.
- **A crate pushed into a hole comes back**, to exactly where the level put it.
  A crate with nothing under it falls for ever, and "gone for ever" would one
  day mean a level a child has permanently broken with no way to undo it.
- **It slides at its own speed** (`CRATE.PUSH_SPEED`, 150) rather than the
  ball's (420), which is what makes it feel heavy, and the ball is held to that
  speed while pushing.
- **Standing on one does not push it.** A push has to be a side-on contact
  (`CRATE.PUSH_NX`) *and* in the direction the player is asking for. Without
  the first, the ball shoves the crate along while sitting on top of it, which
  looks like the crate is haunted.

**A crate is something the ball stands on, which makes it a carrier exactly
like a moving platform, and it has to answer the same four questions:** `dx`,
`dy`, `vx`, `vy`. This is not tidiness. `player.js` adds `platform.dx` to the
ball's position without asking whether it exists, so a crate without a `dx`
made that `undefined`, the ball's position became `NaN` on the first frame it
stood on a crate, and the ball vanished from the level with nothing logged
anywhere. Anything new that can be stood on owes the same four.

Nothing in level one *needs* a crate — there is no spot in it a jump cannot
already reach, and the crates are there so the mechanic is in a child's hands
from the first level. A level built around a crate belongs with phase 2's level
design. That a crate can genuinely reach the unreachable is proved in
`tests/offline/crates.mjs`, on a level built for it, with a ledge placed higher
than `JUMP_V² / 2·GRAVITY` so the jump provably cannot clear it from the floor.

## Wiring

Levels 8 and 9 are built from **senders** that drive **receivers**, all in
`js/circuits.js`. A *plate* is level six's switch: on while something heavy
rests on it, which today means a crate and never the ball. A *button* is a
cap on one side of a short stone post: anything that hits the capped side
presses it, and it stays pressed. A *timer* is a button with a ring round the
cap that drains over `time` seconds and then lets go. The one sentence a child
can learn from those, with no text to help: *heavy things hold plates down;
anything that hits a button presses it.* A gate slides up and a bridge slides
out across a gap while powered, and each lists what it `needs` — every id on,
and an id written `!id` off. AND and NOT, nothing more.

Every sender has a lamp in its own colour, and every receiver has one lamp per
input on a thin signal pole planted in the ground; an inverted input's lamp is
a **ring**, lit while its sender is *off*. The rule is the same everywhere:
*light every lamp on the door.* A sheathed wire runs from each sender to each
receiver it drives and lights with it, so before pressing anything the player
can see what it will do. The pole does not move: a gate's lamps used to ride up
with the gate, straight into the corner buttons. Because the camera keeps the
ball in the middle, a phone shows only about 480 units ahead, and a sender can
be up to `CIRCUIT.SEE` (900) from what it drives — so when something the
player did opens a door or a bridge within that distance, the camera leans to
show it for `CAMERA.REVEAL_TIME` and eases back, never letting the ball within
`REVEAL_MARGIN` of the edge. Only an opening: a timer running out behind the
player shuts its door without dragging the camera back.

The rules that keep it fair. **A hit is the moment of touching**, not the
touching, or a ball parked against a timer would hold its door open for ever;
resting on top of a post presses nothing. **A respawn resets buttons and
timers**, which is only safe because no checkpoint sits between a sender and
what it drives, and a sender is within `CIRCUIT.SEE` of its receivers —
`levels.mjs` enforces both. **A gate never closes onto the ball, a crate or
any enemy that `blocks`** (a charger, a shell) under its closed footprint; it
holds and finishes closing once they have moved, and since it asks only about
those, `levels.mjs` forbids spikes, walker patrols and roller ranges under any
gate, and the range of anything that blocks — a gate hanging open over one
looks just as broken as one closing through it. That check reads `blocks`,
not kind names, so a new kind cannot be forgotten there. **A bridge's top is its only solid part**, it slides
out from under what stands on it rather than carrying it, and it shakes for
its last `CIRCUIT.WARN` second before a timer withdraws it; it still owes
`dx`/`dy`/`vx`/`vy` like every carrier. And **every crate gets a dead-end
check**: level 8 and level 9 each had a way for the ball to get behind a crate
and shove it flush against something, leaving a room that cannot be failed and
cannot be finished. Both were found only by trying to break the room on
purpose, and `finish.mjs` (3g, 3k) now tries. Bad sender or bridge data — a
timer with no time, a plate with no width, a bridge with no width or a
direction that is neither way — throws when the level loads rather than
building a door that can never open. The rest, including what was tried and
thrown away, is in the spec.

## The charger

Levels 10 and 11 add the first enemy that uses the world rather than just
standing in it. It lives in `js/enemies.js` beside the walker, roller and
popper, and like the roller it moves through the real physics, so stone,
gates, crates and slopes stop it with no special case for any of them.

It has five states, and each ends in exactly one way:

- **patrol** — walks its range at `PATROL_SPEED`, turning at either end or
  at anything solid in front, planks included: only a charge breaks wood.
  Ends when the ball is in front of it, on its own level (`LEVEL_TOL`) and
  within `SEE`.
- **wind-up** — stands still, crouches and paws the ground for `WINDUP`
  seconds. That is the warning, and it always comes.
- **charge** — a straight dash at `CHARGE_SPEED`, faster than the ball, so the
  answer is a jump, not a run. A plank wall does not end it: the charge
  breaks the wall and goes on. It ends at the end of its range, or against
  anything else solid — stone, a gate, a button's post, a crate.
- **dazed** — sits still with stars circling it for `DAZED` seconds, one star
  going each third, because a timer the player needs must show its time.
  Then it patrols again.
- **popped** — gone, for `RETURN` seconds at least, and until the ball is out
  of `SEE` of its home. Then it is back at home with a puff, facing the way
  the level first put it.

**Only a dazed charger can be stomped, and only a dazed one is harmless.**
Any other contact costs a heart, a landing from above included; dazed, the
ball can roll straight through it or pop it. `stompable` and `harmless` are
how it tells `stompEnemy` and `hazardKnockDir` so. The lesson is *let it
charge, then stomp*. It always comes back after a pop, everywhere, so no
level that needs a charger as a tool can be left unfinishable by popping it
early.

What it does to the world: a charge breaks plank walls, shoves a crate
`CRATE_SHOVE` on through the crate's own push (so it can never wedge one
inside anything), and presses a button whose capped side it touches — any
touch of the cap presses it, as for the ball, and in practice that touch is
a charge. It holds a plate down **only while dazed** — heavy all the time would let a
patrol open a door by walking over its plate. It reaches the wiring through
fields every enemy may carry, each answering one independent question:
`presses` (does it hit buttons and timers), `heavy` (does it weigh a plate),
`blocks` (will a closing gate refuse to come down on it), plus `grounded`.
`Level.update` puts an enemy that presses or is heavy on the presser list,
marked `buttons: presses`, and one that blocks on the blocker list; a closing
gate therefore never comes down on a charger. A shell is heavy and blocks but
never presses. Every presser carries a `key` and says `buttons` outright, and
`updateSenders` throws on one that does not: two keyless pressers would share
one identity and swallow each other's hits. A sender's `touched` is a set of
those keys, so a hit is *a presser's own* moment of touching — a lob landing
on a timer that a crate already rests against still counts as a hit.

**The charger is written in a small state-machine shape, `enterState` and
`runStates`, and every new enemy is written in it.** An enemy has a `state`,
a `stateT` (seconds in it) and a table of named states, each with an
`update` that returns the next state's name or nothing, and an optional
`enter`. A state changes only on a timer, a distance check or a contact,
never at random, so the same situation plays out the same way every time — which is
what lets a child learn it and Node test it. The popper and the
shell are on it too. Walker and roller predate the shape and are deliberately
left as they are, because their levels were tuned against their exact maths.
One trap in it: `runStates` runs a new state's `update` only on the *next*
step, so anything that must be captured on entering a state is captured in
the state before it — the aimed popper locks its target in `idle`, on the
step it sees the ball.

Level 10 introduces it in a pen with nothing else in it that can hurt: its
first charge ends dazed against the stone step the ball came in over, and a
later one breaks the pen's plank wall. Level 11 uses it twice, each time in
a closed pen under a stone roof the ball crosses without being seen: in room
A a charge breaks planks and presses a button the ball cannot reach, and in
room B the charge ends dazed on a plate, and the door is open for as long as
it sits there. The ball can never get into either pen, so the room's tool can
never be stomped out of the way.

## Stomps and pops

**When a landing ball is over more than one enemy, the stomp wins.**
`stompEnemy` gathers every enemy the ball overlaps, not the first: if any of
them is stompable, every stompable one pops, the ball bounces, and nothing
hurts that step. A hurt beside a stomp is postponed one step rather than
cancelled — if the ball is still touching the awake one next step, that step
hurts as usual (`offline/chargers` 16-18). A popped enemy goes through
`Level.pop(e)`.

**Each kind bursts in its own shade**, from its `popShade`:
`COLOURS.CHARGER_POP` for a charger, `SHELL_POP` for a shell, and the usual
`ENEMY` violet for walkers and poppers. Never the body colour: the browser
suites find a charger or a shell by counting its body colour, and debris in it
would be counted as the enemy while it flew. `levels.mjs` checks every
`SHELL_` and `CHARGER_` colour is unique. A popped charger or shell also waits
for its home to be clear of crates before it comes back, as well as for the
ball to be away.

## The shell

Level data: `{ kind: 'shell', x, y, from, to, dir? }`; numbers in
`CONFIG.ENEMY.SHELL`, every one a guess awaiting a thumb. Levels 12, 14 and 15
use it. It moves through the real physics like the charger, and has three
states:

- **patrol** — walks `[from, to]` at `PATROL_SPEED` (80, slower than the
  charger's 120), turning at either end or at anything solid. Upright it is
  armoured: any touch costs a heart, a landing from above included, and the
  shiny dome is what says so.
- **flipped** — on its back, legs waving, harmless and stompable, for
  `FLIPPED` seconds, then upright again. A crate landing on it falling at
  `FLIP_VY` or faster flips it (one merely resting does not), and so does a
  charging charger, which is dazed as if it had hit stone. A patrolling
  charger only turns at it.
- **popped** — stomped while flipped. It comes back home, upright, after
  `RETURN`, once the ball is `RETURN_CLEAR` from home and no crate is on it.

**A crate flips it by kicking the shell out from under the crate**, not by
sliding the crate off. The shell is not a collider, so a falling crate lands
on the floor through it; moving the shell (`KICK` for `KICK_TIME`, away from
whatever flipped it) through `physics.step` leaves the crate exactly where its
own rules put it and adds no new crate motion needing a dead-end check. A kick
is spent at the edge of the shell's range, and a blocked kick leaves it
flipped under the crate — harmless and not solid, so nothing is trapped.
`levels.mjs` requires every crate in a shell's level to stand taller than a
shell, so a crate's lid can never sit inside one.

**Wiring:** heavy in every state but popped, so freeing a plate under it means
flip, *then* stomp; it blocks gates; it never presses buttons. `levels.mjs`
requires unbroken ground under its whole range, plus its radius each side. A
respawn puts it back home (`reset()`, through `Level.resetEnemies`). The
charger deliberately has no `reset()`.

## The aimed popper

Level data: `{ kind: 'popper', x, y, dir?, range?, flight?, fixed?, period?,
phase? }`. **`fixed: true`** keeps the old timed lob on its clock exactly —
level 2's popper is the only one, and `offline/enemies` pins its lob against
the old closed form. Without `fixed` the popper aims:

- **idle** — waits until the ball is in front of it, within `range` and
  `LEVEL_TOL` of its height. It locks the target on that step, where the ball
  *was*, clamped to `range`, never behind it.
- **aim** — draws a dotted arc to the target for `AIM` (1 s). That is the
  warning, and it always comes.
- **fire** — the lob flies a closed-form parabola (`lobVelocity`, shared with
  the arc's drawing) that reaches the target in exactly the popper's `flight`
  and carries on along the same curve to the first solid thing.
- **reload** — waits `RELOAD`, then looks again.

The lob costs the ball a heart, presses a button or timer it hits (it joins
the presser list under its own key, `lob.shot`, once per shot), and breaks a
plank wall in one hit. It passes through enemies and flips nothing. Steering
it onto a cap the ball cannot reach is the puzzle.

**`range` and `flight` belong to the loaded enemy**, defaulting to
`CONFIG.ENEMY.POPPER`'s `RANGE` and `FLIGHT` (1.1 s), so anything that needs
them asks the enemy, never the config — as for a charger's `see`. A shorter
flight is a lower arc: level 13's room B popper flies 0.72 s so its arc fits
on a phone screen while he waits under it. `levels.mjs` fails any aimed popper
whose reach covers a checkpoint or the spawn. A respawn puts poppers back to
sleep with nothing in flight.

A lob comes down steeply, so it cannot hit the face of a cap on a post
standing on the floor. A button meant for a lob is mounted high, on a wall or
a bracket facing the popper, and the ball waits at its foot.

## Levels twelve to fifteen

- **12, the shell.** Room A: a shell patrols a pen under the roof he walks
  along, and its weight on the plate holds the door open — time the run.
  Room B: shove a crate down a hole in a corridor's roof onto the shell,
  then drop in through the second hole and stomp it. A crate that misses is
  shoved into a pit at the corridor's closed end and goes home.
- **13, the aimed popper.** Three rooms, each a popper on a perch he comes in
  under from behind: A, it aims where you were; B, stand at the door and its
  lob presses a cap held out on a stone bracket; C, its lob breaks planks
  under a porch roof.
- **14, the shell and the charger.** A warm-up with nothing wired, then a pen
  sealed by a shell on a plate that holds the door shut (`!p`): lure the
  charger, its dash flips the shell, stomp the shell, run for the door before
  the shell comes back.
- **15, mastery.** Room 1: a lob breaks planks that free a crate, which flips
  a shell. Room 2: a charger's dash flips a shell, and the stomp is forced.
  Room 3: the crate holds plate c and a lob starts timer t while the crate
  already touches it — the per-presser `touched` in use.

Each level's header comment in `js/levels.js` has its numbers and where each
came from.

## Levels sixteen to twenty

Four new things, one level each to learn it and a last level with all four.
Levels eighteen to twenty are at dusk (`theme: 'dusk'`, the `DUSK_` colours):
the same world in evening light, so the second half of the game looks new.

- **Belts** (`belts`, `CONFIG.BELT`): a strip of ground that carries whatever
  stands on it, right or left (`speed`, negative for left). A belt is a
  carrier like a moving platform, built before the ground so a belt laid flush
  in a floor wins the tie. Rolling with one is fast; rolling against one is
  slow, and a walker on the far side has to be timed. A jump off a belt does
  not keep the belt's speed when right is held (the ball's top speed caps it),
  so a gap after a belt is a normal gap.
- **Crumbling planks** (`crumbles`, `CONFIG.CRUMBLE`): pale planks that shake
  for `SHAKE` seconds once the ball stands on them, then drop. Keep rolling and
  they hold; stop and they go. A plank comes back `BACK` seconds later once the
  ball is not near it, and every plank comes back at once on a respawn, so a
  plank bridge can never be left broken.
- **Fans** (`fans`, `CONFIG.FAN`): a grate in the floor and a column of air
  `h` tall above it. In the air the ball's fall is eased towards a lift that
  fades out over the top `FADE`, so the ball rises and hovers a little under
  the top. Each fan stands right against the foot of a wall, so holding right
  rides the ball up the wall and over it. The air must reach about 120 above
  the wall's top for the ball to roll off onto it.
- **Fliers** (`kind: 'flier'`, `CONFIG.ENEMY.FLIER`): an angry striped bug that
  floats up and down (or side to side with `axis: 'x'`) on a sine of level
  time. Rolled into, it hurts like any enemy; stomped, it pops and throws the
  ball up much higher than a walker does (`STOMP_BOUNCE`), which is how its
  gaps are crossed — a gap too wide to jump with a flier over it. A popped
  flier comes back after `RETURN` seconds, once the ball is not within
  `RETURN_CLEAR`, so the gap can always be tried again.

- **16, belts.** Belts forwards and backwards, a pad and a wall, spikes and a
  walker.
- **17, crumbling planks.** Plank bridges over pits, a rising stair of wide
  planks, and walkers and spikes between them.
- **18, fans.** Ride the air up a cliff, down into a shaft and out of it, up a
  stair of two fans, and a last one to the flag.
- **19, fliers.** Stomp a flier over a gap, two in a row over a wider one, and
  roll under a high one that floats side to side.
- **20, all together.** A belt into a pad, plank stairs, a fan out of a shaft,
  a flier gap and a backwards belt into a plank bridge.

Players who had finished level fifteen before these were added find level
sixteen open: `save.js` opens the level after the furthest one finished.

## Levels twenty-one to twenty-five

Puzzles: each door asks the player to think about which lamps to light and
in what order, not only to roll and jump. Two new pieces make that possible.

- **Toggles** (`kind: 'toggle'` in `senders`): a post with a cap in a square
  frame. Each new hit flips it, on to off or off to on; holding against it
  does nothing more. A toggle can start on (`on: true`), and a respawn puts it
  back how it started. Because a door can need a toggle *off* (`'!id'`, a ring
  lamp), a lit toggle may be one to put out, or one to leave alone and hop
  over.
- **Switched fans** (`needs` on a fan): a fan with `needs` blows only while
  they are all met, and its blades stand still when it is off. A fan with no
  `needs` is always on, as before.

- **21, toggles.** Three doors: one toggle to light; one to leave off, hopped
  without a touch, and one to light; then two to light, one of them facing
  back. A walker before the flag.
- **22, order matters.** A timer and a toggle behind it open the first door:
  hit the timer first and it runs out before the toggle is set, so the toggle
  comes first. Then a lit toggle to put out and one to light for the bridge,
  and a back-facing toggle for the fan up to the flag.
- **23, three rooms.** Leave one lit toggle alone, put one out and light one;
  light one and put one out from behind for the bridge; then a fan up to a
  ledge, and two toggles up there, one facing away, for the fan to the top.
- **24, relay.** Two timers for one door, a long one and a short one facing
  back: the long one first, the short one last. Then a lit toggle to put out
  and a timer to beat onto the bridge, and a walker on the way home.
- **25, all together.** A timer, a toggle set from behind and a lit one not to
  touch for the door; a back-facing timer and a lit toggle to put out for the
  fan; a walker on the ledge at the top.

Every new level's par is its slowest scripted run times two, because a first
try needs a moment to think. Levels are spaced so a hop over one post lands
between it and the next: a post closer than about 350 after another gets hit
by the landing.

## Levels twenty-six to twenty-eight

Long levels, each about ten thousand units, three checkpoints and a fresh
thing every screen, mixing what came before: belts, bounce pads, plank walls
to smash at full speed, plank stairs over pits, fans out of shafts, bugs to
roll under and bugs to stomp across a gap, walkers, and a switch door or
bridge or two.

- **26, the long road.** A belt into a walker and a plank wall; a door of three
  toggles (light one, put a lit one out, light one from behind); plank stairs,
  a walker and a fan out of a shaft; a timer to beat onto a bridge; a
  backwards belt and a last walker.
- **27, the evening climb.** A belt into a bounce pad up onto a toothed shelf;
  a bug to roll under and one to stomp across a gap; a fan that runs only with
  a lit toggle put out and a back-facing timer lit, up to a ledge with a
  walker; plank stairs, a plank wall and a walker; two toggles for the last
  door and a backwards belt.
- **28, the grand tour.** A walker and a plank wall, teeth and a bug across a
  gap; two timers for one door; plank stairs, a walker and a fan out of a
  shaft; a bug to roll under and a bridge of two toggles; a backwards belt, a
  bounce pad onto a toothed shelf and one last walker.

## Levels twenty-nine and thirty

Level twenty-nine is the longest yet, and level thirty is a boss. They bring
four new things, each in `config.js` under its own name:

- **Ice** (`ICE`): a pale slab the ball grips badly. It is slow to get going
  on and slides a long way when let go, so a stop has to start early.
- **Gusts** (`WIND`): a stretch of air marked by a flag, blowing one way on a
  fixed cycle, then warning (the flag shivers) and going calm. Leaves and
  streaks show it blowing. Rolling into a gust is slow going; rolling with it
  is faster than the ball can go alone. A gust that blows back over a pit is
  crossed in the calm.
- **Portals** (`PORTAL`): two rings of one colour. Roll into one and come out
  of the other; a ring you came out of takes nothing until you have left it.
- **The boss** (`BOSS`): a big horned beast with a crown of lamps. It sleeps
  until the ball passes its wake line, then the door behind the ball shuts and
  it walks, winds up and charges. A charge into a stone block dazes it, and
  only then can it be stomped — and the stomp only counts when every lamp on
  its crown is lit; with one dark it clanks and throws the ball off. Each
  stomp makes it hop and land with a shockwave along the ground, then starts a
  new phase with a new crown to light, a faster charge, stones that fall after
  each crash (their shadows grow first) and a darker sky. The screen shakes and flashes at each blow, and lightning
  forks across the storm sky. The door out opens once it is beaten.

- **29, the long dusk.** About fourteen thousand units: a belt, a walker and a
  bug over a gap; a gust over a pit to wait out; ice with teeth at its end;
  portals through a wall and up onto a ledge; a door of two toggles (light one,
  put the other out from behind); crumbling planks over a gap and a tailwind
  to ride across another; a timer for a fan up to a walker's ledge; a gust
  over ice to cross in the calm; a portal over a backwards belt and a bounce
  pad up to a toothed shelf.
- **30, the storm.** A short storm road (a belt, ice, teeth and a gust over a
  pit), then the arena. Three phases, three crowns to work out: first light
  `a` by the left block; then put `a` out and light `b` by the right block;
  then put `c` out — it sits on a high platform reached only by the fan,
  which runs on `b` — and light `a` again. The par is the scripted run times
  two, as for the puzzles.

## Levels thirty-one to thirty-four

Four more long levels, each at least as long as twenty-nine and each with a
sky of its own. Three new things arrive, each in `config.js` under its own
name, and the skies' effects are drawn by `weather.js`:

- **Icicles** (`ICICLE`): hang from a rock roof too low to jump under. Roll
  under one and it shakes, then drops and shatters; a ball that keeps going is
  past before it lands, a ball that stops loses a heart. A fallen icicle grows
  back once the ball has gone.
- **Star orbs** (`ORB`): glowing stars hung over pits too wide to jump. Touch
  a lit one and it throws the ball up like a second jump and goes dark for a
  moment. A row of them, spaced a throw apart, carries a ball that jumps at
  the edge across.
- **Geysers** (`GEYSER`): vents that bubble, then blow a column of hot air on
  a fixed clock. Standing on one lifts the ball up a cliff; a row of them over
  a pit carries a ball that jumps in just as they blow.

- **31, the frozen road.** Under falling snow and an aurora: an icicle cave on
  ice, a gust over a gap to wait out, crumbling planks, a timer whose door
  shuts on a ball that dawdles under the second cave, a gust behind over a
  wide gap, a timer fan up to a ledge with a third cave, a pad up to a toothed
  shelf and a last stretch of ice in the wind.
- **32, the starry night.** Twinkling stars, shooting stars and fireflies:
  four rows of orbs (two, three, two up onto a high block, two at the end),
  portals through a wall and up to a ledge for a door of two toggles, a bridge
  of two toggles and portals over a pit.
- **33, the ember sunset.** An orange sky with sparks rising: a geyser up a
  cliff, a row of geysers over a deep pit, crumbling planks, a geyser up to a
  toggle's ledge for a door of two toggles, a row of orbs, a staircase of two
  geysers out of step, and a last row over the deepest pit.
- **34, the polar night.** Stars with the aurora over them and snow falling,
  and the three new things together with the old: an icicle cave on ice, orbs,
  a geyser into a high icicle cave, a gust over a wide gap, portals and two
  toggles, a geyser row, a timer race under the last icicles, and three orbs
  to the end.

## Levels thirty-five to thirty-eight: weather that changes, and winter

Four more long levels, each longer than twenty-nine. In these the weather
changes as the ball goes: each level has a list of `skies`, and the sky, the
hills, the ground and the weather fade from one to the next as the camera
travels (`SKIES.FADE`). Five new skies join the old ones: an autumn
afternoon with leaves blowing, rain, a winter's day with snow falling, a
blizzard (white haze and snow driven sideways, harder while a gust blows),
and spring with petals. Three winter things arrive, each in `config.js`:

- **Snowdrifts** (`DRIFT`): deep snow heaped on the ground. A ball rolling in
  it can go no faster than a wade, and loses its speed quickly; a ball hopping
  across keeps it. Under icicles that matters: wade, and they catch you.
- **Snowballs** (`SNOWBALL`): big balls that roll out of a snow heap one
  after another on a fixed clock, along the ground at the ball, and crumble
  at the end of their run. A touch costs a heart; jump them. A new one grows
  out of its heap, so it never appears on top of the ball.
- **Thin ice** (a crumbling plank with `thin: true`): drawn as pale cracked
  ice over the water. It holds a ball rolling over it and gives way under one
  that stops.

- **35, the first snow.** Autumn, then rain over a gust and a plank bridge,
  then the snow starts: the first drift and the first snowballs, a blizzard
  over the gusts and the fan ledge, and a clear frosty evening along ice into
  the wind.
- **36, deep winter.** Snow all the way, a blizzard coming and going: drifts
  and snowballs, an icicle cave on ice, thin ice, a hot spring up a cliff, a
  long drift under icicles to hop through, a faster snowball run, a timer
  door, orbs over a pit and thin ice again.
- **37, the long winter night.** Stars and the aurora with two blizzards
  blowing through: snowballs in the dark, orbs, an icicle cave, a row of hot
  springs over a deep pit, icicles over a drift, thin ice, the fan up to the
  high cave and another snowball run.
- **38, the thaw.** A blizzard with drifts and an icicle cave, a still
  winter's day with snowballs and thin ice, rain over a hot spring, planks, a
  timer door and a row of springs, and the sun coming out on spring at the end.

The level screen has four rows of ten tiles, room for forty levels, and
levels thirty-nine and forty fill it.

## Levels thirty-nine and forty: thinking under the weather

The last two are the longest and the hardest, and both are about working out
an order of switches before trying it. Both keep the three-hearts rule: lose
all three and the level starts again from the beginning.

- **39, the order lock.** Dusk turning to rain, then a starry night, a
  winter's day, a blizzard and the polar lights, three checkpoints along the
  way. Its new room is a door that needs `a` lit, `b` dark and `c` lit, but
  each toggle sits where only a fan can lift the ball, and each fan runs only
  while another toggle is set a certain way: light `a` too early and the fan
  to `b` stops. The way through is one order, found by reading the lamps.
  The rest of the road is the best of twenty-nine, thirty-two, thirty-six and
  thirty-seven, joined end to end.
- **40, the Snow King.** Embers, night, the polar lights, frost and a storm,
  about eighteen thousand units with three checkpoints. On the way: a
  crossroad where the bridge over a pit runs on `b` but the door after it
  wants `b` dark, so `b` has to be put out from the far side. Then the arena
  and the King, a blue boss with a gold crown (`BOSS.KING` in `config.js`):
  five phases, each with its own crown of lamps over four toggles `p`, `q`,
  `r` and `s`, two of them on high ledges that only fans reach, and each fan
  runs only while the toggles below are set a certain way. Every crash from
  the second phase drops more stones, and he walks and charges faster each
  time. A boss level's `tune` names a set in `CONFIG.BOSS` that replaces its
  numbers, so thirty's boss is exactly as it was.

## Levels are data

A level is a plain object; the loader expands it into segments, moving
platforms and the broad-phase grid. Nothing is drawn pixel by pixel and no
geometry is worked out at draw time.

```js
{
  id: 1,
  theme: 'hills',
  bounds: { w: 4800, h: 1080 },
  spawn:  { x: 200, y: 560 },
  goal:   { x: 4660, y: 680 },
  ground: [                                  // polylines, AUTHORED LEFT TO RIGHT
    [[40, 760], [900, 760], [1250, 600]],
  ],
  boxes:     [ { x, y, w, h },                     // scenery: stone, immovable
               { x, y, w, h, movable: true } ],   // a wooden crate
  platforms: [ { x, y, w, h, axis: 'x', dist: 200, period: 4, phase: 0 } ],
  spikes:    [ { x, y, w },                        // SPIKE.H tall
               { x, y, w, h },                     // authored height
               { x, y, w, rise: { period, phase } } ], // rises to SPIKE.RISE_H and back
  breakables:[ { x, y, w, h } ],                   // a plank wall
  senders:   [ { id, kind: 'plate', x, y, w },            // held by a crate
               { id, kind: 'button', x, y, face },         // latched; face 'left' | 'right'
               { id, kind: 'timer', x, y, face, time } ],  // lets go after `time` s
  gates:     [ { x, y, w, h, needs: ['a', '!b'] } ],        // all lamps lit → open
  bridges:   [ { x, y, w, dir, needs } ],                   // slides out across a gap
  enemies:   [ { kind: 'charger', x, y, from, to, dir, see? },
               { kind: 'shell', x, y, from, to, dir },
               { kind: 'popper', x, y, dir, range?, flight? } ], // or fixed: true
}
```

**Moving platforms are a sine of level time**, not integrated velocity. Two
things worth having fall out of that: the level looks identical on every
attempt, so a player learns the timing instead of re-reading it; and a test can
assert where a platform is at time *t* without running the game at all.

**A new level must be appended to `LEVELS`, never inserted in the middle.**
`save.js`'s `unlocked` is a *count* of how many levels from the start are open,
not a set of unlocked ids — it has no idea which level is which, only how far
into the list play has reached. Inserting a level shifts every id after it
down the list, so a player with existing saved progress would find levels
silently relocked or wrongly unlocked the next time they opened the game.

## Changing how it feels

**`js/config.js` is the only file you need to open.** Every number about the
ball, the camera, the hills and the controls is in there, nothing in it imports
anything, and the page just needs reloading. If the roll is too slow, the jump
too floaty or the stop too sudden, that is the file — not `player.js`, and
certainly not a number typed into some other file.

Every screen sees **the same amount of world vertically** (`VIEW_H`), so a
small phone sees a little less horizontally rather than seeing less of the
level. A platformer where the small screen shows less of what is coming is
secretly harder on the small screen, which is not a difficulty anybody chose.

**Where the ball sits on that screen is worked out per screen**, by
`Camera.biasFor`, because the two things that want to decide it disagree.
`CAMERA.GROUND_AT` wants a resting ball's feet a fraction of the way down, so
the horizon looks the same on a phone and a monitor. The thumb buttons want the
ball above them by `GROUND_CLEAR`, and they take a fixed 124 CSS pixels — a
tenth of a tall window, but 44% of a 280px one. The buttons always win, so
`GROUND_AT` is a target honoured where there is room and given up where there
is not: about two fifths of the screen is land on a monitor, closer to a half
on the shortest phone, and `tests/offline/camera.mjs` asserts both halves of
that rule rather than one number that could only be right on one screen.

**A ball on the ground brings the camera to rest** inside the vertical
deadzone, at the same place a settled camera rests. Before, a ball that
climbed out of a dip by less than the deadzone left the camera where the dip
left it, low by the climb, for as long as it stood there — which cut level
13's room B cap off the top of a 740×280 view. Only on the ground, so a jump
still moves the camera not at all. It changes the feel everywhere there are
slopes and steps, and wants a thumb on it.

## Tests

```
node games/pushkar-ball/tests/run.mjs offline
```

That is the one to use while working — no browser, a couple of seconds. See
[`tests/README.md`](tests/README.md) for the rest, and for the two rules that
matter: the browser suites find the ball by it being the only red thing on the
screen, and no test may ever contain a button coordinate.
