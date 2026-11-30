# Lunyxzz portfolio

Minimal one-page portfolio for Roblox development, Lua scripting, and quality assurance. Live at https://lunyxzz.pages.dev.

The site uses plain HTML, CSS, ES modules, and a procedural Three.js flower field. There is no build step.

## Running locally

Serve the repository over HTTP:

```bash
npx http-server -p 5173 -c-1
```

Opening `index.html` directly is not supported because the page uses ES modules.

## Structure

- `index.html` — page content and project links
- `styles/redesign.css` — the complete responsive visual system
- `src/app.js` — section reveals, contact interaction, and static flower fallback
- `src/flowerField.js` — instanced Three.js flower field
- `src/data/*Projects.js` — project records used by the stats updater
- `data/` — cached Roblox and studio stats
- `scripts/update-roblox-stats.mjs` — Roblox API stats updater

## Updating projects

The redesigned page intentionally shows a curated set of projects. Update its visible cards in `index.html`. Keep matching records in `src/data/qaProjects.js`, `src/data/contributionProjects.js`, or `src/data/communityProjects.js` so the scheduled stats workflow can continue resolving Roblox projects.

## Stats automation

`.github/workflows/update-roblox-stats.yml` and the existing hosting/domain setup are unchanged. Run the updater manually with:

```bash
npm run update:roblox-stats
```

## Development showcase

UI Design contains four galleries with actual supplied images and video demos. Luau Scripting lists nine standalone experimental packages linked to GitHub. They are adapted from The Last Shift with AI-assisted refactoring; Roblox Studio validation is pending. The arcade, map voting and traversal packages are core modules, not complete standalone games or movement systems.

Edit the repository cards in `index.html`. Gameplay videos can be added later without changing the existing UI galleries. The old SVG placeholders are no longer used by the page.

## Hero motion

Camera forward movement is time-driven (1.45 units/sec), and vertical movement and petal release are scroll-driven. The animation uses frame-time independent damping and updates instance matrices every rendered frame. Geometry/detail and instance count are reduced to lower GPU load; the field pauses offscreen and in hidden tabs. Reduced-motion mode renders a static field. Three.js is loaded from a pinned CDN; if unavailable or WebGL fails, the page displays the static CSS fallback and other page features keep working. No build step is required.

## Crimson V4

- Native wheel, trackpad, touch, keyboard and scrollbar scrolling; no automatic page scrolling or wheel interception. Explicit navigation links retain browser smooth scrolling.
- Shorter hero (145svh) with a 45svh camera transition. The scene eases toward actual scroll progress; forward flight remains independent.
- Dense meadow layout retained. Visible instances are packed into active buffers instead of submitting hidden flowers; distant petals and leaves use thinner geometry. Adaptive render resolution and a pixel budget reduce GPU load. Rendering pauses offscreen, in hidden tabs and once the hero fades out.
- Reduced-motion mode retains a static hero. Three.js and Google Fonts remain external dependencies; the static fallback is available if Three.js fails to load.
- UI and Luau showcase placeholders remain unchanged; QA is below the development sections.

## Crimson V5

A decorative, CSS-animated petal layer appears along the outside gutters after scrolling into the work area. It is independent of the hero WebGL scene, never intercepts input, pauses outside the content area or in hidden tabs, uses fewer petals on small screens, and is disabled in reduced-motion mode. No changes were made to showcase content or native scrolling.

## Showcase galleries (V6)

Horror UI Kit and Simulator UI Kit use actual supplied component images, stored as WebP in `assets/showcase/horror-ui/` and `assets/showcase/simulator-ui/`. Each card rotates through three composed previews every two seconds while visible. Pause controls, hidden tabs, reduced-motion settings and open galleries suspend rotation. The gallery shows the three compositions and all seven individual assets per kit. Edit `src/showcase.js` to update image lists and descriptions. The remaining HUD, animation and scripting cards are placeholders until their own assets are supplied.

## Recorded UI demos

The In-game HUD and UI Animations galleries contain cropped, silent MP4 recordings with real WebP previews. Card previews change every two seconds; video playback is user-controlled in the gallery and stopped when it closes. Original recordings are unchanged.

## Crimson V8

Replaced the three scripting placeholders with nine repository cards. No changes to the hero, UI galleries or hosting configuration.

## Crimson V9

Four featured Luau cards contain recorded in-game demonstrations: title effects (13 clips edited into one reel), doors (two recordings), traversal and arcade. Five other packages remain source-only. The videos demonstrate TLS gameplay, not validation of the extracted public packages. The existing UI galleries and hero are unchanged.
