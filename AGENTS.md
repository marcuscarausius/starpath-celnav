---
description: Project instructions, Git/GitHub workflow, architecture rules, and user-validated UI conventions for the Starpath Celestial Navigation Lab.
---

# AGENTS.md — Starpath Celestial Navigation Lab

This file is automatically loaded when working in `c:\Users\mjmrp\starpath`. Keep it concise; read **`HANDOFF.md`** in the repository root whenever you need full module APIs, mathematical derivation notes, Starpath PDF form inventory, or the blueprint for adding new forms.

## Documentation Map
- **`AGENTS.md`** *(this file)* — Always-on rules, repo/GitHub details, and verification commands.
- **`HANDOFF.md`** — Full architecture reference, exported function catalog across all three tools (`index.html`, `lunar.html`, `starchart.html`), math subtleties, Starpath PDF form inventory, and roadmap.
- **`README.md`** — Project overview, live GitHub Pages links, features, and quick start.
- **Primary references:**
  - Book companion site: https://www.starpath.com/celnavbook/ (*Celestial Navigation* by David Burch)
  - Work Forms PDF: https://www.starpath.com/downloads/Starpath_Work_Forms.pdf
  - USNO Navigational Star Chart: https://aa.usno.navy.mil/downloads/navstarchart.pdf
  - Star Names / Figure 4 Index: https://davidburchnavigation.blogspot.com/2019/02/star-names.html

## Git, GitHub & GitHub Pages
- **Remote (`origin`):** `https://github.com/marcuscarausius/starpath-celnav` (`https://github.com/marcuscarausius/starpath-celnav.git`)
- **Visibility:** **Public** (GitHub Pages enabled)
- **Live Site:** https://marcuscarausius.github.io/starpath-celnav/ (legacy deploy from `main` branch `/`; pushing to `origin main` triggers `pages-build-deployment` automatically)
- **Default branch:** `main`
- **Owner / account:** `marcuscarausius` (`marcuscarausius@gmail.com`)
- **Identity isolation (CRITICAL):** The user's **global** Git config belongs to a *different* account. **Never** run `git config --global` to change `user.name`, `user.email`, or credential helpers. Keep this repo configured strictly via `--local`:
  - `user.name = marcuscarausius`
  - `user.email = marcuscarausius@gmail.com`
  - Repo-local credential helper points to GitHub CLI (`gh auth git-credential`).
- **GitHub CLI:** Installed at `C:\Program Files\GitHub CLI\gh.exe` (use full path if `gh` is not yet on `PATH` in the current shell). Before pushing or running `gh` mutations, confirm `gh auth status` is active as `marcuscarausius`.
- **Fresh clones:** Re-apply repo-local `user.name`, `user.email`, and `[credential "https://github.com"]` helper (exact snippet in `HANDOFF.md`).
- **Safety:** Do not commit credentials, tokens, `.env` files, or scratch artifacts. Confirm before changing repository visibility or rewriting remote history.

## Run & Verification Commands
- **Offline direct open:** Double-click `index.html`, `lunar.html`, or `starchart.html` (`file://` must continue to work with zero CORS errors).
- **Local dev server:** `node server.js` → serves `http://127.0.0.1:8080/` (`PORT` env var overrides).
  - *Windows note:* A server started inside a sandbox is unreachable from the user's browser or browser subagents; run `server.js` outside the sandbox for live preview.
- **Syntax & unit tests (run after any JS edit):**
  ```powershell
  node --check js/app.js
  node --check js/lunarApp.js
  node --check js/starChartApp.js
  node tests/verify.mjs
  node tests/verifyLunar.mjs
  node tests/verifyStarChart.mjs
  ```
  - `tests/verify.mjs`: **60 checks** (Meeus benchmarks, 58-star catalog, lunar tangent-ray exactness, PZX trig, curvature theorem, Form 104 presets).
  - `tests/verifyLunar.mjs`: **70 checks** (Stark Tables K/1–8, Gaussian addition, Wrong-Way parallax/refraction, Table 6 contraction, 6 lunar presets, DOM ID audit).
  - `tests/verifyStarChart.mjs`: **37 checks** (all 57 stars vs. Figure 4 2016 SHA/Dec, 50 constellations, ephemeris parity, lunar phase & bright-limb P.A., rotated horizon/ecliptic curves, 101 DOM IDs).

## Architecture Constraints
- **Zero dependencies, zero build step, offline-first:** No `npm` packages, no bundler, no `fetch()`, no external CDN fonts or KaTeX.
- **Classic IIFE modules on `globalThis.CelNav`:** Do **not** convert scripts to `<script type="module">` (breaks `file://` opening and `node:vm` loading in `tests/*.mjs`).
- **Preserve `<script defer>` load orders:**
  - `index.html`: `mathUtils` → `stars` → `ephemeris` → `corrections` → `sightReduction` → `tableGen` → `diagrams` → `formulaDocs` → `presets` → `app`.
  - `lunar.html`: `mathUtils` → `stars` → `ephemeris` → `corrections` → `sightReduction` → `lunarEngine` → `lunarTableGen` → `lunarFormulaDocs` → `lunarDiagrams` → `lunarPresets` → `lunarApp`.
  - `starchart.html`: `mathUtils` → `stars` → `ephemeris` → `sightReduction` → `starChartData` → `starChartEngine` → `starChartApp`.
- **Shared core vs. page code:** `mathUtils.js`, `stars.js` (57 Almanac stars + Polaris), `ephemeris.js`, `corrections.js`, `sightReduction.js`, `tableGen.js`, and `diagrams.js` are DOM-independent and reused across pages.
- **Windows symbol quirk:** Write Aries in HTML as `♈&#xFE0E;` (text variation selector) so Windows renders monochrome ink instead of a purple emoji.

## User-Validated UI & Pedagogical Conventions (Do Not Regress)
Apply these consistently when editing existing pages or building additional Starpath pages:
1. **Authentic form boxes & charts:** Keep official Starpath numbered box layouts & standard abbreviations (Form 104 / Stark Lunar) and authentic USNO plate proportions/magnitude glyphs/underlines (`starchart.html`) so learners build real paper muscle memory.
2. **Acronym headers above every worksheet section:** Spell out every abbreviation in `<header class="acronym-header guided-only">` immediately above each box group.
3. **Formulae directly below matching boxes:** Use a **full-width single-column vertical Guided layout** (not a cramped sidebar). Render live-substituted formula cards (`.fcard`) and foldable `<details class="tbl-fold">` generated mini-tables directly under their parent boxes, linked via matching `data-flink` tags with synchronized coral hover/click highlighting (`.hl-link`).
4. **4-category color-coded box provenance + sticky Color Key:** Combine tint, left border stripe, and icon glyph on every worksheet box (`src-ext` Green `◎`, `src-tbl` Amber `ƒ`, `src-calc` Blue `=`, `src-copy` Lavender `↳`) and preserve hover/click spotlight filtering.
5. **Guided vs. Compact mode + arrow rule:** `body.is-compact` collapses `.guided-only` elements into the tight paper silhouette. Draw **in-band** SVG arrows always, and draw **cross-band** SVG arrows **only** in Compact mode.
6. **Large responsive typography (Desktop):** Keep dynamic `--base-px` scaling (`17px–22px`), `rem`-based box tracks/badges, and the `A− / 100% / A+` header control persisted in `localStorage` (`celnav_font_scale`).
7. **Pub. 229 only on Form 104 UI:** Keep Form 104 simplified to Pub. 229 (`0.1′` precision, Bessel `DSD`, `0°–90°` Dec); keep `pub249` math inside `js/sightReduction.js` for test coverage.
8. **Preserve `<details>` state:** Save/restore open state around formula-band re-renders and redraw SVG arrows on `<details>` toggle.
9. **Star Chart defaults & mobile UX (`starchart.html`):**
   - Keep **Observer Horizon** (default **St. Thomas, USVI: `18.3° N, 64.9° W`**) and **GHA 0° Line** enabled by default, and keep circular horizontal sky rotation (`Center SHA`, `☾ Center Moon`, `⊕ Center Horizon`, continuous horizontal drag across `0°/360°`).
   - Keep **Auto** system theme (`prefers-color-scheme: dark` → Night Sky, light → USNO Paper) as default.
   - Preserve the dedicated **full-screen landscape mobile layout** (`body.is-mobile`, `is-mobile-landscape`, and `90°`-CW rotated `is-mobile-portrait`), `56px` Android `◁ ○ □` system nav-bar safe clearance, slim left action rail, and zero-duplication DOM-docked tabbed **Hamburger (`☰`)** drawer (dark-themed in Night Sky mode).
