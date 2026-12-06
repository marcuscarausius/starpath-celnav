# Celestial Navigation Lab — Handoff Documentation

**Workspace:** `c:\Users\mjmrp\starpath`  
**Status:** Complete, verified **Starpath Form 104 (Pub. 229)** interactive web app (zero dependencies, zero build step, offline-capable).  
**Agent entrypoint:** [`AGENTS.md`](AGENTS.md) *(automatically discovered and loaded by Antigravity and compatible agents; links here for full details)*.  
**GitHub repository:** https://github.com/marcuscarausius/starpath-celnav (**Private**, branch `main`, owner `marcuscarausius` / `marcuscarausius@gmail.com`).

---

## 1. Project Purpose & Primary References

An educational, pure-JavaScript celestial navigation web app that replicates the **Starpath Work Forms** workflow while transparently displaying and executing the **exact mathematical formulae precomputed into the printed tables** (*Nautical Almanac* and *Pub. 229*).

- **Book & Companion Site:** https://www.starpath.com/celnavbook/ (*Celestial Navigation* by David Burch)
- **Work Forms PDF (9 pages):** https://www.starpath.com/downloads/Starpath_Work_Forms.pdf

### Inventory of Forms in `Starpath_Work_Forms.pdf`
| PDF Page | Form | Description | Status |
|---|---|---|---|
| p. 1 | Cover | Table of contents | Reference |
| p. 2 | **Form 104** | All sights, using Pub. 249 or Pub. 229 *(simplified here to Pub. 229)* | **Implemented** (`index.html`) |
| p. 3 | **Form 106** | All sights, using NAO (concise sight reduction) tables | Not started |
| p. 4 | **Form 108** | All bodies, Almanac, and NAO tables (combined) | Not started |
| p. 5 | **Form 117** | Short forms for LAN and Polaris sights | Not started |
| p. 6 | **Form 109** | Solar Index Correction (12 sights, on/off arc + SD check) | Not started |
| p. 7 | **Form 107** | Latitude at LAN (Local Apparent Noon) | Not started |
| p. 8 | **Form 110** | Latitude by Polaris (`a0`, `a1`, `a2` tables) | Not started |
| p. 9 | **Form 111** | Pub. 249, Vol. 1 Selected Stars | Not started |

---

## 2. GitHub Repository & Git Configuration

- **Web URL:** https://github.com/marcuscarausius/starpath-celnav
- **HTTPS Remote (`origin`):** `https://github.com/marcuscarausius/starpath-celnav.git`
- **Visibility:** Private (`defaultBranch: main`)
- **Account / Email:** `marcuscarausius` (`marcuscarausius@gmail.com`, verified primary)
- **GitHub CLI (`gh`):** Version `2.106.1` installed via `winget` at `C:\Program Files\GitHub CLI\gh.exe` (protocol: `https`, authenticated as `marcuscarausius`).
- **Identity isolation:** The machine's global Git config is assigned to a separate account. **Always** use repo-local (`--local`) settings inside `c:\Users\mjmrp\starpath` — never run `git config --global`.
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
- **Option B — Direct Offline File:** Double-click `index.html` (`file:///c:/Users/mjmrp/starpath/index.html`). No ES modules, no `fetch()`, and no external CDN assets are used, so `file://` works identically to `http://`.

### Automated Verification
```powershell
node --check c:\Users\mjmrp\starpath\js\app.js
node --check c:\Users\mjmrp\starpath\js\formulaDocs.js
node c:\Users\mjmrp\starpath\tests\verify.mjs
```
- **Current result:** `59 passed, 0 failed`.
- `tests/verify.mjs` loads the browser scripts into Node's global context via `node:vm` and verifies:
  1. Sidereal Time (Meeus Ex. 12.a, `1987-04-10 0h UT`): GMST `0.00001′`, GAST `0.00040′`
  2. Sun (Meeus Ex. 25.a, `1992-10-13 0h TD`): RA `0.071′`, Dec `0.025′`, $R$ `0.00005 AU`
  3. Moon (Meeus Ex. 47.a, `1992-04-12 0h TD`): $\lambda, \beta$ `< 0.00001°`, distance `15 m`, HP `0.0006′`
  4. Venus (Meeus Ex. 33.a, `1992-12-20 0h TD`): RA `0.109′`, Dec `0.036′`, dist `0.00015 AU`
  5. Dip (`0.97′√ft` & `1.76′√m` parity), Bennett refraction (`10°`, `45°`, `90°`), Moon exact tangent-ray vs two-step augmented SD + PA (`0.00000′` across `5°–88°`, LL & UL), and exact NA two-part split sum
  6. PZX triangle special cases, South/East `Zn` rules, high-altitude Pub. 229 Bessel `DSD` lift, analytic curvature theorem $\partial^2 H_c / \partial \delta^2 = -\tan(H_c)\sin^2(q)$ (`0.00000′/deg²` error vs finite difference), and equator crossing (`d0 = 0°`)
  7. Star catalog count (`33`) & Polaris precession in 2026
  8. All 6 worked presets above horizon (`12°–85°`) + 3-star least-squares twilight fix accuracy (`< 1 nm` of true position)

---

## 4. Architecture & Coding Conventions

- **Zero-dependency offline pattern:** Every JS file is an IIFE accepting `(typeof globalThis !== 'undefined' ? globalThis : window)` and attaching onto `globalThis.CelNav.<Module>`.
- **Why not `<script type="module">`?** So `index.html` runs both via `file://` without CORS errors and inside `node:vm` tests without a bundler.
- **Required `<script defer>` load order** (in `index.html`):
  1. `js/mathUtils.js` → `CelNav.MathUtil`
  2. `js/stars.js` → `CelNav.STARS`
  3. `js/ephemeris.js` → `CelNav.Ephemeris` *(depends on `MathUtil`, `STARS`)*
  4. `js/corrections.js` → `CelNav.Corrections` *(depends on `MathUtil`)*
  5. `js/sightReduction.js` → `CelNav.SightReduction` *(depends on `MathUtil`)*
  6. `js/tableGen.js` → `CelNav.TableGen` *(depends on `MathUtil`, `Ephemeris`, `Corrections`, `SightReduction`)*
  7. `js/diagrams.js` → `CelNav.Diagrams` *(depends on `MathUtil`, `SightReduction`)*
  8. `js/formulaDocs.js` → `CelNav.FormulaDocs` *(depends on `MathUtil`, `TableGen`)*
  9. `js/presets.js` → `CelNav.Presets` *(depends on `MathUtil`, `Ephemeris`, `Corrections`, `SightReduction`)*
  10. `js/app.js` → Form 104 page controller *(boots on `DOMContentLoaded`)*
- **Offline typography & math:** Uses stacked CSS fractions (`.mfrac > .mnum + .mden`) and system serif/sans/mono stacks (`Georgia`, `Segoe UI`, `Cascadia Mono` / `Consolas`) — no external KaTeX or font CDNs.
- **Unicode symbol quirk on Windows:** Always write Aries as `♈&#xFE0E;` (with U+FE0E text variation selector) in HTML strings so Windows renders monochrome ink rather than a purple emoji.

---

## 5. File Inventory & Module API

| File | Scope | Key Exports / Responsibilities |
|---|---|---|
| `AGENTS.md` | Agent entrypoint | Auto-loaded always-on workspace instructions, GitHub identity rules, architecture constraints, UX conventions, verification commands. |
| `HANDOFF.md` | Deep reference | This file — module APIs, math notes, PDF form inventory, multi-form expansion blueprint, polish backlog. |
| `README.md` | Overview | User-facing project overview, features, quick start, and repository links. |
| `.gitignore` | Git hygiene | Ignores OS/editor files, logs, temp folders, and `.env*`. |
| `index.html` | Form 104 UI | Header (`A−/100%/A+`, Add LOP, Print), preset bar, control ribbon, sticky Color Key + jump links, Guided Sections `1`, `2`, `3`, `4–6` (acronym headers + Form 104 boxes + inline formula tether divs), accuracy comparison strip, side-by-side Visual Lab (`#sec-visuals`). |
| `styles.css` | Theme & layout | Archival maritime paper/navy palette, 4-category source colors (`--c-ext-*`, `--c-tbl-*`, `--c-calc-*`, `--c-copy-*`), responsive `rem`-based grids, Compact mode (`body.is-compact`), inline `.fcard` styling, SVG diagram styles, `@media print` stylesheet. |
| `server.js` | Dev server | Minimal Node static HTTP server bound to `127.0.0.1:8080` with path-traversal guard. |
| `js/mathUtils.js` | **Shared core** | `sinD/cosD/tanD/asinD/acosD/atan2D`, `wrap360`, `wrap180`, `roundTo`, `degToDM`, `degToDM360`, `dmToDeg`, `fmtMin`, `fmtSignedMin`, `fmtDM`, `fmtDM360`, `fmtHMS`, `computeUTC`, `secToHMS`, `num`, `pad2`, `formatReadableDate`. |
| `js/stars.js` | **Shared core** | Array of 33 Hipparcos J2000 stars (all 21 1st-mag stars + Polaris + major 2nd-mag stars) with `{ no, name, bayer, mag, raDeg, decDeg, pmRaMas, pmDecMas }`. |
| `js/ephemeris.js` | **Shared core** | `julianDate`, `deltaT`, `nutationAndObliquity`, `siderealTime`, `eclipticToEquatorial`, `sunPosition`, `moonPosition` (60+60 ELP terms), `heliocentricJ2000`, `solveKepler`, `planetPosition`, `precessEquatorialJ2000`, `applyNutationAndAberration`, `starPosition`, `getAlmanacData`, `signedDecRate`. |
| `js/corrections.js` | **Shared core** | `computeDip`, `computeRefraction` (Bennett + Table A4 T/P), `computeAltitudeCorrections` (Sun/Moon/Planet/Star + exact Moon tangent-ray & NA two-part split), `computeIncrements` (3 base rates + `m+0.5` midpoint toggle). |
| `js/sightReduction.js` | **Shared core** | `chooseAssumedPosition`, `solvePZX`, `zToZn`, `computeSightReductionTables` (returns both `.pub229` and `.pub249`), `computeIntercept`, `moveAlongBearing`, `computeFix` (2D least-squares normal equations + RMS cocked-hat error). |
| `js/tableGen.js` | **Shared core** | Mini-replica HTML tables generated live from the math engines: `renderDipTable`, `renderDailyPageTable`, `renderYellowPagesTable`, `renderAltCorrTable`, `renderSightReductionTable`. |
| `js/diagrams.js` | **Shared core** | `renderPlottingSheet` (Mercator SVG, AP LOP, Direct-DR LOP, exact equal-altitude spherical circle arc, saved multi-sight Fix) & `renderPZXSphere` (3D orthographic SVG rotatable via `viewAz`/`viewEl`). |
| `js/formulaDocs.js` | Form 104 docs | `renderBox1Formulas`, `renderBox2Formulas`, `renderBox3Formulas`, `renderBottomFormulas` — builds `.fcard` HTML tagged `1a`–`6a` with live substituted values and foldable `<details class="tbl-fold">` mini-tables. |
| `js/presets.js` | Form 104 data | `synthesizeHs` (inverts Dip + Alt Corrections from a known true ship position) + `getPresets()` (`sun-morning`, `moon-ul`, `venus-pm`, `high-alt-dsd`, `canopus-south`, `star-fix-pack`). |
| `js/app.js` | Form 104 ctrl | Manages `state`, Formula/Manual/Hybrid per-section modes, `Guided`/`Compact` mode, `<details>` open-state preservation across live updates, dynamic SVG flow arrows, `data-flink` hover/click highlighting, Color Key spotlighting, `localStorage` font scale, 3D sphere drag, Fix Log. |
| `tests/verify.mjs` | Test suite | 59 automated mathematical & preset sanity checks. |

---

## 6. User-Validated Design Decisions (Do Not Regress!)

These design choices came directly from iterative user feedback during this project and should be preserved on **Form 104** and carried over to any **new form pages**:

1. **Large, high-contrast typography:** The user frequently views the app inside a wide/high-res IDE browser pane (~`1997×1866` CSS px scaled down on screen). `--base-px` is computed dynamically in `app.js` (`Math.max(17, Math.min(22, window.innerWidth * 0.0108)) * fontScale / 100`), with an `A− / 100% / A+` header control (`75%–160%`, saved to `localStorage` key `celnav_font_scale`). All box widths/heights and badges use `rem` units so zooming scales proportionally.
2. **Full-width vertical guided layout (not a narrow sidebar):** Putting Form 104 in a single generous centered column (`max-width: 1620px`) prevents cramped text and lets formula cards sit immediately beneath their boxes.
3. **Acronym decoder header above every section:** Keep authentic Starpath box abbreviations inside the boxes (so the user builds muscle memory for the real PDF), and spell out **every** abbreviation in a `<header class="acronym-header guided-only">` right above each group.
4. **Formulae directly beneath matching boxes + synchronized highlighting:**
   - Formula cards (`data-flink="1a"`, etc.) live directly below the boxes they govern inside `.formula-tether`.
   - Matching callout pills (`.ctag`) sit inside the Form 104 cells.
   - Hovering or clicking either a box or its card highlights both with `.hl-link` (coral outline).
   - Badge text inside `.fcard-head` is intentionally short (`Table Formula`, `Calculation`, `Carried`) with `flex-wrap: wrap` and `.fcard-titles { flex: 1 1 10rem; }` so 3-column card headers stay on 1–2 crisp lines.
5. **Four-category color-coded box provenance (color + left bar + icon glyph):**
   - `src-ext` (`data-src="ext"`): **Green `◎`** — External Input (watch, sextant, DR, boat log, height of eye)
   - `src-tbl` (`data-src="tbl"`): **Amber `ƒ`** — Table Lookup / Formula (*Nautical Almanac*, *Pub. 229*)
   - `src-calc` (`data-src="calc"`): **Blue `=`** — Arithmetic Calculation on the form
   - `src-copy` (`data-src="copy"`): **Lavender `↳`** — Copied / Carried Forward / Fixed Constant (`−30′` Moon UL)
   - Always include the sticky **Color Key** bar with hover/click spotlighting (`filter-active filter-<type>`).
6. **Guided vs. Compact Form 104 toggle:** `body.is-compact` hides `.guided-only` elements so all 6 boxes snap tightly together like the printed PDF. **Important:** `drawFlowArrows()` draws only *in-band* arrows (`HE → DIP`, `Z → Zn`) in Guided mode, and draws *cross-band* arrows (`HP → add corr`, `LHA → Box 4`, `Hc → Hc [A]`) **only** in Compact mode so arrows never slice over formula text.
7. **Pub. 229 only in Form 104 UI:** Because Pub. 249 (Vols. 2–3) and Pub. 229 precompute the exact same two spherical-trigonometry equations from the same *Nautical Almanac*, the UI uses **Pub. 229** exclusively (`0.1′` / `0.1°` precision, Bessel `DSD`, full `0°–90°` declination range). Keep a concise explanatory note in card `5a`. (`SightReduction.computeSightReductionTables()` still computes `.pub249` for backwards compatibility with `tests/verify.mjs`.)
8. **Preserve `<details>` state on input changes:** Call `captureDetailsState` / `restoreDetailsState` around formula-band `innerHTML` re-renders, and re-run `drawFlowArrows()` inside `<details>` `toggle` listeners.

---

## 7. Key Mathematical Subtleties Already Handled

- **`ΔT = TT − UT1`:** `siderealTime` evaluates Earth's rotation angle (`GMST`) using `jdUT`, while Sun/Moon/planets/nutation use `jde = jdUT + deltaT / 86400` (`69.2 s` plateau for `2017–2027`).
- **Declination `d` sign convention (`signedDecRate`):** In the *Nautical Almanac*, `d` is `+` if `|Dec|` *increases* away from the equator and `−` if `|Dec|` *decreases* toward it (including equator crossings, where `d = −(|Dec_h| + |Dec_{h+1}|) × 60`).
- **Exact Moon tangent-ray altitude correction:** $\sin(H_o - H_1) = \sin(\text{HP})(\cos H_1 \pm k)$ where $H_1 = H_a - R(H_a)$ and $k = 0.2725076$. Simultaneously captures parallax, semi-diameter, and augmentation with zero approximation. Decomposed into Form 104's two rows around `HP0 = 54.0'` (`tableShiftOffset = 1.9'` for `Ha ≥ 35°`, `0.3'` below) plus `−30.0'` for Upper Limb so `main + add + moonUlSub === totalCorrMin` to machine precision.
- **Bessel Double Second Difference (`DSD`):** $\text{DSD} = d_{\text{upper}} - d_{\text{lower}}$ (stepping across the equator properly when `decWholeDeg === 0`). Because $\partial^2 H_c / \partial \delta^2 = -\tan(H_c)\sin^2(q) \le 0$ for $0^\circ < H_c < 90^\circ$, $\text{dsd corr.} = +\frac{n(1-n)}{4}\text{DSD}$ is always positive above the horizon.
- **Singularity-free Azimuth Angle `Z`:** Uses `atan2D(cosDec * sinT, cosPhi * sinDec - sinPhi * cosDec * cosLHA)` with meridian angle $t \in [0^\circ, 180^\circ]$ so `Z` always lands safely in `[0°, 180°]` without `acos` roundoff near `0°` or `180°`.
- **Planets:** Standish (1992) Table 1 elements (1800–2050 AD), Earth corrected from Earth-Moon barycenter using `moonPosition` (`1 / 82.30056`), 2-step light-time iteration (`τ = Δ / c`), Schlyter/Meeus 5:2 Jupiter–Saturn mutual perturbation terms, J2000 → date precession + nutation + aberration.

---

## 8. Blueprint for Building Additional Starpath Form Pages

The entire math layer (`mathUtils`, `stars`, `ephemeris`, `corrections`, `sightReduction`, `tableGen`, `diagrams`) is already decoupled from Form 104 DOM IDs.

### Recommended Multi-Page Structure (When Adding a 2nd Form)
- Extract shared chrome/legend/formula-card/color-key rules from `styles.css` into `css/shared.css`, keeping form-specific box grids in `css/form104.css`, `css/form107.css`, etc.
- Extract small shared UI helpers (`applyFontScale`, legend spotlighting, `data-flink` hover linking, `<details>` state preservation, top form-switcher nav bar) into `js/uiShared.js`.
- Keep each page as a standalone HTML file (`index.html` or `form104.html`, `form107.html`, `form110.html`, `form109.html`, `form106.html`, etc.) with standard `<script defer>` tags so `file://` compatibility is preserved.

### Easiest-to-Hardest Order for Next Forms
1. **Form 109 — Solar Index Correction** *(zero new astronomy)*: 12-row on-arc/off-arc measurement table computing `IC = (off − on) / 2` and verifying observer consistency via `SD_check = (on + off) / 4` vs. live orbital `sunPosition(jde).sd`!
2. **Form 107 — Latitude at LAN (Noon Sight)** *(reuses `Ephemeris`, `Corrections`, `TableGen`)*: Peak `Hs-max → Ha → Ho → z = 90° − Ho`, Sun `Dec` at UTC of LAN, plus `Lat = |z ± Dec|` (plus **LAN prediction helper**: solve `GHA_sun(t) = Lon_W` via 2 Newton steps to predict exact UTC of meridian passage, and Form 117's `Lon at LAN = GHA_sun` with sensitivity note `1 min = 15′`!). Great accompanying SVG: meridian cross-section diagram showing Equator, Zenith, Horizon, `Dec`, `z`, and `Lat`.
3. **Form 110 — Latitude by Polaris** *(needs small `computePolarisTerms` helper)*: Uses `GHA ♈︎ → LHA ♈︎` (already in `ephemeris.js`!), `Ho − 1° + a0 + a1 + a2`. Precompute the famous 3-term spherical expansion of Polaris's altitude around the North Celestial Pole (`p = 90° − δ ≈ 37.6′`):
   $$\varphi \approx H_o - p\cos t + \frac{1}{2} p^2 \sin^2 t \tan H_o$$
   shifted by `+1°` into `a0(LHA ♈︎)`, `a1(Lat, LHA ♈︎)`, and `a2(Month, LHA ♈︎)` so every table entry is positive — and compare directly against exact `solvePZX`!
4. **Form 117 — Short LAN + Polaris Combined:** Compact single-sheet pairing Forms 107 & 110.
5. **Form 106 / Form 108 — Concise NAO Sight Reduction Tables:** Decomposes the PZX triangle into **two right spherical triangles** using a dropped perpendicular from body `X` to the meridian (Napier's rules!), producing auxiliary angles `A, B, F, P, Z1, Z2` and interpolation corrections `C1, C2`. (Form 106 is the sight-reduction-only sheet; Form 108 prepends Boxes 1–3 from Form 104.)
6. **Form 111 — Pub. 249 Vol. 1 (Selected Stars):** Precomputes the 7 best stars visible for integer `(Lat, LHA ♈︎)` and adds a precession/nutation correction note (`+1′–2′` per epoch offset).

---

## 9. Known Minor Polish Items & Future Enhancements

- **Plotting Sheet label nudge (`js/diagrams.js`):** On the `Sun LL` preset, the `→ Zn 85.2°` text slightly touches the dashed azimuth line near AP; offset it slightly perpendicular to the bearing ray (`pxU, pyU`).
- **Complete the 57 Nautical Almanac Selected Stars (`js/stars.js`):** Currently holds 33 verified Hipparcos J2000 stars (all 21 1st-mag + Polaris + 11 key 2nd-mag). Adding the remaining 24 (verify exact Hipparcos J2000 coordinates + proper motions) completes the official Almanac list.
- **Manual `a-Lon` editing:** In Manual Practice mode, `a-Lon` is still auto-chosen from GHA to yield integer `LHA`; allowing manual `a-Lon` entry lets learners practice the `00′ W / 60′ E` rule directly.
- **Persistence / Export:** Persist `savedSights` Fix Log and current sight inputs in `localStorage` (and/or serialize into URL hash or JSON export) plus running-fix advancement (advance an earlier LOP along course & speed by `Δt` hours!).
- **Venus phase defect & Moon oblateness:** Mentioned in notes/constants; optionally expose as diagnostic rows in `3c`.
- **Git branching:** Baseline is committed on `main` (`origin` → `marcuscarausius/starpath-celnav`); consider using feature branches before refactoring shared CSS/JS across multiple forms.

---

## 10. Starter Prompt for a Fresh Agent Conversation

`AGENTS.md` is automatically loaded when a new conversation opens on `c:\Users\mjmrp\starpath`, so a short prompt suffices:

> Check `HANDOFF.md` for the module APIs and multi-form blueprint, then [describe next task — e.g., "add Form 107 (Latitude at LAN) with a meridian cross-section SVG diagram and a shared top navigation bar linking Form 104 and Form 107"].
