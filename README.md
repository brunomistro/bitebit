# Bitebit 🍎

**▶ Play it now: https://brunomistro.github.io/bitebit/**

A cozy pixel-art color-sort puzzle game. **Free, open source (MIT), no ads, no tracking, no in-app purchases.**

Built with React + TypeScript + Vite. Runs in any mobile or desktop browser, installs to your home screen as a PWA, and works offline.

## How to play

1. Tap a column to send its top **Nibbler** into one of the waiting slots.
2. Each Nibbler eats pixels of **its own color**, but only pixels that touch the *outside* of the picture.
3. The badge shows how many pixels it still wants. Once full, it leaves and frees its slot.
4. If every slot is full and nobody can reach their food, you're **jammed**. Pick your order carefully!
5. Clear the whole picture to win. There are no boosters: every level has **4 or 5 slots** and **4 or 5 Nibbler columns**, and they get tighter as you progress (see Levels below).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # engine + solvability tests
npm run build    # static site in dist/
```

`dist/` is a plain static site (relative paths), so you can host it anywhere: GitHub Pages, Netlify, Codeberg Pages, or `npx serve dist`.

To publish to GitHub Pages, push a version tag: `npm version minor && git push --follow-tags`. The `Deploy` workflow checks, builds and publishes it.

## Make it an Android / iOS app

The web build can be wrapped as a native app with [Capacitor](https://capacitorjs.com/):

```bash
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Bitebit" org.example.bitebit --web-dir dist
npm run build && npx cap add android && npx cap open android   # build the APK in Android Studio
```

That APK can be distributed through F-Droid or as a direct download.

## Levels

- **Levels 1–13** are hand-drawn and work as a tutorial.
- **Level 14 onward is generated.** Every picture comes from a procedural food generator (`src/game/procgen.ts`) with 11 food families: fruit, berries, donuts, cakes, ice cream, burgers and pancakes, sushi, candy, drinks, pizza/pie/cookies, and citrus/melon slices. Each family has many random choices for shape, flavor, colors, toppings and patterns. Bite marks and missing slices add even more variety.
- Food families are dealt from a shuffled deck: each one shows up once per 11 levels and never twice in a row.
- Each picture depends only on its level number, so level N is the same for everyone and jumping to level 600 is as fast as level 20. A picture is re-rolled if it matches one of the previous 30 levels of the same food family (roughly the last 330 levels), or if it has too few colours to be a puzzle (at least 3, or 2 on a Snack). In tests, the first 1000 generated levels are all different.
- A colour pass merges colours that are too similar to tell apart, which matters in a colour-matching game.
- **Slots and columns** follow fixed tiers, with no randomness. Each level's difficulty picks one:

  | Tier | Slots | Columns | Regular levels |
  | --- | --- | --- | --- |
  | Easy | 5 | 5 | 1–10 (and every Snack) |
  | Medium | 5 | 4 | 11–30 |
  | Hard | 4 | 5 | 31–60 |
  | Expert | 4 | 4 | 61 and up |

  A Feast is one tier harder than the regular levels around it, so it can have fewer slots *or* fewer columns (a Feast in 31–60 is Expert, 4 + 4). A Mystery level is one tier easier. Columns tighten before slots because running out of slots is what jams you.
- **Level types**, from level 14 on:
  - Levels ending in **5** (15, 25, 35, …) are *Snacks*: a small picture and always Easy.
  - Levels ending in **0** (20, 30, 40, …) are *Feasts*: a bigger picture and one tier harder.
  - About a quarter of the rest, starting at level 18, are *Mystery* levels: only the front Nibbler of each column is visible.

## Project layout

| Path | What |
| --- | --- |
| `src/game/engine.ts` | Pure game rules: exposure, eating, jams. No React. |
| `src/game/levels.ts` | Difficulty curve, level types, and the Nibbler generator (every level is provably solvable). |
| `src/game/procgen.ts` | Procedural pixel-food painter for the endless levels. |
| `src/game/rng.ts` | Seeded random numbers. |
| `src/game/art.ts` | The pixel-art food sprites, drawn as text. **Add your own here!** |
| `src/components/` | React UI: board canvas, Nibbler critters, game screen. |
| `src/audio.ts` | Procedural WebAudio sound effects (no audio files). |

### Adding a level

Draw a sprite in `src/game/art.ts`. Each character is a color and `.` is empty:

```ts
{
  name: 'Lemon',
  palette: { y: '#ffe14d', g: '#4caf50' },
  rows: [
    '....g...',
    '..yyyy..',
    '.yyyyyy.',
    '..yyyy..',
  ],
}
```

The generator turns it into Nibbler columns automatically. It works by simulating play, so the level is always solvable, and `npm test` checks that for every level.

## Credits

All code, pixel art, characters and sounds are original to this project. The game is inspired by the *genre* of pixel color-sort puzzles. It is not affiliated with any commercial game.
