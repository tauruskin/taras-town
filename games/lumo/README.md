# Lumo and the Ink Night

A rolling-ball platformer. Lumo is a small glowing seed rolling through three
worlds, the Glowfen marshes, the Misty Mills and the Inkwell Peaks, to bring
the dawn back: roll with momentum, jump, bounce on bloom pads, ride the wind,
pop ink blots by landing on them, and beat a boss at the end of each world.

**Play:** https://tauruskin.github.io/taras-town/games/lumo/ (or tap its tile
from the hub at https://tauruskin.github.io/taras-town/)

It is an original game in the same genre as the Red Ball games. It takes
nothing from them: no artwork, no names, no characters, no level layouts.

## What is here

- **Eighteen levels in three worlds**, chosen on a map. Each world opens with
  a short story and ends with a boss: Sir Sludge in the marshes, Old
  Millstone in the mills, Mother Murk on the peaks.
- **World 3, the Inkwell Peaks**, has longer levels in a thunderstorm: ice
  that slides, cracked stones that fall, storm clouds to bounce on that drop
  hail, lightning that strikes where a cloud glows, and button-and-gate
  puzzles (some buttons hold their gate open only for a few seconds, one gate
  needs two buttons). Mother Murk takes four hits and fights with lightning,
  falling ink drops and rolling ink blots.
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
