# Pushkar Games — working notes for Claude

This repo is a small hub of browser games made for a 6-year-old, picked from a
tile screen at the root. Pure static site: HTML, CSS, vanilla JS (ES modules).
No build step, no package manager, no dependencies. Whatever is in this repo is
exactly what GitHub Pages serves — never introduce a bundler, transpiler, or npm
package.

The hub itself (`index.html`, `css/hub.css`, `js/hub.js`, `manifest.json`,
`sw.js`, `icons/`) is deliberately tiny: it shows tiles and registers the one
service worker for the whole site.

The hub's picker screen was redesigned on Dec 15 2026, at the user's request
("modern and really cool"): an evening sky with stars, a moon and a lit-up
town silhouette, all drawn in CSS and one inline SVG, with the tiles as
glossy, glowing squares. Every tile kept its picture and its colour, because
those are what Taras finds his game by; only the frame around them changed.
One CSS variable, `--tile` in `css/hub.css`, sizes every tile. Four tiles fit
across 568x320 and 740x280; a fifth needs that checked again. The same day
the town game's on-screen name went back from «Місто пригод» to **Taras
Town**, on the hub tile and on the game's own opening screen. The stylesheet link
in `index.html` carries a `?v=` number: bump it whenever `css/hub.css`
changes, or phones can show the old styles for up to ten minutes. Never give
a scenery class the same name as a tile's game class (`.town`, `.ball`,
`.lumo`, `.fun`): the skyline was first called `.town` and pulled the Taras
Town tile out of the row on top of Lumo's.

Later that day, also at the user's request, the opening screens of Taras Town
(every start panel) and Pushkar Ball (opening panel and level select) were
given the same evening sky, and the home-screen icon was redrawn to match:
the hub's sky and town with the four game tiles in a square. Each game's
scenery is a `.sky` element placed first inside its screen, with
`pointer-events: none`; it is never a `.panel`, because Taras Town's panel
switching and its browser tests look for `.panel`. No button changed its id,
picture or size, and Pushkar Ball's level grid kept every size its clearance
comment depends on. Both games' stylesheet links now carry `?v=` as well; bump
it whenever that game's `css/style.css` changes. The icon's source is the one
inline SVG in `games/taras-town/tools/icon.html`; the Dec 2026 PNGs were
rendered from that SVG with cairosvg, and `tools/make-icons.mjs` still works.

There are **four games**, each living entirely in its own folder, sharing
nothing but the hub:

- **Taras Town** — `games/taras-town/`. An open-world town. Documented in
  `games/taras-town/README.md`, its tests in
  `games/taras-town/tests/README.md`.
- **Pushkar Ball** — `games/pushkar-ball/`. A rolling-ball platformer.
  Documented in `games/pushkar-ball/README.md`, its tests in
  `games/pushkar-ball/tests/README.md`.
- **Lumo** — `games/lumo/`. A rolling-ball platformer in four worlds, added
  Dec 2026 at the user's request as a finished game: two files, `core.js`
  (no DOM) and `index.html`. Documented in `games/lumo/README.md`. It has no
  test suite in this repo yet. It was made in Ukrainian, English and Polish
  with a written story and words on its menus, and it has a boss per world,
  so it does not follow "almost no text" above. The user granted it a named
  exception for that on Dec 14 2026; see the rule itself below.
- **Family Fun** — `games/family-fun/`. A party game for the family around
  one phone, added Dec 2026 at the user's request: explain a word, act it out
  or draw it (teams, a timer, points), and three memory games (pairs, repeat
  the lights, what changed), each with three levels. Three files: `words.js`
  (the cards in Ukrainian, English and Polish), `core.js` (the rules, no DOM)
  and `index.html`. Documented in `games/family-fun/README.md`; its rules and
  word lists are tested by `node games/family-fun/tests/core.mjs`. It is a
  word game, so it has words on screen; the user granted it a named
  exception for that on Dec 15 2026; see the rule itself below.

**Controllers and the TV (Dec 2026).** At the user's request the whole site
plays on an Android TV with a PS4 controller. Two pieces, both inert on a
phone (nothing shows and nothing changes until a controller is pressed or an
arrow key is used):

- `padnav.js` reads controllers (the Gamepad API's "standard" layout: Cross is
  button 0, Circle 1, Square 2, Triangle 3, Options 9) and moves a yellow ring
  between the HTML buttons of a screen. Cross or the remote's OK presses the
  ringed button; Circle, Escape or the remote's Back presses the visible
  button marked `data-pad-back`; `data-pad-default` marks where the ring
  starts. The same file is copied, identical, to `js/` (the hub),
  `games/taras-town/js/`, `games/pushkar-ball/js/` and `games/family-fun/`:
  change one, change all four. Lumo carries its own few lines in
  `index.html`, because it must work as one file on its own.
- In play, each game reads the controller itself: Taras Town and Pushkar Ball
  in their `input.js` (feeding the same presses a tap gives), Lumo in its
  `padTick`, Family Fun's drawing pad with the right stick and R2.
  `window.tvBack()` is what the Android TV app calls for the remote's Back
  button; every game defines it. The TV app itself lives outside this repo.

There is deliberately **no shared code between the games**, and none should be
invented: two games is not enough to know what a shared layer should be, and
inventing one couples them for no gain.

This file is only the things worth knowing *before* touching anything. The
sections below are labelled by scope — the hub's rules apply to everything, and
each game's own section applies only to it.

## Rules for the whole hub — these must not be relaxed

These are the user's, not suggestions. They apply to every game here and to
any game added later:

- **Nothing scary.** No blood, no violence, no weapons, no fighting, no
  stealing, no realistic police or crime, no death imagery. Where a game can be
  failed at all, failing is harmless and instantly undone — in Pushkar Ball the
  ball simply deflates and reappears. Bright and friendly throughout. (This rule
  is about cruelty and fear, not about difficulty: a spike that pops a ball is
  inside it. An earlier wording forbade spikes outright, which was never the
  intent.)

  **Pushkar Ball gets one narrow, named exception, added Sep 2026.** Its actual
  audience is 12, not 6 — unlike every other game here — and its enemies may
  look more menacing than "bright and friendly" implies: spikes, horns, jagged
  silhouettes, angry or narrowed eyes, bared teeth. Shape and expression only.
  **"No weapons" does not loosen for this exception.** No enemy holds or
  wields anything, in Pushkar Ball or anywhere else. This exception is
  Pushkar Ball's alone — Taras Town and any future game keep the 6-year-old
  reading of this rule exactly as written above, and a future game wanting the
  same latitude needs its own named exception, not an assumption that this one
  extends to it. See
  `docs/superpowers/specs/2026-09-10-health-enemies-curriculum-design.md`,
  "Content boundaries: what loosens, what doesn't."
- **Almost no text.** He may not read fluently. Every control is a picture. The
  only text anywhere is what he types himself (his name), a room code, and a
  level number — digits are the one kind of text he reliably reads. A game's own
  name on its opening screen is the one allowed word.
  - **The hub's tiles carry their game's name underneath**, added on request in
    Sep 2026. It is a deliberate exception and it is narrow: the picture and the
    colour stay the thing he navigates by, and the name is smaller, below the
    square, and never a separate tap target. The test of it is to cover the
    words and check the screen still works. If a future screen wants a label,
    hold it to the same test rather than to this precedent — a rule with one
    stated exception survives; a rule with an unexamined one does not.
  - **Lumo gets one narrow, named exception, granted by the user on Dec 14
    2026.** It keeps its written story, its menus and its signs, in Ukrainian,
    English and Polish, because it was asked for as a game with a story in
    words. That is Lumo's alone: Taras Town, Pushkar Ball and any future game
    keep the rule exactly as written above, and a future game wanting the
    same latitude needs its own named exception, not an assumption that this
    one extends to it. Every other hub rule still applies to Lumo in full.
  - **Family Fun gets one narrow, named exception, granted by the user on
    Dec 15 2026.** It is a word-guessing game, so it shows the word cards, its
    menus and its short rules in words, in Ukrainian, English and Polish.
    That is Family Fun's alone, exactly as Lumo's is Lumo's: no other game
    gains anything from it. Every other hub rule still applies to Family Fun
    in full, and its word lists are held to "nothing scary" like everything
    else (its test checks for the obvious words).
- **Relative paths only.** GitHub Pages serves from `/taras-town/`, so a leading
  `/` silently looks at the top of the whole site and fails.
- **Nothing leaves the phone** except, in a shared game, position, a name, and
  which animal is following him — `friend`, an index into the animals every
  phone already generates, forced to an integer by the host.
  No accounts, no analytics, no third-party requests. Every `localStorage` read
  and write is wrapped in try/catch, and returns defaults on any failure — a
  private-mode browser gets a playable game with no memory, never an error.
- **Landscape only**, with the same rotate overlay everywhere.
- **A child must always be able to get out of whatever he is in.** Anything that
  fills the screen needs checking at **568×320 and 740×280**, not just on a
  desktop. Taras Town found three separate bugs of exactly this shape: a room
  taller than the phone screen with its only exit below the bottom edge, a
  picker whose close button fell off an iPhone SE, and a house with no home
  button.
- **No image files, ever.** Every tree, house, boat, hill, crate and character
  is drawn with shapes by the code. The home-screen icons in `icons/` are the
  only exception, and even those are generated by a script in `tools/`.
- **No test-only code in any game.** The browser suites read pixels off the
  canvas instead. If a test needs to know something, ask the generation code in
  Node — it is deterministic, so both sides agree.
- **Both games' suites must pass before anything that touches `sw.js` or the
  hub's `index.html` is pushed.** Those two files are the only things the games
  share, so a change to either is a change to both.

## Rules for Taras Town specifically

These are about `games/taras-town/` and nothing else. Pushkar Ball chooses to
follow the spirit of the audio rule too, but it says so itself below rather
than inheriting it by proximity:

- **Audio is Taras Town's one exception to "nothing from a file", and it is a
  closed list.** `sounds/` holds seven
  recordings — four footsteps, a swimming stroke, a rotor loop and one music
  track, 252KB in total — added deliberately in Aug 2026 after the synthesised
  music and swimming were judged not good enough by ear. `tests/offline/pwa.mjs` enforces a
  1200KB budget for that folder and that every file in it is precached.
  **Do not iterate on these files in git.** Anything committed there is in the
  history for ever whether or not it is later deleted, so a swap costs the
  size of both copies. Prepare a replacement outside the repo, agree it, then
  commit it once. The project has been bitten by this already, with a 14MB
  MP3 a collaborator added.
- **The generated audio is still there and still runs**, as the fallback when
  a file will not fetch or decode. Do not delete `music.js`'s tune or the
  synthesised footsteps in `audio.js` on the grounds that nothing calls them.

## Before reading files — Taras Town

- `js/main.js` (~1800 lines) is the game loop *and* a dumping ground: HUD
  drawing (`drawSound`, `drawMusic`, `drawHome`, `drawCoinCounter`,
  `drawJoystick`, `drawActionButton`, `drawWaypointArrow`, `roundRectPath`),
  the other players (`updateGhosts`, `drawGhosts`, `drawNameplates`,
  `separateIfInsideSomebody`), and the shop presses (`handleMenuPresses`,
  `chooseItem`) all live here. Don't read the whole file for a HUD tweak —
  `Grep` for the function name, then read that region with `Read`'s
  `offset`/`limit`.
- Other large files: `js/world.js` (~1690), `js/ui.js` (~890), `js/car.js`
  (~750). Same rule.
- Flight lives in `js/flight.js` (~90), and should keep living there.
- Insides of houses live in `js/interior.js` (~310) and `js/furniture.js`
  (~290), and should keep living there. `main.js` holds the mode wiring and
  nothing else about them.
- For "where is X handled" questions that need scanning many files, delegate to
  the Explore subagent instead of grepping in the main thread.
- All of the paths above are relative to `games/taras-town/` — e.g.
  `js/main.js` is really `games/taras-town/js/main.js`. The hub's own files
  (`index.html`, `css/hub.css`, `js/hub.js` at the repo root) are a separate,
  much smaller concern; see the top of this file.

## The shape of the thing — Taras Town

- **The town is generated** from `MAP_COLS` × `MAP_ROWS` in `js/config.js`
  (96 × 72). Roads, blocks, houses, parks, the river, islands and the lake all
  fall out of that. Deterministic, so nothing about the map is ever saved or
  sent. Order of generation matters — see "The town is generated" in the README
  before reordering anything in the `World` constructor.
- **`js/config.js` holds every tunable number.** Prefer changing it over
  hardcoding anything anywhere else.
- **Two hitboxes per vehicle.** `half` is the forgiving square it moves with;
  `boundsBox()` is the real footprint everything else collides with. They are
  not interchangeable.
- **Three kinds of travel.** `moveBox(..., terrain)` takes `null` for a person
  (who walks and swims), `'land'` for wheels, `'water'` for a hull.
- **Cover is never solid.** You walk into a bush and it is drawn over you. A
  piece of cover you bounce off is a bug.
- **Nothing indoors is solid either** — not the bed, not the rug, not a chair
  he has placed. Only the walls. Getting wedged behind furniture in a room
  with one way out is the worst thing that can happen in there, and it is
  worth more than a realistically solid table.
- **Generation order is now load-bearing for his SAVE, not just the map.**
  `building.seed` is the order houses are made in, and his furniture is stored
  under it. Reorder `_buildBuildings` and every child's furniture moves house.
  Appending is safe; inserting, removing or resorting is not.
- **Other players are never solid.** They push apart instead, and only the one
  who is walking pushes. Making them solid sticks two children together — this
  has been tried and reverted.
- **Cars park on the pavement, never on the road.** A road is two tiles wide
  and a car and a driver are about 45px each, so a parked car either side left
  a gap too narrow to drive through — 15.7% of the driving line was blocked.
  `world.parking` holds the spots.
- **`world.neighbourSpots` and `world.parking` both live on the World**, and
  the neighbours choose first. Both want the pavement, and whoever creates
  them must not get to decide: a neighbour inside a parked car is a job that
  cannot be taken. Letting the cars win moved a neighbour behind a hedge and
  cost a job without any test noticing until the browser suite walked to her.
- **Every on-screen button's position lives in `js/ui.js`** — `Menu.cornerPos`
  for the four round ones, `Menu.actionPos` for the big one — and their sizes
  come from `CONFIG.UI`. The tests read those. Writing a coordinate into a test
  broke nine suites at once when the buttons shrank, and it fails quietly: the
  tap simply lands on the town behind.
- **Sound effects and music are separate switches**, `save.muted` and
  `save.musicMuted`. One button for both was tried and replaced on request.
- **Two maps.** The corner one is a zoomed circle showing the ground around the
  player; tapping it opens the whole town. `js/minimap.js` holds both, and the
  town is pre-rendered once at 4px per tile.
- **Flying is `mode === DRIVING` with an `air` vehicle, NOT a mode of its own.**
  `mode` goes over the wire, so a fourth value would mean a peer could not draw
  a flying friend and every `mode === DRIVING` check would need auditing.
  Getting into a helicopter takes off; getting out lands. `js/flight.js` holds
  the rules, and **height is a drawing offset, never a coordinate** — the
  machine's x and y stay on the ground, which is what makes the shadow free and
  the minimap right for nothing.
- **A helicopter only lands where he can also get out.** Not on water, not
  where it will not fit, not where there is no spot to step onto. Where it
  cannot, the button offers nothing rather than promising and refusing.
- **Boats are the opposite of cars.** `moveBox`'s terrain argument decides
  which: `'land'` is stopped by water, `'water'` by land. A chosen boat is
  `save.boat`, kept apart from `save.vehicle` so buying a speedboat does not
  turn the car parked at the kerb into one.
- **Animals live at `world.animalSpots`, generated LAST in the World
  constructor.** Last is load-bearing: anything inserted before it can move a
  neighbour, a parking space or a house's `seed`. Their behaviour is
  `js/animals.js` — one best friend at a time, a state machine that changes
  only on a timer, a distance or a pat. Animals are never solid and never
  blocked; a friend left far behind is moved nearer rather than stranded.

## The shape of the thing — Pushkar Ball

Everything below is about `games/pushkar-ball/` and nothing else. Full detail
is in its own README; these are the things to know before touching it.

- **`js/config.js` holds every tunable number and colour, and it is the only
  file to open to change how the game feels.** Nothing in it imports anything.
  If the roll is too slow or the jump too floaty, that is the file — not
  `player.js`, and never a number typed into some other file.
- **Every number in there is a guess awaiting a thumb.** They were chosen so
  the arithmetic comes out sane, not because anyone played them. Do not build
  anything that depends on them being right.
- **Everything solid is a line segment.** A box is four segments, a slope is
  one, a bowl is a polyline of several; there is no other kind of collider. A
  grid of tiles was the alternative and has no honest slopes, and slopes are
  where a rolling ball earns its existence.
- **Winding order decides which side is solid, and only that side is.** A
  segment's normal is the left-hand perpendicular of `a → b`. Ground polylines
  are therefore **authored left to right**, which puts their solid side up.
  Author one backwards and you get ground you fall straight through — which is
  why the loader marks polyline segments and the `levels` suite fails on any
  whose normal does not point up.
- **Screen coordinates: y increases downward.** Gravity is positive and an
  upward normal has `ny < 0`. Getting that backwards is the easiest way to lose
  an hour in here.
- **The step is a fixed 1/120s** off an accumulator, with the frame delta
  clamped. That is what makes the physics identical on a 60Hz phone and a
  144Hz monitor, and what makes it deterministic — which is the only reason
  Node can test the simulation at all.
- **`config.js`, `physics.js`, `levels.js`, `player.js` and `camera.js` must
  never touch the DOM**, at import time or in their update paths. This is not
  tidiness: it is exactly what lets the offline suites import them and test the
  real arithmetic in a couple of seconds with no browser. Drawing belongs to
  the caller.
- **Being on the ground is derived from contact normals, never set by the
  terrain.** That is what makes jumping off a slope, off a crate, off a moving
  platform and out of a bowl all work with no special case for any of them.
- **Moving platforms are a sine of level time**, not integrated velocity. The
  level therefore looks identical on every attempt, so a player learns the
  timing; and a test can assert where a platform is at time *t* without running
  the game.
- **Where the ball sits on screen is derived per screen, not a constant.**
  `Camera.biasFor` weighs two things that disagree: `CAMERA.GROUND_AT` wants a
  resting ball's feet a fraction of the way down, so the horizon looks the same
  everywhere; the thumb buttons want the ball above them by `GROUND_CLEAR`, and
  they occupy a fixed 124 CSS pixels — 10% of a tall window and 44% of a 280px
  one. The buttons always win, so the fraction is a target and not a promise.
  A fixed `BIAS_Y` was tried first and had an accident in it: a settled camera
  rests `BIAS_Y - DEADZONE_Y` below the ball, that came to 20, the ball's
  radius is also 20, and they cancelled — putting the ground on the exact
  middle of every screen. Harmless on a phone, a hard half-and-half horizon on
  a monitor. Under that slow vertical follow sits one hard floor,
  `CAMERA.TOP_CLEAR`, which keeps the ball's centre off the top of the view on
  a climb or a bounce pad, and which a jump must never engage — `camera.mjs`
  holds both ends of that.
- **Anything the ball can STAND on is a carrier, and owes `dx`, `dy`, `vx`,
  `vy`.** `player.js` adds `platform.dx` to the ball's position without asking
  whether it exists. Crates were added without those four, so the ball's
  position became `NaN` the first frame it stood on one and the ball vanished
  from the level with nothing logged anywhere. If you add a lift, a raft or a
  see-saw, it owes the same four.
- **Wood gives way; stone never does.** No exceptions — it is the only way a
  child learns the rule, because there is no text and there is not going to be
  any. A crate gives way by sliding, a plank wall by breaking when the ball
  rolls into it hard. Changed from "wood means you can push it" on Sep 15 2026,
  at the user's request, when plank walls arrived. The boundary walls are
  `boxes` in the data exactly like a crate and were once drawn in the same
  wood; that made the picture lie the moment crates started moving.
- **A rising spike patch is a sine of level time, like a platform.** `s.h` is
  its height now, rewritten in `Level.update`; the hit box and the teeth both
  read it. Levels that wait for one to sink need a route that looks ahead with
  `spikeHeight` — see `waitForLow` in `tests/offline/finish.mjs`.
- **A crate is not a general rigid body, on purpose.** It moves sideways only
  when pushed and downwards only by falling. It cannot be pushed into anything,
  and a crate shoved down a hole returns to where the level put it. The bad
  outcome to design against is a crate left somewhere that makes a level
  impossible — a child cannot undo that and cannot be told why.
- **Wiring lives in `js/circuits.js`**: senders (plate, button, timer, toggle)
  and the AND/NOT `needs` of gates, bridges and switched fans. A button is pressed by a *hit* — the
  moment of touching — not by touching, or a ball parked against a timer holds
  its door open for ever. A respawn resets buttons and timers, puts toggles back to their `on` (and puts aimed
  poppers and shells back home; chargers deliberately have no `reset()`),
  which is only safe because `levels.mjs` forbids a checkpoint between a sender and what it
  drives. Anything that can press something joins the *presser* list in
  `Level.update`; the ball joins it through `level.noteBall`, and enemies are
  added in `Level.update` itself, because they are the level's own. An enemy
  answers three independent questions: `presses` (hits buttons and timers),
  `heavy` (weighs a plate), `blocks` (a closing gate won't come down on it),
  plus `grounded`. One that presses or is heavy joins the pressers carrying
  `buttons: presses`, and every presser must say `buttons` outright —
  `updateSenders` throws otherwise, as it does for a missing `key`. Beside the
  presser list sits the list a closing gate refuses to come down on
  (`blockers`: the ball, crates, every enemy that `blocks`, and a deflating
  ball, which presses nothing). The charger presses, blocks, and is heavy
  only while dazed; the shell is heavy and blocks but never presses. Decide
  all three per kind, and keep `grounded` up to date. A phone
  shows only ~480 units ahead of the ball, so a door opened off screen is
  shown by the camera's *reveal* (`camera.reveal`), not by keeping wires
  short. And **every crate needs a dead-end check** — can the ball get behind
  it and shove it flush against something? Levels 8 and 9 each had one, found
  only by trying to break the room on purpose (`finish.mjs` 3g, 3k).
- **Every new enemy is a state machine** (`enterState`/`runStates` in
  `js/enemies.js`): named states that change only on a timer, a distance check
  or a contact, never at random. The charger, popper and shell are on it.
  Walker and roller predate it and are deliberately left as they are, because
  their level placements were tuned against their exact maths; level 2's
  popper keeps its timed lob through `fixed: true`, pinned by `enemies.mjs`. `stompable` and `harmless`
  are how an enemy tells `stompEnemy` and `hazardKnockDir` when the usual
  rules don't apply. How far a charger sees is its level's to set (`see` in
  the level data, `CONFIG.ENEMY.CHARGER.SEE` otherwise), so ask the loaded
  enemy for it and never the config. An aimed popper's `range` and `flight`
  are the same: level 13's room B popper flies 0.72 s, not config's 1.1.
- **Belts, crumbling planks and fans (levels 16-20) are built before the
  ground**, like pads, so one laid flush in a floor wins the colinear tie. A
  belt and a crumbling plank are carriers and carry all four `dx`/`dy`/`vx`/
  `vy` fields; a plank's are always zero. Crumbling planks all come back on a
  respawn (`level.resetCrumbles`), so a plank bridge is never left broken. A
  fan only eases the ball's `vy` (`level.fanTarget`), in `player.js` before
  the move. A flier is the one enemy that comes back after a pop
  (`RETURN`, never on top of the ball), because its gaps cannot be crossed
  without it. Routes for these levels are `runner16` in `finish.mjs`.
- **Ice, gusts, portals and the boss (levels 29-30).** An ice slab is a
  carrier like a belt (all four fields zero) and only changes grip and
  friction in `player.js`. A gust is not a collider: `level.windPush` is a
  push added after the input clamp, and holding with a gust may go up to
  `WIND.MAX`. A portal is not a collider either: `level.warp` moves the ball
  and `ball.portalLock` stops the far ring throwing it back; `main.js` snaps
  the camera when `ball.warps` changes. The boss is a state machine in
  `enemies.js` like the others; its stomp counts only with every lamp of the
  phase's `needs` lit (`onStomp`), its gates use `boss: 'fight' | 'won'`
  instead of `needs` (so the `levels` wiring check skips them), and its screen
  effects go through `level.fx` (shake, flash, dark), which only `main.js`
  draws. Routes for these levels are `scripted` steps with `{ fn }` helpers in
  `finish.mjs`; `offline/storm` tests each thing alone.
- **Icicles, star orbs, geysers and themed weather (levels 31-34).** An
  icicle is a hazard box (`level.icicleBox`), live in `updateIcicles` from
  hanging to shaking, falling, shattering and growing back; its rock roof is
  an ordinary box. An orb is not a collider: `level.touchOrb` reports a touch
  and `player.js` sets `vy` to `-ORB.V`, and orbs in a row are spaced a throw
  apart (about 315). A geyser is a fan on a clock: `fanTarget` lifts only
  while `geyserState` is `'blow'`. A theme's sky, hills, clouds and ground
  colours are `THEMES` in `main.js`; its moving weather (aurora, stars,
  fireflies, snow, sparks) is `weather.js`, listed per theme in its `FX`.
  The level screen has four rows of ten, room for forty levels; a forty-first
  needs the grid in `style.css` rethought.
- **Changing weather and winter (levels 35-38).** A level's `skies` list
  (`{ x, theme }`, the first at 0 and equal to `theme`) changes the weather as
  the camera goes: `weather.js`'s `skyAt` gives the weights, `tintAt` mixes a
  colour key through the theme maps (`THEMES`, now in `weather.js`, not
  `main.js`), and each fx is drawn by how much of it there is. A drift
  (`drifts`) is not a collider: `level.inDrift` makes `player.js` hold a
  grounded ball to `DRIFT.MAX`. A snowball run (`snowballs`) is a pure clock,
  `snowballsAt(lanes, t)`, hit-tested in `hazardKnockDir`; it grows over
  `SNOWBALL.GROW` so it never appears on a ball. Thin ice is a crumble with
  `thin: true`, drawn differently and nothing else. `offline/winter` tests
  each; `offline/levels` checks drifts and runs sit on flat ground with no
  spawn or checkpoint on a run.
- **The last two levels (39-40), Dec 2026.** The grid is now full at forty;
  a forty-first needs the grid in `style.css` rethought. Both are composed
  from slices of earlier levels plus new rooms of toggles behind `'!x'`
  needs, so the order of switches is the puzzle. A boss may name a `tune`
  (`tune: 'KING'`): `bossTune` spreads `CONFIG.BOSS[tune]` over `BOSS`, so a
  new boss never changes level thirty's numbers, and its `LOOK` picks the
  colour set (`KING_*`). Every by-phase list in a tune must have one entry
  per phase; `offline/levels` checks that and that every `LOOK` colour
  exists. In `finish.mjs` a hop step takes `up: [x, top]` (wait in a fan
  column until lifted above `top`), `hold(lo, hi, top, home, cond)` keeps a
  boss route off stone shadows, and `timeFor` gives each play its par plus
  ten seconds, since these runs pass a minute. Every `fn` step on the road
  needs `at`, or checkpoint skipping stops there.
- **A crate flips a shell by kicking the shell out from under it**, not by
  sliding the crate off. The shell is not a collider, so the crate lands on
  the floor through it; moving the shell through `physics.step` leaves the
  crate exactly where its own rules put it and adds no crate motion needing
  its own dead-end check. A blocked kick leaves the shell flipped under the
  crate — harmless and not solid, so nothing is trapped.
- **Falling out of the level respawns the ball at the spawn immediately**, and
  the camera snaps rather than easing back across the whole level. Every piece
  of carried state has to be cleared, not just position: a surviving `buffer`
  spends a queued jump the instant the ball lands, so the level begins with a
  jump nobody asked for.
- **Level one keeps its first flat stretch clear of crates**, because the roll
  suite measures friction by letting the ball coast to a stop there. A crate on
  that stretch stops the ball dead and the suite goes on passing while
  measuring nothing.
- **Every on-screen button's position lives in `js/ui.js`** and its size in
  `CONFIG.UI`. The tests ask it. No test may ever contain a coordinate.
- **`js/main.js` holds the loop and the drawing, and must not become a second
  dumping ground.** Taras Town's reached 1800 lines that way; that is a cost
  being paid there, not a pattern to copy. HUD drawing goes in `ui.js`, and an
  entity's update and drawing go with the entity.
- **The audio will be synthesised in code, and this folder holds no media files
  at all** — no images, no sound. Taras Town's closed audio list is Taras
  Town's, and the reason behind it applies here too: anything committed is in
  git's history for ever, so if a synthesised sound is ever judged too weak by
  ear, prepare the replacement outside the repo, agree it, and commit it once.
- **Narrow test command:** `node games/pushkar-ball/tests/run.mjs offline`.
- **"Suspect the test first" is a starting point, not a verdict here.** Four of
  the first five browser failures were the test's fault, and then the worst bug
  in the game was found by a test that was right. When the symptom is "the
  thing is simply not there any more", suspect arithmetic before the harness.

## Tests — never run the full suite by default

**There are two harnesses, one per game, and no shared one.** Both spawn
headless Chrome and produce a lot of output. Use the narrowest command that
answers the question:

- Taras Town, logic only (world gen, jobs, coins, cars, net, swimming, hiding):
  `node games/taras-town/tests/run.mjs offline` — a few seconds, no browser.
- Pushkar Ball, logic only (physics, feel, levels, buttons, precache):
  `node games/pushkar-ball/tests/run.mjs offline` — a couple of seconds, no
  browser.
- One suite, either game: `run.mjs <name-substring>` — e.g.
  `node games/taras-town/tests/run.mjs jobs`, or
  `node games/pushkar-ball/tests/run.mjs roll`.
- Only run a full `run.mjs` (or `--live` against the deployed site) right
  before a commit or deploy, not while iterating.
- Run **both** games' full suites for anything touching `sw.js` or the hub's
  `index.html`. Taras Town's `tests/offline/pwa.mjs` checks the service worker,
  and both games' `precache` suites read that file.
- Pipe to `tail` if output must be inspected.

Taras Town's two-browser multiplayer suites are the slowest and the most
sensitive to load; if one fails at the end of a long run, re-run it alone before
believing it — but do not *assume* flakiness, because twice now that
explanation was wrong and there was a real bug underneath.

## Look at it

Most of the bugs worth finding here were found by rendering and looking, not by
an assertion. The list keeps growing: trees in tidy rows, a lake that had been
painted over and did not exist, a colour that could not be tapped, road markings
that slid along the road, a corner map hanging off the side of the screen, a
player dot so big it swallowed the frame it sat inside. And in Pushkar Ball,
parallax hills whose wavelength was four times the width of a phone, so both
"hill" bands drew as flat washes and no assertion anywhere cared.

Screenshots land in each game's own `tests/screenshots/`; for Taras Town,
`tools/map.html` draws the whole town on one page.

## Tests are usually the thing that is wrong

When a suite fails after a change to the world, suspect the test first. Four
times running it has been a fixed allowance meeting a town that got bigger — a
swim across a river that doubled in width, a race course that got longer, a walk
back to a neighbour, a music bar that does not fit in a three-second window.
Instrument before guessing: a frame counter and the module's own state, printed
at the point of failure, settled one of these in a single run after three wrong
guesses.

Pushkar Ball's first browser run said the same thing louder: four of its first
five failures were the test's fault. The two worth carrying over are that a
suite can be wrong about the *harness* and not just about an allowance — a page
already driven by another suite silently refuses synthesised touch, which looks
exactly like a game ignoring its own buttons — and that a suite which swallows
errors will send you into the game instead. Make failures loud first: collect
the browser's error replies, forbid its HTTP cache, and print what the page
threw before giving up. See `games/pushkar-ball/tests/README.md`.

## Tools

- `tools/map.html` — the whole town at a glance. Open it after any change to
  world generation.
- `tools/make-icons.mjs` — regenerates the PNG icons from `tools/icon.html`.
  Only needed after editing that file. See `tools/README.md`.

## Session hygiene

- One task per session. `/clear` when switching tasks instead of letting context
  accumulate.
- For a multi-step change: explore first, write a short plan to a scratch file,
  `/clear`, then implement from the plan. Cheaper and more reliable than
  `/compact` mid-task.
