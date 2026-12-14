# Lunyxzz portfolio

A static, one-page portfolio for Roblox UI design, Luau scripting and QA. The site uses HTML, CSS and native JavaScript modules.

## Preview and deployment

Run `python -m http.server 5173 --bind 127.0.0.1` from the repository root and visit http://127.0.0.1:5173/. ES modules require HTTP.

The root remains directly deployable. Run `npm run build` with Node.js 20 or later to copy the static files into `dist/` for a separate production deployment. No package installation is required.

## Editing the site

- `index.html` contains project cards, repository links, previous roles, contact actions and SEO metadata.
- `styles/redesign.css` controls responsive layouts, transitions and reduced motion.
- `assets/fonts/` contains the Latin variable fonts Unbounded and Manrope with their SIL Open Font Licenses.
- `src/app.js` handles navigation, section reveals and Discord username copying.
- `src/flowerField.js` draws a layered Canvas flower field with a cached horizon. Scroll speed controls release and initial velocity. Detached petals use a fixed pool and follow independent paths while their flowers regrow on the return to the hero. The field drifts at a lower frame rate below the hero, pauses in hidden tabs and stays still with reduced motion.
- `src/showcase.js` maps each card's `data-gallery` key to a description and WebP or MP4 files in `assets/showcase/`. Slides rotate while in view. Visitors can pause previews, navigate the viewer with arrow keys and close it with Escape. Videos play on request.
- `src/data/*Projects.js` holds project records used by the stats workflow. Keep those records in sync with relevant Roblox projects.

## Project sources

Four Luau projects include recordings from The Last Shift. The source packages are experimental extracts prepared with AI-assisted refactoring. See each linked README for scope and pending Roblox Studio validation.

## Stats automation

`.github/workflows/update-roblox-stats.yml` and the existing hosting/domain setup are unchanged. Run the updater manually with:

```bash
npm run update:roblox-stats
```
