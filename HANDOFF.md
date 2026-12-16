# Celestial Navigation Lab — Handoff Documentation

**Workspace:** `c:\Users\mjmrp\starpath`  
**Status:** Complete, verified 3-tool celestial navigation suite — **Starpath Form 104 (Pub. 229)** (`index.html`), **Clearing the Lunar Distance (Stark Tables)** (`lunar.html`), and **Interactive USNO Navigational Star Chart** (`starchart.html`) — zero dependencies, zero build step, offline-capable, mobile-ready.  
**Agent entrypoint:** [`AGENTS.md`](AGENTS.md) *(automatically discovered and loaded by Antigravity and compatible agents; links here for full details)*.  
**GitHub repository:** https://github.com/marcuscarausius/starpath-celnav (**Public**, branch `main`, owner `marcuscarausius` / `marcuscarausius@gmail.com`).  
**Live GitHub Pages:** https://marcuscarausius.github.io/starpath-celnav/

---

## 1. Project Purpose & Primary References

An educational, pure-JavaScript celestial navigation web suite that replicates official paper workflows (*Starpath Work Forms*, *Bruce Stark's Lunar Distance Tables*, and the *USNO Navigational Star Chart*) while transparently computing and exposing the **exact astronomical ephemeris and spherical trigonometry** behind printed *Nautical Almanac* and *Pub. 229* tables.

- **Book & Companion Site:** https://www.starpath.com/celnavbook/ (*Celestial Navigation* by David Burch)
- **Work Forms PDF (9 pages):** https://www.starpath.com/downloads/Starpath_Work_Forms.pdf
- **USNO Navigational Star Chart PDF:** https://aa.usno.navy.mil/downloads/navstarchart.pdf
- **Star Names / Nautical Almanac Figure 4 Index:** https://davidburchnavigation.blogspot.com/2019/02/star-names.html
- **Lunar Distance Method:** Bruce Stark, *Tables for Clearing the Lunar Distance and Finding Universal Time by Sextant Observation* (Pages 1–3)

### Implemented Pages & Starpath Form Inventory
| Source / Page | Form / Tool | Description | Status |
|---|---|---|---|
| `Starpath_Work_Forms.pdf` p. 2 | **Form 104** | All sights, using Pub. 229 (0.1′ precision, Bessel DSD) | **Implemented** (`index.html`) |
| Bruce Stark Tables pp. 1–3 | **Lunar Distance** | Clearing the Lunar Distance (Tables K, 1–8, G, WWP/WWRef) | **Implemented** (`lunar.html`) |
| USNO `navstarchart.pdf` + Fig. 4 | **Navigational Star Chart** | Interactive 57 stars + Polaris, live Sun/Moon phase/4 planets, circular rotation, mobile landscape + Hamburger drawer | **Implemented** (`starchart.html`) |
| `Starpath_Work_Forms.pdf` p. 3 | **Form 106** | All sights, using NAO (concise sight reduction) tables | Not started |
| `Starpath_Work_Forms.pdf` p. 4 | **Form 108** | All bodies, Almanac, and NAO tables (combined) | Not started |
| `Starpath_Work_Forms.pdf` p. 5 | **Form 117** | Short forms for LAN and Polaris sights | Not started |
| `Starpath_Work_Forms.pdf` p. 6 | **Form 109** | Solar Index Correction (12 sights, on/off arc + SD check) | Not started |
| `Starpath_Work_Forms.pdf` p. 7 | **Form 107** | Latitude at LAN (Local Apparent Noon) | Not started |
| `Starpath_Work_Forms.pdf` p. 8 | **Form 110** | Latitude by Polaris (`a0`, `a1`, `a2` tables) | Not started |
| `Starpath_Work_Forms.pdf` p. 9 | **Form 111** | Pub. 249, Vol. 1 Selected Stars | Not started |

---

## 2. GitHub Repository, Git Configuration & GitHub Pages

- **Web URL:** https://github.com/marcuscarausius/starpath-celnav
- **HTTPS Remote (`origin`):** `https://github.com/marcuscarausius/starpath-celnav.git`
- **Visibility:** Public (`defaultBranch: main`)
- **GitHub Pages:** Enabled (`build_type: "legacy"`, source `main` `/`, HTTPS enforced):
  - https://marcuscarausius.github.io/starpath-celnav/ (`index.html`)
  - https://marcuscarausius.github.io/starpath-celnav/lunar.html
  - https://marcuscarausius.github.io/starpath-celnav/starchart.html
  - Pushing to `origin main` automatically triggers the `pages-build-deployment` workflow; verify via `gh api repos/marcuscarausius/starpath-celnav/pages/builds/latest`.
- **Account / Email:** `marcuscarausius` (`marcuscarausius@gmail.com`, verified primary)
- **GitHub CLI (`gh`):** Installed at `C:\Program Files\GitHub CLI\gh.exe` (protocol: `https`, authenticated as `marcuscarausius`).
- **Identity isolation:** The machine's global Git config belongs to a separate account. **Always** use repo-local (`--local`) settings inside `c:\Users\mjmrp\starpath` — never run `git config --global`.
- **Re-applying repo-local config on a fresh clone (PowerShell 5.1):**
  ```powershell
  git config --local user.name "marcuscarausius"
  git config --local user.email "marcuscarausius@gmail.com"
  # Append directly so PowerShell 5.1 does not strip empty "" helper reset args:
  Add-Content -Path .git\config -Value "`n[credential `"https://github.com`"]`n`thelper =`n`thelper = !'C:/Program Files/GitHub CLI/gh.exe' auth git-credential"
  git ls-remote --heads origin
  ```

---

## 3. How to Run, Test & Verify

### Run Locally
- **Option A — Static HTTP Server (Node built-in `http`, zero packages):**
  ```powershell
  node c:\Users\mjmrp\starpath\server.js
  # Serves at http://127.0.0.1:8080/ (override port via PORT env var)
  ```
  *Windows sandbox note:* On Windows, an agent-started server inside a sandbox is unreachable from the user's browser or separate subagents; start `server.js` outside the sandbox when browser preview is needed.
- **Option B — Direct Offline File:** Double-click `index.html`, `lunar.html`, or `starchart.html`. No ES modules, no `fetch()`, and no external CDN assets are used, so `file://` works identically to `http://`.

### Automated Verification
```powershell
node --check c:\Users\mjmrp\starpath\js\app.js
node --check c:\Users\mjmrp\starpath\js\lunarApp.js
node --check c:\Users\mjmrp\starpath\js\starChartApp.js
node c:\Users\mjmrp\starpath\tests\verify.mjs
node c:\Users\mjmrp\starpath\tests\verifyLunar.mjs
node c:\Users\mjmrp\starpath\tests\verifyStarChart.mjs
```
- **`tests/verify.mjs` (`60 passed, 0 failed`):**
  1. Sidereal Time (Meeus Ex. 12.a, `1987-04-10 0h UT`): GMST `0.00001′`, GAST `0.00040′`
  2. Sun (Meeus Ex. 25.a, `1992-10-13 0h TD`): RA `0.071′`, Dec `0.025′`, $R$ `0.00005 AU`
  3. Moon (Meeus Ex. 47.a, `1992-04-12 0h TD`): $\lambda, \beta$ `< 0.00001°`, distance `15 m`, HP `0.0006′`
  4. Venus (Meeus Ex. 33.a, `1992-12-20 0h TD`): RA `0.109′`, Dec `0.036′`, dist `0.00015 AU`
  5. Dip (`0.97′√ft` & `1.76′√m`), Bennett refraction (`10°`, `45°`, `90°`), Moon exact tangent-ray vs. two-step augmented SD + PA (`0.00000′` across `5°–88°`, LL & UL), and exact NA two-part split sum
  6. PZX triangle special cases, South/East `Zn` rules, high-altitude Pub. 229 Bessel `DSD` lift, analytic curvature theorem $\partial^2 H_c / \partial \delta^2 = -\tan(H_c)\sin^2(q)$, and equator crossing
  7. Complete star catalog (`58` stars: 57 Almanac + Polaris, `41` Pub. 249 Vol. 1 underlined) & Polaris precession in 2026
  8. All 6 Form 104 presets above horizon (`12°–85°`) + 3-star least-squares twilight fix accuracy (`< 1 nm`)
- **`tests/verifyLunar.mjs` (`70 passed, 0 failed`):**
  1. Stark `Table K`, Gaussian `G`, `Table 7`, `Table 8`, `log Dec` round-trips & published benchmarks
  2. `Table 2` + `Table 3` zero-shift $Q$ identity & `WWP`/`WWRef` exact inverse
  3. `Table 6` low-altitude oblique contraction & Page 3 time-adjustment interpolation
  4. All 6 worked 2026 lunar presets clearing within `0.10′` and recovering planted watch error within `15 s`
  5. Static DOM ID audit (198 IDs) & Windows monochrome Aries check
- **`tests/verifyStarChart.mjs` (`37 passed, 0 failed`):**
  1. All 57 Almanac stars precessed to 2016 match David Burch Figure 4 SHA (`≤ 0.51°`) and Dec (`≤ 0.50°`), plus unique numbers `0..57` and `41` Pub. 249 flags
  2. All 50 USNO constellations (277 line segments) resolve cleanly & all 58 stars have explicit label layout offsets
  3. Exact `0.00000°` ephemeris parity with `CelNav.Ephemeris.getAlmanacData` for Sun, Moon, Venus, Mars, Jupiter, Saturn, Sirius, and Elnath
  4. Lunar phase illumination, waxing/waning, bright-limb P.A. χ across New / First Quarter / Full / Last Quarter, and NaN-free SVG paths
  5. Planetary magnitude, conjunction geometry, Observer Zenith (`90.00000°`), standard & circularly rotated (`leftSha = 197°`) Ecliptic and Observer Horizon curves (`0.00000°` max `|Hc|`)
  6. Static DOM ID audit (`101` IDs in `starChartApp.js` vs `starchart.html`) & Windows monochrome Aries check

---

## 4. Architecture & Coding Conventions

- **Zero-dependency offline pattern:** Every JS file is an IIFE accepting `(typeof globalThis !== 'undefined' ? globalThis : window)` and attaching onto `globalThis.CelNav.<Module>`.
- **Why not `<script type="module">`?** So every page runs both via `file://` without CORS errors and inside `node:vm` tests without a bundler.
- **Required `<script defer>` load orders:**
  - `index.html`: `mathUtils` → `stars` → `ephemeris` → `corrections` → `sightReduction` → `tableGen` → `diagrams` → `formulaDocs` → `presets` → `app`
  - `lunar.html`: `mathUtils` → `stars` → `ephemeris` → `corrections` → `sightReduction` → `lunarEngine` → `lunarTableGen` → `lunarFormulaDocs` → `lunarDiagrams` → `lunarPresets` → `lunarApp`
  - `starchart.html`: `mathUtils` → `stars` → `ephemeris` → `sightReduction` → `starChartData` → `starChartEngine` → `starChartApp`
- **Offline typography & math:** Uses stacked CSS fractions (`.mfrac > .mnum + .mden`) and system serif/sans/mono stacks (`Georgia`, `Segoe UI`, `Cascadia Mono` / `Consolas`) — no external KaTeX or font CDNs.
- **Unicode symbol quirk on Windows:** Always write Aries as `♈&#xFE0E;` (with U+FE0E text variation selector) in HTML strings so Windows renders monochrome ink rather than a purple emoji.

---

## 5. File Inventory & Module API

| File | Scope | Key Exports / Responsibilities |
|---|---|---|
| `AGENTS.md` | Agent entrypoint | Auto-loaded always-on workspace instructions, GitHub/Pages rules, architecture constraints, UX conventions, verification commands. |
| `HANDOFF.md` | Deep reference | This file — module APIs across all 3 pages, math notes, PDF form inventory, roadmap. |
| `README.md` | Overview | User-facing project overview, live GitHub Pages links, features, quick start, test commands. |
| `.gitignore` | Git hygiene | Ignores OS/editor files, logs, temp folders, and `.env*`. |
| `server.js` | Dev server | Minimal Node static HTTP server bound to `127.0.0.1:8080` with path-traversal guard. |
| `styles.css` | Shared base CSS | Archival maritime paper/navy palette, 4-category source colors (`--c-ext-*`, `--c-tbl-*`, `--c-calc-*`, `--c-copy-*`), `.btn-nav-link`, responsive `rem` grids, Compact mode, `.fcard`, SVG diagram styles, `@media print`. |
| `js/mathUtils.js` | **Shared core** | `sinD/cosD/tanD/asinD/acosD/atan2D`, `wrap360`, `wrap180`, `roundTo`, `degToDM`, `degToDM360`, `dmToDeg`, `fmtMin`, `fmtSignedMin`, `fmtDM`, `fmtDM360`, `fmtHMS`, `computeUTC`, `secToHMS`, `num`, `pad2`, `formatReadableDate`. |
| `js/stars.js` | **Shared core** | Complete verified SIMBAD / Hipparcos J2000.0 catalog of all **57 Nautical Almanac Selected Stars (#1–#57) + Polaris (#0)** with `{ no, name, bayer, constellation, mag, magLabel?, magTier, pub249, raDeg, decDeg, pmRaMas, pmDecMas }`. |
| `js/ephemeris.js` | **Shared core** | `julianDate`, `deltaT`, `nutationAndObliquity`, `siderealTime`, `eclipticToEquatorial`, `sunPosition`, `moonPosition` (60+60 ELP terms), `heliocentricJ2000`, `solveKepler`, `planetPosition`, `precessEquatorialJ2000`, `applyNutationAndAberration`, `starPosition`, `getAlmanacData`, `signedDecRate`. |
| `js/corrections.js` | **Shared core** | `computeDip`, `computeRefraction` (Bennett + Table A4 T/P), `computeAltitudeCorrections` (Sun/Moon/Planet/Star + exact Moon tangent-ray & NA two-part split), `computeIncrements` (3 base rates + `m+0.5` midpoint toggle). |
| `js/sightReduction.js` | **Shared core** | `chooseAssumedPosition`, `solvePZX`, `zToZn`, `computeSightReductionTables` (`.pub229` & `.pub249`), `computeIntercept`, `moveAlongBearing`, `computeFix` (2D least-squares + RMS cocked-hat). |
| `js/tableGen.js` | **Shared core** | Mini-replica HTML tables for Form 104: `renderDipTable`, `renderDailyPageTable`, `renderYellowPagesTable`, `renderAltCorrTable`, `renderSightReductionTable`. |
| `js/diagrams.js` | **Shared core** | `renderPlottingSheet` (Mercator SVG, AP/DR LOPs, equal-altitude circle, Fix Log) & `renderPZXSphere` (3D rotatable orthographic SVG). |
| `index.html`, `js/formulaDocs.js`, `js/presets.js`, `js/app.js` | **Form 104 Lab** | Guided/Compact Form 104 (Pub. 229) UI, linked formula cards `1a`–`6a`, 6 worked presets, Fix Log, SVG flow arrows, Color Key spotlighting. |
| `lunar.html`, `lunar.css`, `js/lunarEngine.js`, `js/lunarTableGen.js`, `js/lunarFormulaDocs.js`, `js/lunarDiagrams.js`, `js/lunarPresets.js`, `js/lunarApp.js` | **Stark Lunar Lab** | Guided/Compact Bruce Stark Lunar Distance Forms (Pages 1–3), exact & Stark-rounded Tables K/1–8/G/WWP/WWRef/Table 6, 6 worked 2026 lunar presets, interactive lunar clearing diagrams. |
| `starchart.html`, `starchart.css` | **Star Chart UI** | Interactive USNO Navigational Star Chart plate (desktop + auto-detected full-screen landscape mobile stage with `56px` Android nav-bar clearance & 3-tab Hamburger drawer), Auto/Paper/Night themes, Solar System strip, Inspector, Figure 4 table. |
| `js/starChartData.js` | **Star Chart data** | 261 verified SIMBAD J2000 companion stars, 50 dashed USNO constellation stick-figure polylines, hand-tuned label offsets for all 58 stars, and 7 sky region presets. |
| `js/starChartEngine.js` | **Star Chart engine** | `computeSkySnapshot`, `computeLunarPhase` (Meeus Ch. 48 illumination, age, bright-limb P.A. χ), `computePlanetMagnitude` (Meeus Ch. 41), `computeSolarElongation`, `buildMoonLitPath`, `renderMoonPhaseSvg`, `computeEclipticCurve`, `computeHorizonCurve`. |
| `js/starChartApp.js` | **Star Chart ctrl** | Pointer-anchored wheel/pinch zoom (`1×–12×`), click-drag pan & continuous 360° circular horizontal rotation (`centerSha`), dynamic subdividing SHA/Dec rulers, St. Thomas Observer Horizon & GHA 0° defaults, live `prefers-color-scheme` Auto theme, zero-duplication mobile DOM docking & Hamburger drawer, Fullscreen + landscape lock. |
| `tests/verify.mjs`, `tests/verifyLunar.mjs`, `tests/verifyStarChart.mjs` | **Test suites** | 167 automated mathematical, preset, constellation, lunar phase, rotation, and DOM ID verification checks. |

---

## 6. User-Validated Design Decisions (Do Not Regress!)

1. **Large, high-contrast desktop typography:** Dynamic `--base-px` (`Math.max(17, Math.min(22, window.innerWidth * 0.0108)) * fontScale / 100`) with `A− / 100% / A+` persisted in `localStorage` (`celnav_font_scale`). Mobile mode on `starchart.html` switches `--base-px` cleanly to `14px` for compact drawer legibility.
2. **Full-width vertical guided layout (Form 104 & Lunar):** Single generous centered column (`max-width: 1620px`) with acronym headers above and visually linked formula cards (`.fcard`, `data-flink`) directly beneath matching boxes.
3. **Four-category color-coded box provenance + sticky Color Key:** `src-ext` (`◎`), `src-tbl` (`ƒ`), `src-calc` (`=`), `src-copy` (`↳`) with hover/click spotlighting.
4. **Guided vs. Compact toggle & arrow rule:** `body.is-compact` hides `.guided-only` elements; cross-band SVG flow arrows draw only in Compact mode.
5. **Pub. 229 only on Form 104 UI:** `0.1′` precision, Bessel `DSD`, full `0°–90°` Dec (keeping `.pub249` math in `sightReduction.js` for tests).
6. **Star Chart defaults & circular rotation (`starchart.html`):**
   - **Observer Horizon** ON by default at **St. Thomas, USVI (`18.3° N, 64.9° W`)** and **GHA 0° Line** ON by default.
   - **Circular horizontal rotation (`state.centerSha`):** Allows centering the Moon (`☾ Center Moon`), Observer Horizon (`⊕ Center Horizon`), Sun (`☉ Center Sun`), or any `0°–360°` SHA via slider/buttons or continuous drag past chart edges — keeping curves (`computeEclipticCurve`, `computeHorizonCurve`), grid, rulers, and constellations (like Pegasus's Great Square) completely seam-free.
7. **Star Chart Mobile Full-Screen Landscape Mode & System Theme:**
   - Detects phones automatically (`detectMobileDevice`, plus `?mobile=1/0` and manual `Desktop UI` / `Mobile Full-Screen` toggles).
   - Displays **only** the Navigational Star Chart + `46px` left quick rail (`☰`, `☾`, `⊕`, `+`, `−`, `1×`, `⛶`) in landscape orientation (`SHA` along the long phone axis, `Dec` along the short axis), auto-rotating `90°` CW in portrait so it works immediately even before turning the phone, and reserving `max(env(safe-area-inset-*), 56px)` on the Android `◁ ○ □` nav-bar edge.
   - Uses `prefers-color-scheme: dark` (`Auto` default) to pick **Night Sky** vs **USNO Paper** (including dark night-vision styling for the slide-over Hamburger drawer and `<meta name="theme-color">`).
   - Uses **DOM docking** (`dockControlsForMode`) to move single-instance controls cleanly between desktop layout and the 3-tab mobile drawer (`Time & Epochs`, `Pos, Layers & Sky`, `Bodies & 57 Stars`) with zero duplicated IDs.

---

## 7. Key Mathematical Subtleties Already Handled

- **`ΔT = TT − UT1`:** `siderealTime` evaluates Earth's rotation angle (`GMST`) using `jdUT`, while Sun/Moon/planets/nutation use `jde = jdUT + deltaT / 86400` (`69.2 s` plateau for `2017–2027`).
- **Declination `d` sign convention (`signedDecRate`):** `+` when `|Dec|` increases away from the equator and `−` when decreasing toward or crossing the equator.
- **Exact Moon tangent-ray altitude correction:** $\sin(H_o - H_1) = \sin(\text{HP})(\cos H_1 \pm k)$, $k = 0.2725076$, decomposed cleanly into Form 104's two rows + `−30.0′` UL shift.
- **Bessel Double Second Difference (`DSD`):** Steps across equator cleanly at `decWholeDeg === 0`, matching analytic concavity $\partial^2 H_c / \partial \delta^2 = -\tan(H_c)\sin^2(q)$.
- **Singularity-free Azimuth Angle `Z`:** Uses `atan2D` with meridian angle $t \in [0^\circ, 180^\circ]$.
- **Moon phase & bright-limb orientation (`starChartEngine.js`):** Computes exact elongation $\psi$, selenocentric phase angle $i$, illuminated fraction $k = (1 + \cos i)/2$, and bright-limb position angle $\chi$ (Meeus Ch. 48 eq. 48.5); rotating the canonical top-lit SVG terminator by `−χ` points the Moon's illuminated limb directly toward the Sun on the rectangular sky chart (N = up, E = left, W = right).
- **Circular rotation seam handling:** Curves sample monotonically across `u ∈ [0°, 360°]` from `leftSha = wrap360(centerSha − 180)` so `<polyline>` never draws a wrap-back line across the chart; constellation segments crossing `|x2 − x1| > WORLD_W / 2` split cleanly at both edges (`x = 0` and `x = WORLD_W`).

---

## 8. Roadmap for Additional Starpath Form Pages

The shared math layer (`mathUtils`, `stars`, `ephemeris`, `corrections`, `sightReduction`, `tableGen`, `diagrams`) is decoupled from page DOM IDs and ready for further forms:

1. **Form 109 — Solar Index Correction:** 12-row on-arc/off-arc measurement table computing `IC = (off − on) / 2` and `SD_check = (on + off) / 4` vs. live `sunPosition(jde).sd`.
2. **Form 107 — Latitude at LAN (Noon Sight):** Peak `Hs-max → Ha → Ho → z = 90° − Ho`, `Lat = |z ± Dec|`, plus 2-step Newton LAN UTC predictor and meridian cross-section SVG.
3. **Form 110 — Latitude by Polaris:** `Ho − 1° + a0 + a1 + a2` spherical expansion around the North Celestial Pole compared against exact `solvePZX`.
4. **Form 117 — Short LAN + Polaris Combined:** Compact single-sheet pairing Forms 107 & 110.
5. **Form 106 / Form 108 — Concise NAO Sight Reduction Tables:** Decomposes PZX into two right spherical triangles (Napier's rules: `A, B, F, P, Z1, Z2`, `C1, C2`).
6. **Form 111 — Pub. 249 Vol. 1 (Selected Stars):** Precomputes the 7 best stars visible for integer `(Lat, LHA ♈︎)` using the 41 `pub249: true` stars already flagged in `js/stars.js`.

---

## 9. Known Minor Polish Items & Future Enhancements

- **Plotting Sheet label nudge (`js/diagrams.js`):** On the Form 104 `Sun LL` preset, the `→ Zn 85.2°` text slightly touches the dashed azimuth line near AP; offset slightly perpendicular to the bearing ray.
- **Manual `a-Lon` editing (Form 104):** Allow manual `a-Lon` entry in Manual Practice mode to drill the `00′ W / 60′ E` rule directly.
- **Persistence / Export:** Persist Form 104 `savedSights` Fix Log (and optional custom observer Lat/Lon on `starchart.html`) in `localStorage`, plus running-fix LOP advancement.
- **Mobile layouts for Form 104 & Lunar Distance:** Bring responsive mobile drawer patterns to `index.html` and `lunar.html` if needed for tablet/phone use on deck.
