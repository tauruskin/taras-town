# Lumo and the Ink Night

A rolling-ball platformer. Lumo is a small glowing seed rolling through four
worlds, the Glowfen marshes, the Misty Mills, the Inkwell Peaks and the
Lantern Lagoon, to bring
the dawn back: roll with momentum, jump, bounce on bloom pads, ride the wind,
pop ink blots by landing on them, and beat a boss at the end of each world.

**Play:** https://tauruskin.github.io/taras-town/games/lumo/ (or tap its tile
from the hub at https://tauruskin.github.io/taras-town/)

It is an original game in the same genre as the Red Ball games. It takes
nothing from them: no artwork, no names, no characters, no level layouts.

## What is here

- **Twenty-four levels in four worlds**, chosen on a map that scrolls
  sideways from world to world (drag, swipe, mouse wheel, the arrow buttons
  or the arrow keys). A world that is still shut shows a padlock and what
  opens it. Each world opens with a short story and ends with a boss: Sir
  Sludge in the marshes, Old Millstone in the mills, Mother Murk on the
  peaks, Old Gulp in the lagoon.
- **World 3, the Inkwell Peaks**, has longer levels in a thunderstorm: ice
  that slides, cracked stones that fall, storm clouds to bounce on that drop
  hail, lightning that strikes where a cloud glows, and button-and-gate
  puzzles (some buttons hold their gate open only for a few seconds, one gate
  needs two buttons). Mother Murk takes four hits and fights with lightning,
  falling ink drops and rolling ink blots.
- **World 4, the Lantern Lagoon**, is by the sea: water that holds Lumo up
  and that he jumps out of, currents that carry him, lily rafts that sink
  while he stands on them, whirlpools that send him somewhere else, ink fish
  that leap after a warning of bubbles, crabs, and sea urchins. Old Gulp
  takes four hits: he swims under the water and flops onto the shore Lumo
  stands on, aiming at him after the first hit; he can be landed on only
  while he lies stunned. If Lumo jumps into the water, Gulp leaps up under
  him.
- **Three stars per level**, sun sparks to collect along the way.
- **Three languages**: Ukrainian, English and Polish. It starts in the
  browser's language, or Ukrainian otherwise, and remembers the choice. The
  language button is on the title screen and on the pause card (or press L).
- **Keyboard and touch.** Arrows or A/D to roll, Up/W/Space to jump, P to
  pause. On a phone, big round buttons appear while playing.
- **Progress is saved on the device** under one `localStorage` key, every read
  and write in try/catch, so a private-mode browser gets a playable game with
  no memory rather than an error.
- **Nothing is loaded from a file or from the internet.** Every shape is drawn
  on a canvas, every sound is synthesised, and the fonts are the phone's own.

## The files

- `core.js` — the whole simulation and the level data, with no DOM: physics
  at a fixed 1/120 s step, enemies and moving platforms as functions of level
  time, the three bosses. It works in a browser as `window.LumoCore` and in Node
  through `module.exports`.
- `index.html` — everything else: drawing, sound, input, screens and the
  translations (the `STR` table; adding a language is one more block there and
  one more code in `LANGS`).

Both files are in the site's service-worker precache list in `sw.js`; a new
file here has to be added there too.

## Adding a language

Copy the `en` block of `STR` in `index.html`, translate every value (keep the
array lengths the same), add its code to `LANGS`, and add a branch for it in
`pickLang` if the browser's language should select it.

## How world 3's parts are built

All of these are plain level data in `core.js`, read by `step()`:

- `ice: [[x0, x1], ...]` marks stretches of ground as ice. Ice is not a
  separate shape, because the seam between two shapes threw the ball sideways;
  it only changes grip while the ball is grounded inside a stretch.
- `cr` are cracked stones (`CR(x, y, w)`): they drop half a second after Lumo
  lands and come back 2.6 s later, never on top of him.
- `sw` and `gt` are buttons and gates (`SW(x, y, id, seconds)`,
  `GT(x, y, id, need, h)`). A gate opens while `need` buttons with its `id` are
  pressed; a button with `seconds` lets go after that long; a gate never shuts
  on top of the ball.
- `lz` are lightning strips (`LZ(x, w, period, phase)`): a glowing warning for
  `BOLT.warn` seconds, then a strike for `BOLT.hit`. Strips in a row are phased
  so the strikes sweep forward faster than Lumo can roll.
- Enemy `'c'` is a storm cloud: landing on it bounces high, its hail hurts.
  Enemy `'d'` is an ink drop from Mother Murk. Her fight is `murkStep()`.

## How world 4's parts are built

- `wa` is water (`WA(x0, x1, y, current, bottom)`). Inside it Lumo floats
  near the surface, may jump while he is not too deep, and is not killed by
  the fall line; `current` pushes him along in pixels per second.
- `rf` are lily rafts (`RF(x, y, w)`): they sink while he stands on them and
  rise back when he leaves.
- `pt` are whirlpools (`PT(x1, y1, x2, y2)`), one way only, with a short wait
  before the next one can catch him.
- Enemy `'f'` is an ink fish (`FI(x, y, height, period, phase)`), hidden under
  the water between leaps; `FISH.warn` is how long the bubbles show first.
- Old Gulp's fight is `gulpStep()`; his arena has a shore on each side
  (`ledges`) and water between them.
