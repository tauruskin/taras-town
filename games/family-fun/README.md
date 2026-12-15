# Family Fun

A party game for a family around one phone, in three parts:

- **Explain** — one player explains a word without saying it, their team
  guesses before the time runs out.
- **Act it out** — the same, but shown with gestures only, or drawn on the
  screen with a finger. **Mix** switches between explaining, acting and
  drawing card by card.
- **Memory** — three short games for sharp eyes: **Pairs** (find the
  matching cards), **Repeat it** (remember the order the lights came on in)
  and **What changed?** (look, remember, spot the difference).

**Play:** https://tauruskin.github.io/taras-town/games/family-fun/ (or tap its
tile from the hub at https://tauruskin.github.io/taras-town/)

The formats are the old party-game ones everybody knows. The cards, the
pictures, the names and the screens are all this game's own.

## How a team game goes

1. Pick a way to play, a level, 2 to 4 teams (tap a name to change it), the
   turn time (30, 60 or 90 seconds), the points to win (15, 30 or 50), and
   whether skipping a word costs a point.
2. The phone goes to a player of the team that is up. **Start**.
3. Big green **Got it** on the right, big red **Skip** on the left. When the
   time is up there is a soft chime and a short buzz, and the word on screen
   can still be guessed.
4. Everybody checks the turn: tap a word to fix a mistake. **Next** hands
   the phone on.
5. A team wins at the end of a full round, so every team has had the same
   number of turns. A tie at the top plays another round.

**Just play** skips the teams, the clock and the score: just cards.

The pause button stops the clock and covers the word, and the turn pauses
itself if the phone is locked or the app is switched away from. Leaving a game
always asks first.

## Levels

- **Words**: easy (things a small child knows: cat, ball, rain), medium
  (things around the house and the world: a vacuum cleaner, a lighthouse, an
  octopus), hard (ideas and jobs: patience, a surprise, an inventor). Over 100 cards on each level; a
  shuffled deck per level is saved, so words do not come back until every
  other one has had its turn.
- **Pairs**: 12, 18 or 24 cards. One to four players: a pair keeps your turn,
  a miss passes it on. Alone, it counts moves and keeps the best.
- **Repeat it**: 4, 6 or 9 coloured pads, faster on each level; easy forgives
  one mistake.
- **What changed?**: easy — one picture is gone, pick it from four; medium —
  one picture turned into another, tap where; hard — two pictures swapped
  places, tap both. Each right answer adds a picture to the next round. Three
  hearts.

With two or more players, Repeat it and What changed? are played in turn and
the results name the winner.

## Languages

Ukrainian, English and Polish: the screens and every card. It starts in the
phone's language (Ukrainian if that is neither English nor Polish) and
remembers the choice; the language button is on the first screen.

## The hub's rules

- Landscape only, with the same "turn your phone" screen as every game.
- Nothing from the internet and no image or sound files: every picture is an
  SVG shape in `index.html`, every sound a short synthesised tone (it can be
  switched off), and the font is the phone's own.
- Everything is saved on the device under one `localStorage` key,
  `family-fun-1`, and every read and write is wrapped so a phone that refuses
  storage still plays.
- It has words on screen by nature; that is a named exception to "almost no
  text", in the repo's `CLAUDE.md`.

## Files

- `index.html` — the screens, drawing, taps, sound and saving.
- `core.js` — the rules with no DOM: decks, the team game, the three memory
  games. Time and randomness are passed in, so tests can repeat a game.
- `words.js` — the cards, one line per card: `uk|en|pl`.
- `tests/core.mjs` — `node games/family-fun/tests/core.mjs` checks the
  rules, the word lists and the page's basics. Nothing to install.

To add words, add lines to the level's list in `words.js`; the test checks
every line has all three languages and that no word appears twice.
