# Bitebit 🍎

A cozy pixel-art color-sort puzzle game. Send hungry Nibblers to eat a pixel picture, one color at a time, without getting jammed.

**▶ Play it now: https://brunomistro.github.io/bitebit/**

Free and open source (MIT). No ads, no tracking, no in-app purchases.

<table>
  <tr>
    <td><img src="docs/home.png" width="260" alt="Home screen with three Nibblers, the palette picker and the Play button"></td>
    <td><img src="docs/game.png" width="260" alt="Level 20, a Feast, in the dark Espresso palette: a pixel food picture above four empty slots and five Nibbler queues"></td>
  </tr>
</table>

## Features

- **Endless levels.** 13 hand-drawn tutorial levels, then procedurally generated pixel food forever. Every level is provably solvable.
- **No boosters, no lives, no timers.** Only the puzzle.
- **5 color palettes**, 3 light (Matcha, Berry, Tide) and 2 dark (Espresso, Mono).
- **Sound and vibration**, each with an on/off switch. Sounds are synthesized live, so the game ships no audio files.
- **Works everywhere.** Any phone or desktop browser. Install it to your home screen (PWA) and it plays offline.
- **Saves your progress** on your device. No account needed.

## How to play

1. Tap a column to send its top **Nibbler** into one of the waiting slots.
2. Each Nibbler eats pixels of **its own color**, but only pixels that touch the *outside* of the picture.
3. The badge shows how many pixels it still wants. Once full, it leaves and frees its slot.
4. If nobody can reach their food and no column can send a Nibbler, you're **jammed**. Pick your order carefully!
5. Clear the whole picture to win.

## Levels

- **Levels 1–13** are hand-drawn and work as a tutorial.
- **Level 14 onward is generated** by a procedural food painter (`src/game/procgen.ts`) with 11 food families: fruit, berries, donuts, cakes, ice cream, burgers and pancakes, sushi, candy, drinks, pizza/pie/cookies, and citrus/melon slices. Each family has many random choices for shape, flavor, colors, toppings and patterns, plus bite marks and missing slices.
- Food families are dealt from a shuffled deck: each one shows up once per 11 levels and never twice in a row.
- Each picture depends only on its level number, so level N is the same for everyone and jumping to level 600 is as fast as level 20. A picture is re-rolled if it matches one of the previous 30 levels of the same family (roughly the last 330 levels), or if it has too few colors to be a puzzle (at least 3, or 2 on a Snack). In tests, the first 1000 generated levels are all different.
- Colors too similar to tell apart are merged, which matters in a color-matching game.

### Level types

From level 14 on:

- Levels ending in **5** (15, 25, 35, …) are **Snacks**: a small picture, always Easy.
- Levels ending in **0** (20, 30, 40, …) are **Feasts**: a bigger picture, one tier harder.
- About a quarter of the rest, starting at level 18, are **Mystery** levels: only the front Nibbler of each column is visible. One tier easier.

### Special Nibblers

From level 16, special Nibblers make regular levels and Feasts harder. Each one first shows up alone, on its own level, so you meet one new rule at a time:

| Special | From level | Rule |
| --- | --- | --- |
| Frozen | 16 | Can't be sent until you've sent as many Nibblers as its badge shows. |
| Linked | 21 | Two Nibblers in different columns leave together: both must be on top, with two free slots. |
| Crate | 27 | Hides the Nibblers inside and lets them out one at a time. |
| Swap | 31 | Two neighbors in a column trade places every time you send a Nibbler. |
| Locked | 36 | Opens once the key pixels in the picture have been eaten. |

After that, about 70% of regular levels and Feasts get some: one kind at first, then up to three kinds, and more of each, as you climb. Snacks and Mystery levels never have them. Levels stay provably solvable: specials are placed so that the level's own solution order still works.

### Difficulty

Every level has 4 or 5 slots and 4 or 5 Nibbler columns, picked by fixed tiers (no randomness):

| Tier | Slots | Columns | Regular levels |
| --- | --- | --- | --- |
| Easy | 5 | 5 | 1–10 (and every Snack) |
| Medium | 5 | 4 | 11–30 |
| Hard | 4 | 5 | 31–60 |
| Expert | 4 | 4 | 61 and up |

A Feast is one tier above the levels around it, so a Feast in 31–60 is Expert (4 + 4). Columns tighten before slots because running out of slots is what jams you.

## Development

Needs Node 20.19+ or 22.12+.

```bash
npm install
npm run dev            # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm test` | Engine, generator and solvability tests (Vitest) |
| `npm run build` | Type-check and build the static site into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run format` | Format everything with Biome |
| `npm run format:check` | Check formatting without changing files (CI runs this) |

In dev mode a small switch at the bottom of the screen swaps between **Demo data**, **Worst case** and **One** fixtures, to check layouts with extreme data. It never appears in production builds.

### Project layout

| Path | What |
| --- | --- |
| `src/game/engine.ts` | Pure game rules: exposure, eating, jams. No React. |
| `src/game/levels.ts` | Difficulty curve, level types, and the Nibbler generator. |
| `src/game/procgen.ts` | Procedural pixel-food painter for the endless levels. |
| `src/game/art.ts` | The hand-drawn food sprites, written as text. |
| `src/game/rng.ts` | Seeded random numbers. |
| `src/components/` | React UI: board canvas, Nibblers, game screen, How to play. |
| `src/palettes.ts` | The color palettes. |
| `src/audio.ts`, `src/haptics.ts` | Synthesized sound effects and vibration. |
| `src/storage.ts` | Saved progress and settings (localStorage). |
| `src/dev/` | Dev-only test data switch. |
| `public/` | PWA manifest, service worker and icon. |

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

The generator turns it into Nibbler columns automatically. It simulates play, so the level is always solvable, and `npm test` checks that for every level.

## Contributing

Issues and pull requests are welcome.

- Read [DESIGN.md](DESIGN.md) before changing anything visual. It lists the design rules and the reason for each one.
- Run `npm run format` and `npm test` before you push.
- If your PR changes anything the player can see, add phone-size (390px) screenshots of the changed screens to the description.

## Releasing

The live site deploys from version tags. `main` only takes changes through pull requests, so tag it after the PR is merged:

```bash
git switch main && git pull
git tag v1.2.0 && git push origin v1.2.0   # the Deploy workflow checks, builds and publishes it
```

`dist/` is a plain static site with relative paths, so you can also host it anywhere else: Netlify, Codeberg Pages, or `npx serve dist`.

### Android / iOS

The web build can be wrapped as a native app with [Capacitor](https://capacitorjs.com/):

```bash
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Bitebit" org.example.bitebit --web-dir dist
npm run build && npx cap add android && npx cap open android   # build the APK in Android Studio
```

That APK can be distributed through F-Droid or as a direct download.

## License and credits

[MIT](LICENSE). All code, pixel art, characters and sounds are original to this project. The game is inspired by the *genre* of pixel color-sort puzzles and is not affiliated with any commercial game.
