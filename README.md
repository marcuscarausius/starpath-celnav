# Celestial Navigation Lab — Starpath Form 104 (Pub. 229)

Interactive, zero-dependency, offline-capable JavaScript web app implementing **Starpath Work Form 104** (*All Sights*) using **Pub. 229** (*Sight Reduction Tables for Marine Navigation*, 0.1′ precision) — with every precomputed table formula exposed live directly beneath its matching box.

Inspired by David Burch's [*Celestial Navigation*](https://www.starpath.com/celnavbook/) and the [Starpath Celestial Navigation Work Forms PDF](https://www.starpath.com/downloads/Starpath_Work_Forms.pdf).

## Features
- **Guided Form 104 layout:** Authentic numbered boxes (`1`–`6`) with acronym decoder headers directly above each section and live-substituted formulae & foldable generated mini-tables (`1a`–`6a`) directly below.
- **4-category source color coding:** Interactive sticky Color Key bar distinguishing External Inputs (`◎`), Table Lookups / Formulae (`ƒ`), Arithmetic Calculations (`=`), and Copied / Constant values (`↳`).
- **Formula, Manual Practice & Hybrid modes:** Toggle globally or per table section to practice with paper *Nautical Almanac* and *Pub. 229* books, with live `✓` / residual verification badges.
- **Compact Form 104 & Print modes:** Collapse inline annotations to match the printed worksheet layout.
- **Offline ephemeris engine:** Pure JavaScript Sun (Meeus Ch. 25), Moon (120-term ELP-2000/82, Meeus Ch. 47), navigational planets (JPL Standish 1800–2050 + Jupiter/Saturn 5:2 perturbations), 33 Hipparcos J2000 navigational stars + Polaris, and `ΔT` handling.
- **Interactive visuals:** Mercator Universal Plotting Sheet (AP vs. Direct-DR LOP comparison, exact equal-altitude circle, multi-sight least-squares Fix Log) and drag-to-rotate 3D orthographic PZX Celestial Sphere.
- **6 worked presets:** Morning Sun LL, Moon UL (`HP` & `−30′`), Venus, High-Altitude Sun (Pub. 229 Bessel `DSD` showcase), Canopus (South Lat / East Lon), and a 3-Star Evening Twilight Fix.

## Quick Start
- **Open directly (no server needed):** Double-click `index.html`.
- **Or run the built-in Node static server:**
  ```powershell
  node server.js
  # Open http://127.0.0.1:8080/
  ```

## Verification
```powershell
node tests/verify.mjs
```
Runs 59 automated checks against published Jean Meeus *Astronomical Algorithms* benchmarks, exact lunar tangent-ray geometry, spherical trigonometry identities, the altitude curvature theorem, and preset sanity checks.

## Documentation & Repository
- **GitHub:** https://github.com/marcuscarausius/starpath-celnav *(Private, branch `main`)*
- **[`AGENTS.md`](AGENTS.md):** Auto-discovered workspace instructions for AI coding agents (conventions, GitHub identity isolation, and verification commands).
- **[`HANDOFF.md`](HANDOFF.md):** Full architecture notes, module APIs, mathematical subtleties, and blueprint for adding more Starpath work forms (`107`, `109`, `110`, `117`, `106/108`, `111`).

> *For education and study only — always carry official printed publications at sea.*
