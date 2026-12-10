# Bitebit design rules

Rules learned from design reviews. Each one has its reason and, in a comment, the date and the words that set it. When a new correction conflicts with a rule here, the newer one wins: update the rule rather than adding a second one.

## Color

- **Each palette is either light or dark. Never add light/dark variants of a palette or a separate dark-mode switch: the palette is the theme.**
  Why: there is no need for both; one choice is simpler than two.
  <!-- 2026-12-08: "there is no need, to have and ligth and dark version of the palletes ... the palletes itself should be an dark version an others ligth" -->

- **A Nibbler's body is always its food color. Everything else comes from the palette: pupils and mouth `--nib-ink`; eye whites, teeth, badge ring and number `--nib-eye`; outline, feet and antennae are the body mixed with `--nib-line` (falls back to `--nib-ink`); the badge fill is the body mixed with `--nib-ink`. Nibblers that don't stand for a level's food use tokens too: the home trio `--nib-hero-*`, the hidden Nibblers on Mystery levels `--nib-hidden` (a muted silhouette).**
  Exceptions, on purpose: the highlight mixes the body with white; the How to play examples use fixed food colors so each Nibbler matches its mini pixel picture; the jammed Nibbler on the "stuck" sheet is a fixed grey.
  How: the mixes are layered (the token painted at partial opacity over the body), not `color-mix()`, which older Safari lacks and would render as black parts.
  Why: the body has to match the food for the puzzle to work; every other part should sit naturally in each palette.
  Check: `src/components/NibblerView.test.ts` fails on any hardcoded color in `NibblerView.tsx` other than the highlight's white, and on any `color-mix()`.
  <!-- 2026-12-08: "now the nibbles colors, should be a better match for all palletes" → chose "Details + home trio"; exceptions: "should stay the same" -->

- **Dark palettes use a tinted page (never pure black), cards one step lighter than the page, a thin light outline on raised surfaces, and a soft glow at the top. Board tiles stay the darkest surface.**
  Why: shadows vanish on dark backgrounds, so contrast steps and outlines are what separate surfaces.
  <!-- 2026-12-08: "rework the contrast on espresso and mono, but the accent color is great" / "in both dark option, the home page, and background general color its not great, revise that" -->

## Spacing & layout

- **Game queues always show the waiting Nibblers stacked as a column: at most 3 visible, then a "+N" count. Never shrink a queue to just its front Nibbler plus dots.**
  Why: players plan by seeing which colors come next.
  <!-- 2026-12-08: "we are rolling back the pipes aspect" → chose "Bring columns back"; "it should only show 3 nibbles, then, +N" -->

- **On the game screen, the queue row, dock and board keep the same height through every state: full, emptying, done, win. Reserve the space (e.g. a `min-height` for 3 Nibblers); never let an area collapse.**
  Why: layout jumps mid-game make the player lose their place and mis-tap.
  <!-- 2026-12-08: "check when user complete a column, it changes heigth, this should not happen" -->

## Interaction

- **App-wide settings (palette, vibration, sound) live in the home screen's top bar. The vibration switch only shows on phones that can vibrate. The palette picker is a pill-shaped control with a ring that slides to the chosen swatch.**
  Why: the settings stay visible without crowding the main actions.
  <!-- 2026-12-08: "the color pallete buttons should be at the top part, and in a pill shaped slider option" -->
  <!-- 2026-12-10: "when in mobile, when a mibble eats, the phone should vibrate a little, this feature should have and on and off switch" -->
