# Celestial Navigation Lab — Starpath Form 104, Stark Lunar Distance & USNO Star Chart

Interactive, zero-dependency, offline-capable pure-JavaScript suite of celestial navigation tools powered by a shared high-precision astronomical ephemeris engine (Sun, Moon, 4 navigational planets, and all **57 Nautical Almanac Selected Stars + Polaris**).

- **Live Site (GitHub Pages):**
  - **Form 104 Sight Reduction Lab (Pub. 229):** https://marcuscarausius.github.io/starpath-celnav/
  - **Clearing the Lunar Distance (Stark Tables):** https://marcuscarausius.github.io/starpath-celnav/lunar.html
  - **Interactive Navigational Star Chart (USNO):** https://marcuscarausius.github.io/starpath-celnav/starchart.html

Inspired by David Burch's [*Celestial Navigation*](https://www.starpath.com/celnavbook/), the [Starpath Work Forms PDF](https://www.starpath.com/downloads/Starpath_Work_Forms.pdf), Bruce Stark's *Tables for Clearing the Lunar Distance*, the [USNO Navigational Star Chart](https://aa.usno.navy.mil/downloads/navstarchart.pdf), and David Burch's [Star Names / Figure 4 Index](https://davidburchnavigation.blogspot.com/2019/02/star-names.html).

## Tools Included

### 1. Starpath Form 104 Lab (`index.html`)
- **Guided Form 104 layout:** Authentic numbered boxes (`1`–`6`) with acronym decoder headers above each section and live-substituted formulae & foldable generated mini-tables (`1a`–`6a`) directly below.
- **4-category source color coding:** Interactive sticky Color Key bar distinguishing External Inputs (`◎`), Table Lookups / Formulae (`ƒ`), Arithmetic Calculations (`=`), and Copied / Constant values (`↳`).
- **Formula, Manual Practice & Hybrid modes:** Toggle globally or per table section to practice with printed *Nautical Almanac* and *Pub. 229* tables, with live verification badges.
- **Compact Form 104 & Print modes:** Collapse inline annotations to match the printed worksheet layout.
- **Interactive visuals:** Mercator Universal Plotting Sheet (AP vs. Direct-DR LOP comparison, exact equal-altitude circle, multi-sight least-squares Fix Log) and drag-to-rotate 3D orthographic PZX Celestial Sphere.
- **6 worked presets:** Morning Sun LL, Moon UL (`HP` & `−30′`), Venus, High-Altitude Sun (Pub. 229 Bessel `DSD` showcase), Canopus (South Lat / East Lon), and a 3-Star Evening Twilight Fix.

### 2. Clearing the Lunar Distance — Stark Tables Lab (`lunar.html`)
- **Guided Bruce Stark Forms (Pages 1–3):** Interactive recreation of Stark's logarithmic haversine clearing workflow (`Table K`, `Tables 1–8`, Gaussian log-addition `G`, Wrong-Way Parallax/Refraction `WWP`/`WWRef` for no-horizon sights, and Table 6 low-altitude oblique contraction) to find GMT and watch error without a chronometer.
- **Live formula cards, mini-tables & SVG diagrams:** Visualizes the spherical lunar triangle, altitude clearing geometry, and Greenwich time interpolation across 6 worked 2026 lunar presets.

### 3. Interactive USNO Navigational Star Chart (`starchart.html`)
- **Authentic USNO plate layout:** Rectangular `0°–360°` Sidereal Hour Angle (East → West) × `90° N–90° S` Declination chart with all **57 Nautical Almanac Selected Stars + Polaris**, 41 underlined **Pub. 249 Vol. 1** stars, 50 dashed USNO constellation stick figures (261 companion stars), USNO 5-tier magnitude glyphs, and the true-obliquity **Ecliptic**.
- **Live Solar System & Lunar Phase:** Plots the **Sun**, **Moon** (rendered with exact Meeus Ch. 48 illumination fraction and bright-limb position angle χ oriented toward the Sun), and **Venus, Mars, Jupiter, Saturn** at any UTC date/time using the exact same `CelNav.Ephemeris` engine as Form 104 and Lunar Distance, plus time-stepping and animation (`▶ Play`).
- **Smooth zoom, click-drag pan & circular 360° horizontal sky rotation:** Pointer-anchored wheel/pinch zoom (`1.0×`–`12.0×`) with dynamic subdividing SHA & Dec rulers, circular `Center SHA` rotation (`◀ −30°`, `0°–360°` slider, `+30° ▶`, `☾ Center Moon`, `⊕ Center Horizon`, `☉ Center Sun`, `USNO 180°`), and continuous wrap-around horizontal dragging across the `0° / 360°` seam.
- **Observer Horizon & GHA 0° overlays:** Enabled by default with **St. Thomas, USVI** (`18.3° N, 64.9° W`) Observer Horizon, Zenith (`Z`), live `Hc / Zn`, and Greenwich `GHA = 0°` meridian.
- **Dedicated Mobile Landscape Layout & System Theme:** Automatically detects mobile devices and renders a full-screen landscape star chart (SHA along the phone's long axis, Dec along the short axis — auto-rotating `90°` in portrait mode as well as supporting native landscape and Fullscreen lock) with `56px` safe clearance for Android's `◁ ○ □` navigation bar, automatic `prefers-color-scheme` theme selection (**USNO Paper** in Light Mode / **Night Sky** in Dark Mode), and a slim left rail + tabbed **Hamburger (`☰`)** slide-over drawer containing all controls, Solar System telemetry, Body Inspector, and the searchable **Figure 4 Selected Stars Index**.

## Shared Offline Ephemeris Engine
- **Sun:** Meeus Ch. 25 apparent coordinates, distance, SD, HP (~`0.05′` precision).
- **Moon:** 120-term ELP-2000/82 truncation (Meeus Ch. 47) + exact tangent-ray altitude geometry & Meeus Ch. 48 lunar phase.
- **Planets (Venus, Mars, Jupiter, Saturn):** JPL Standish (1800–2050) elements, Earth–Moon barycenter offset, 2-step light-time iteration, Jupiter–Saturn 5:2 mutual perturbations, precession, nutation, and aberration.
- **Stars (57 Navigational Stars + Polaris):** Verified SIMBAD / Hipparcos J2000.0 coordinates and proper motions, rigorous IAU 1976 precession, nutation, and annual aberration.

## Quick Start
- **Open directly offline (no server needed):** Double-click `index.html`, `lunar.html`, or `starchart.html` (`file://` works with zero CORS errors).
- **Or run the built-in Node static server:**
  ```powershell
  node server.js
  # Open http://127.0.0.1:8080/ (or /lunar.html, /starchart.html)
  ```

## Verification
```powershell
node tests/verify.mjs           # 60 checks — Form 104, ephemeris, corrections, PZX & presets
node tests/verifyLunar.mjs      # 70 checks — Stark tables, lunar clearing, presets & DOM IDs
node tests/verifyStarChart.mjs  # 37 checks — 57 stars vs Fig. 4, constellations, lunar phase, rotation & DOM IDs
```
Total: **167 automated checks** (`0 failed`).

## Documentation & Repository
- **GitHub:** https://github.com/marcuscarausius/starpath-celnav *(Public, branch `main`, GitHub Pages enabled)*
- **[`AGENTS.md`](AGENTS.md):** Auto-discovered workspace instructions for AI coding agents (conventions, GitHub identity isolation, and verification commands).
- **[`HANDOFF.md`](HANDOFF.md):** Full architecture notes, module APIs across all three apps, mathematical subtleties, and roadmap for additional Starpath work forms.

> *For education and study only — always carry official printed publications at sea.*
