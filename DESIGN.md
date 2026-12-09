# Bitebit design rules

Rules learned from design reviews. Each one has its reason and, in a comment, the date and the words that set it. When a new correction conflicts with a rule here, the newer one wins: update the rule rather than adding a second one.

## Color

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

- **App-wide settings (palette, sound) live in the home screen's top bar. The palette picker is a pill-shaped control with a ring that slides to the chosen swatch.**
  Why: the settings stay visible without crowding the main actions.
  <!-- 2026-12-08: "the color pallete buttons should be at the top part, and in a pill shaped slider option" -->
