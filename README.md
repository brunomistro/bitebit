# Bitebit 🍎

**▶ Play it now: https://brunomistro.github.io/bitebit/**

A cozy pixel-art color-sort puzzle game. **Free, open source (MIT), no ads, no tracking, no in-app purchases.**

Built with React + TypeScript + Vite. Runs in any mobile or desktop browser, installs to your home screen as a PWA, and works offline.

## How to play

1. Tap a column to send its top **Nibbler** into one of the waiting slots.
2. Each Nibbler eats pixels of **its own color**, but only pixels that touch the *outside* of the picture.
3. The badge shows how many pixels it still wants. Once full, it leaves and frees its slot.
4. If every slot is full and nobody can reach their food, you're **jammed**. Pick your order carefully!
5. Clear the whole picture to win. Each level gives you one free **extra slot** booster (no ads needed 😉).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # engine + solvability tests
npm run build    # static site in dist/
```

`dist/` is a plain static site (relative paths), so you can host it anywhere: GitHub Pages, Netlify, Codeberg Pages, or `npx serve dist`.

To publish to GitHub Pages: `npm run deploy` (builds and pushes `dist/` to the `gh-pages` branch).

## Make it an Android / iOS app

The web build can be wrapped as a native app with [Capacitor](https://capacitorjs.com/):

```bash
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Bitebit" org.example.bitebit --web-dir dist
npm run build && npx cap add android && npx cap open android   # build the APK in Android Studio
```

That APK can be distributed through F-Droid or as a direct download.

## Project layout

| Path | What |
| --- | --- |
| `src/game/engine.ts` | Pure game rules: exposure, eating, jams, boosters. No React. |
| `src/game/levels.ts` | Difficulty curve and the level generator (every level is provably solvable). |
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
