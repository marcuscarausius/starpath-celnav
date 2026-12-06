---
description: Project instructions, Git/GitHub workflow, architecture rules, and user-validated UI conventions for the Starpath Celestial Navigation Lab.
---

# AGENTS.md — Starpath Celestial Navigation Lab

This file is automatically loaded when working in `c:\Users\mjmrp\starpath`. Keep it concise; read **`HANDOFF.md`** in the repository root whenever you need full module APIs, mathematical derivation notes, Starpath PDF form inventory, or the blueprint for adding new forms.

## Documentation Map
- **`AGENTS.md`** *(this file)* — Always-on rules, repo/GitHub details, and verification commands.
- **`HANDOFF.md`** — Full architecture reference, exported function catalog, math subtleties, Starpath PDF form inventory (Forms 104, 106–111, 117), multi-page expansion blueprint, and known polish items.
- **`README.md`** — Project overview, features, and quick start.
- **Primary references:**
  - Book companion site: https://www.starpath.com/celnavbook/ (*Celestial Navigation* by David Burch)
  - Work Forms PDF: https://www.starpath.com/downloads/Starpath_Work_Forms.pdf

## Git & GitHub Repository
- **Remote (`origin`):** `https://github.com/marcuscarausius/starpath-celnav` (`https://github.com/marcuscarausius/starpath-celnav.git`)
- **Visibility:** **Private**
- **Default branch:** `main`
- **Owner / account:** `marcuscarausius` (`marcuscarausius@gmail.com`)
- **Identity isolation (CRITICAL):** The user's **global** Git config belongs to a *different* account. **Never** run `git config --global` to change `user.name`, `user.email`, or credential helpers. Keep this repo configured strictly via `--local`:
  - `user.name = marcuscarausius`
  - `user.email = marcuscarausius@gmail.com`
  - Repo-local credential helper points to GitHub CLI (`gh auth git-credential`).
- **GitHub CLI:** Installed at `C:\Program Files\GitHub CLI\gh.exe` (use full path if `gh` is not yet on `PATH` in the current shell). Before pushing or running `gh` mutations, confirm `gh auth status` is active as `marcuscarausius`.
- **Fresh clones:** Re-apply repo-local `user.name`, `user.email`, and `[credential "https://github.com"]` helper (exact snippet in `HANDOFF.md`).
- **Safety:** Do not commit credentials, tokens, `.env` files, or scratch artifacts. Confirm before changing repository visibility from Private to Public or rewriting remote history.

## Run & Verification Commands
- **Offline direct open:** Double-click `index.html` (`file://` must continue to work with zero CORS errors).
- **Local dev server:** `node server.js` → serves `http://127.0.0.1:8080/` (`PORT` env var overrides).
  - *Windows note:* A server started inside a sandbox is unreachable from the user's browser or browser subagents; run `server.js` outside the sandbox for live preview.
- **Syntax & unit tests (run after any JS edit):**
  ```powershell
  node --check js/app.js
  node --check js/formulaDocs.js
  node tests/verify.mjs
  ```
  `tests/verify.mjs` runs 59 checks against Jean Meeus *Astronomical Algorithms* benchmarks, lunar tangent-ray exactness, PZX spherical trig, curvature theorem, and preset sanity.

## Architecture Constraints
- **Zero dependencies, zero build step, offline-first:** No `npm` packages, no bundler, no `fetch()`, no external CDN fonts or KaTeX.
- **Classic IIFE modules on `globalThis.CelNav`:** Do **not** convert scripts to `<script type="module">` (breaks `file://` opening and `node:vm` loading in `tests/verify.mjs`).
- **Preserve `<script defer>` load order:** `mathUtils` → `stars` → `ephemeris` → `corrections` → `sightReduction` → `tableGen` → `diagrams` → `formulaDocs` → `presets` → `app`.
- **Shared core vs. page code:** `mathUtils.js`, `stars.js`, `ephemeris.js`, `corrections.js`, `sightReduction.js`, `tableGen.js`, and `diagrams.js` are DOM-independent and meant to be reused across future Starpath form pages.
- **Windows symbol quirk:** Write Aries in HTML as `♈&#xFE0E;` (text variation selector) so Windows renders monochrome ink instead of a purple emoji.

## User-Validated UI & Pedagogical Conventions (Do Not Regress)
Apply these consistently when editing Form 104 or building additional Starpath form pages:
1. **Authentic form boxes:** Keep official Starpath numbered box layouts & standard abbreviations inside boxes so learners build real paper-form muscle memory.
2. **Acronym headers above every section:** Spell out every abbreviation in `<header class="acronym-header guided-only">` immediately above each box group.
3. **Formulae directly below matching boxes:** Use a **full-width single-column vertical Guided layout** (not a cramped sidebar). Render live-substituted formula cards (`.fcard`) and foldable `<details class="tbl-fold">` generated mini-tables directly under their parent boxes, aligned column-for-column and linked via matching `data-flink` tags (`1a`–`6a`) with synchronized coral hover/click highlighting (`.hl-link`).
4. **4-category color-coded box provenance + sticky Color Key:** Combine tint, left border stripe, and icon glyph on every box:
   - `src-ext` (`data-src="ext"`): Green `◎` — External input (watch, sextant, DR, HE)
   - `src-tbl` (`data-src="tbl"`): Amber `ƒ` — Table lookup / precomputed formula
   - `src-calc` (`data-src="calc"`): Blue `=` — Arithmetic calculation on the form
   - `src-copy` (`data-src="copy"`): Lavender `↳` — Copied / carried forward / constant
   Preserve hover/click spotlight filtering on the sticky Color Key bar.
5. **Guided vs. Compact mode + arrow rule:** `body.is-compact` collapses `.guided-only` headers and formula bands into the tight paper form silhouette. Draw **in-band** SVG arrows always, and draw **cross-band** SVG arrows **only** in Compact mode so arrows never cross over inline formula text.
6. **Large responsive typography:** User often views inside a wide/high-res IDE browser pane (~2000 px CSS width shrunk visually). Keep dynamic `--base-px` scaling (`17px–22px`), `rem`-based box tracks/badges, and the `A− / 100% / A+` header control persisted in `localStorage` (`celnav_font_scale`).
7. **Pub. 229 only on Form 104 UI:** Keep Form 104 simplified to Pub. 229 (`0.1′` precision, Bessel `DSD`, `0°–90°` Dec); keep `pub249` math inside `js/sightReduction.js` for test coverage.
8. **Preserve `<details>` state:** Save/restore open state around formula-band re-renders and redraw SVG arrows on `<details>` toggle.
