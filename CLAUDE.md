# Bitebit

Before building or changing UI, read DESIGN.md.

## Pull requests

**Every PR with visual changes must include screenshots.** If a PR changes anything the player can see (layout, styles, art, text on screen, new screens), add a couple of images of the changed screens to the PR description.

How:

1. Run the app (`npm run dev`) and capture the changed screens at phone size (390px wide). Include the screen that leads to the change (e.g. the home button) when that changed too.
2. Push the PNGs to the `pr-screenshots` branch under `pr-<number>/` (that branch only holds PR images and is never merged into `main`, so the images stay out of the app).
3. Embed them in the PR description with
   `https://raw.githubusercontent.com/brunomistro/bitebit/pr-screenshots/pr-<number>/<name>.png`,
   side by side in a small table when there are several.

PRs with no visual change (logic, tests, tooling) don't need screenshots.
