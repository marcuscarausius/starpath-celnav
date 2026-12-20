/**
 * verifyStarChart.mjs — Automated verification suite for the Interactive Navigational Star Chart.
 *
 * Verifies:
 *  1. Complete 57 Nautical Almanac stars + Polaris catalog integrity & 2016 Figure 4 SHA/Dec agreement
 *  2. All 50 constellation stick-figure polylines resolve to valid precessed stars
 *  3. Exact ephemeris parity with CelNav.Ephemeris.getAlmanacData (shared with index.html & lunar.html)
 *  4. Lunar phase illumination, waxing/waning, bright-limb P.A. orientation & SVG path soundness
 *  5. Planetary visual magnitudes, solar elongations, and observer zenith/horizon exactness
 *  6. DOM ID integrity between starchart.html and js/starChartApp.js + Windows Aries monochrome check
 *
 * Run: node tests/verifyStarChart.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const ctx = {
  console, Math, Date, Number, String, Array, Object, Boolean, Error,
  URLSearchParams, isFinite, isNaN, parseFloat, parseInt, Set, Map
};
ctx.globalThis = ctx;
ctx.window = ctx;

for (const rel of [
  'js/mathUtils.js',
  'js/stars.js',
  'js/ephemeris.js',
  'js/corrections.js',
  'js/sightReduction.js',
  'js/lunarEngine.js',
  'js/starChartData.js',
  'js/starChartEngine.js'
]) {
  const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
  vm.runInNewContext(src, ctx, { filename: rel });
}

const { MathUtil: M, STARS, Ephemeris: Eph, Corrections: Cor, SightReduction: SR, LunarEngine: LE, StarChartData: Data, StarChartEngine: Engine } = ctx.CelNav;

let passed = 0;
let failed = 0;
function check(label, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  PASS  ${label}${detail ? `  (${detail})` : ''}`);
  } else {
    failed++;
    console.error(`  FAIL  ${label}${detail ? `  (${detail})` : ''}`);
  }
}
function near(label, actual, expected, tol, unit = '') {
  const err = Math.abs(actual - expected);
  check(label, Number.isFinite(actual) && err <= tol, `got=${actual.toFixed(5)}${unit}, exp=${expected.toFixed(5)}${unit}, |err|=${err.toFixed(5)}${unit}`);
}

console.log('\n=== 1. Complete 57 Navigational Stars + Polaris & Figure 4 (2016) Cross-Check ===');
{
  check('Total stars in CelNav.STARS === 58 (57 Almanac + Polaris)', STARS.length === 58, `count=${STARS.length}`);
  const nos = new Set(STARS.map((s) => s.no));
  let all57Present = nos.has(0);
  for (let i = 1; i <= 57; i++) if (!nos.has(i)) all57Present = false;
  check('All star numbers 0..57 present and unique', all57Present && nos.size === 58);
  check('Pub. 249 Vol. 1 underlined stars count === 41', STARS.filter((s) => s.pub249).length === 41);

  // Benchmark all 57 stars against David Burch Figure 4 (INDEX TO SELECTED STARS, 2016)
  const FIG4 = [
    [1,358,29],[2,353,-42],[3,350,57],[4,349,-18],[5,335,-57],[6,328,24],[7,315,-40],[8,314,4],
    [9,309,50],[10,291,17],[11,281,-8],[12,281,46],[13,278,6],[14,278,29],[15,276,-1],[16,271,7],
    [17,264,-53],[18,259,-17],[19,255,-29],[20,245,5],[21,243,28],[22,234,-60],[23,223,-44],[24,222,-70],
    [25,218,-9],[26,208,12],[27,194,62],[28,183,14],[29,176,-18],[30,173,-63],[31,172,-57],[32,166,56],
    [33,158,-11],[34,153,49],[35,149,-60],[36,148,-36],[37,146,19],[38,140,-61],[39,137,-16],[40,137,74],
    [41,126,27],[42,112,-26],[43,107,-69],[44,102,-16],[45,96,-37],[46,96,13],[47,91,51],[48,84,-34],
    [49,81,39],[50,76,-26],[51,62,9],[52,53,-57],[53,50,45],[54,34,10],[55,28,-47],[56,15,-30],[57,14,15]
  ];
  const snap2016 = Engine.computeSkySnapshot(2016, 7, 1, 0, 0, 0);
  let maxShaErr = 0;
  let maxDecErr = 0;
  let worstStar = '';
  for (const [no, fSha, fDec] of FIG4) {
    const st = snap2016.stars.find((s) => s.no === no);
    const eSha = Math.abs(M.wrap180(st.sha - fSha));
    const eDec = Math.abs(st.dec - fDec);
    if (eSha > maxShaErr) { maxShaErr = eSha; worstStar = st.name; }
    if (eDec > maxDecErr) maxDecErr = eDec;
  }
  check('All 57 stars match Figure 4 (2016) SHA within 0.65°', maxShaErr <= 0.65, `maxShaErr=${maxShaErr.toFixed(2)}° (${worstStar})`);
  check('All 57 stars match Figure 4 (2016) Dec within 0.65°', maxDecErr <= 0.65, `maxDecErr=${maxDecErr.toFixed(2)}°`);
}

console.log('\n=== 2. Constellation Stick Figures & Companion Star Integrity ===');
{
  const snap = Engine.computeSkySnapshot(2026, 6, 21, 8, 24, 0);
  const missingNodes = [];
  let segCount = 0;
  for (const c of Data.CONSTELLATIONS) {
    for (const poly of c.lines) {
      segCount += Math.max(0, poly.length - 1);
      for (const id of poly) {
        if (!snap.nodes[id]) missingNodes.push(`${c.name}:${id}`);
      }
    }
  }
  check('All 50 USNO constellations resolve every node cleanly', missingNodes.length === 0, `segments=${segCount}, missing=${missingNodes.join(',') || 'none'}`);
  check('All 58 navigational stars have explicit label layout offsets', STARS.every((s) => Array.isArray(Data.NAV_LABEL_LAYOUT[s.no])));
}

console.log('\n=== 3. Exact Ephemeris Parity with Form 104 / Lunar Distance ===');
{
  const [y, mo, d, h, mi, s] = [2026, 6, 21, 8, 24, 15];
  const snap = Engine.computeSkySnapshot(y, mo, d, h, mi, s);

  const pairs = [
    ['Sun', 'sun-ll', snap.sun],
    ['Moon', 'moon-ll', snap.moon],
    ['Venus', 'venus', snap.planets[0]],
    ['Mars', 'mars', snap.planets[1]],
    ['Jupiter', 'jupiter', snap.planets[2]],
    ['Saturn', 'saturn', snap.planets[3]],
    ['Sirius', 'star:Sirius', snap.stars.find((x) => x.name === 'Sirius')],
    ['Elnath', 'star:Elnath', snap.stars.find((x) => x.name === 'Elnath')]
  ];
  for (const [lbl, bodyId, scBody] of pairs) {
    const alm = Eph.getAlmanacData(bodyId, y, mo, d, h, mi, s);
    near(`${lbl} GHA parity vs getAlmanacData`, scBody.gha, alm.ghaExact, 1e-9, '°');
    near(`${lbl} Dec parity vs getAlmanacData`, scBody.dec, alm.decExact, 1e-9, '°');
  }
}

console.log('\n=== 4. Lunar Phase Geometry, Bright-Limb P.A. & SVG Path Rendering ===');
{
  const snapNew  = Engine.computeSkySnapshot(2026, 12,  9, 14, 0, 0);
  const snapWax  = Engine.computeSkySnapshot(2026,  6, 22, 12, 0, 0);
  const snapFull = Engine.computeSkySnapshot(2026, 11, 24, 15, 0, 0);
  const snapWan  = Engine.computeSkySnapshot(2026,  6,  8, 12, 0, 0);

  check('New Moon (2026-12-09) illum < 2%', snapNew.moon.phase.illuminatedPct < 2 && snapNew.moon.phase.phaseName === 'New Moon', `${snapNew.moon.phase.illuminatedPct.toFixed(1)}% ${snapNew.moon.phase.phaseName}`);
  check('First Quarter (2026-06-22) waxing ~50% & bright limb West (~270°)',
    snapWax.moon.phase.isWaxing && Math.abs(snapWax.moon.phase.illuminatedPct - 50) < 8 && snapWax.moon.phase.brightLimbPA > 240 && snapWax.moon.phase.brightLimbPA < 310,
    `${snapWax.moon.phase.illuminatedPct.toFixed(1)}%, PA=${snapWax.moon.phase.brightLimbPA.toFixed(1)}°`);
  check('Full Moon (2026-11-24) illum > 99%', snapFull.moon.phase.illuminatedPct > 99 && snapFull.moon.phase.phaseName === 'Full Moon', `${snapFull.moon.phase.illuminatedPct.toFixed(1)}%`);
  check('Last Quarter (2026-06-08) waning ~50% & bright limb East (~90°)',
    !snapWan.moon.phase.isWaxing && Math.abs(snapWan.moon.phase.illuminatedPct - 50) < 8 && snapWan.moon.phase.brightLimbPA > 45 && snapWan.moon.phase.brightLimbPA < 115,
    `${snapWan.moon.phase.illuminatedPct.toFixed(1)}%, PA=${snapWan.moon.phase.brightLimbPA.toFixed(1)}°`);

  // Check SVG rendering across all phase angles
  let svgOk = true;
  for (const ang of [0, 30, 60, 90, 120, 150, 180]) {
    const svg = Engine.renderMoonPhaseSvg({ phaseAngleDeg: ang, brightLimbPA: 270, isWaxing: true, phaseName: 'Test', illuminatedPct: 50 }, 40, 'sky');
    if (svg.includes('NaN') || svg.includes('undefined')) svgOk = false;
  }
  check('Moon phase SVG generator has zero NaN/undefined across 0°–180°', svgOk);
}

console.log('\n=== 5. Planets & Observer Horizon / Zenith Geometry ===');
{
  const snap = Engine.computeSkySnapshot(2026, 6, 9, 21, 0, 0, { latDeg: 34.2, lonEastDeg: -128.8 });
  const venus = snap.planets.find((p) => p.key === 'venus');
  const jup = snap.planets.find((p) => p.key === 'jupiter');
  check('Venus–Jupiter 2026-06-09 conjunction separation < 2°', Math.hypot(venus.sha - jup.sha, venus.dec - jup.dec) < 2.0, `ΔSHA=${Math.abs(venus.sha - jup.sha).toFixed(2)}°, ΔDec=${Math.abs(venus.dec - jup.dec).toFixed(2)}°`);
  check('Venus magnitude in realistic range (-4.8 .. -3.5)', venus.mag < -3.5 && venus.mag > -4.8, `V=${venus.mag.toFixed(2)}`);

  // Zenith check: at zenithSha & zenithDec, Hc must equal 90°!
  const obs = snap.observer;
  const zenSol = SR.solvePZX(obs.latDeg, obs.zenithDec, M.wrap360(obs.lhaAries + obs.zenithSha));
  near('Observer Zenith solves to Hc = 90°', zenSol.hcDeg, 90.0, 1e-6, '°');

  // Every point on observer horizon curve must solve to Hc = 0°!
  let maxHorErr = 0;
  for (const pt of obs.horizon) {
    const sol = SR.solvePZX(obs.latDeg, pt.dec, M.wrap360(obs.lhaAries + pt.sha));
    maxHorErr = Math.max(maxHorErr, Math.abs(sol.hcDeg));
  }
  near('Observer Horizon curve max |Hc| error', maxHorErr, 0, 1e-5, '°');

  // Circular horizontal rotation curves (e.g., centering Moon at SHA 17° => leftSha = 197°)
  const rotEcl = Engine.computeEclipticCurve(snap.obliquityDeg, 197, 2);
  const rotHor = Engine.computeHorizonCurve(obs.latDeg, obs.lhaAries, 197, 2);
  check('Rotated Ecliptic curve monotonic u=0..360 (181 pts)', rotEcl.length === 181 && rotEcl[0].u === 0 && rotEcl[180].u === 360);
  check('Rotated Ecliptic endpoints wrap seamlessly (dec[0] == dec[360])', Math.abs(rotEcl[0].dec - rotEcl[180].dec) < 1e-9);
  let maxRotHorErr = 0;
  for (const pt of rotHor) {
    const sol = SR.solvePZX(obs.latDeg, pt.dec, M.wrap360(obs.lhaAries + pt.sha));
    maxRotHorErr = Math.max(maxRotHorErr, Math.abs(sol.hcDeg));
  }
  near('Rotated Observer Horizon curve (leftSha=197°) max |Hc| error', maxRotHorErr, 0, 1e-5, '°');
}

console.log('\n=== 6. DOM ID Integrity & Static Hygiene Audit ===');
{
  const html = fs.readFileSync(path.join(rootDir, 'starchart.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(rootDir, 'js/starChartApp.js'), 'utf8');
  const idsInHtml = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const idsInJs = [...new Set([...appJs.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]))];
  const missingIds = idsInJs.filter((id) => !idsInHtml.has(id));
  check('All static $("...") IDs in starChartApp.js exist in starchart.html', missingIds.length === 0, `${idsInJs.length} IDs checked${missingIds.length ? ', MISSING: ' + missingIds.join(', ') : ''}`);

  // Check Windows monochrome Aries selector (no bare ♈ without FE0E)
  const bareAriesHtml = /♈(?!&#xFE0E;|\uFE0E)/.test(html);
  const bareAriesJs = /♈(?!&#xFE0E;|\uFE0E)/.test(appJs);
  check('Aries symbol uses monochrome U+FE0E selector in starchart.html & starChartApp.js', !bareAriesHtml && !bareAriesJs);

  // Observer Location Presets & dropdown integrity
  const expectedObsIds = ['st-thomas', 'san-diego', 'san-francisco', 'tahiti'];
  const obsPresets = Data.OBSERVER_PRESETS || [];
  check('OBSERVER_PRESETS contains St. Thomas, San Diego, San Francisco, and Tahiti',
    expectedObsIds.every((id) => obsPresets.some((p) => p.id === id)) && obsPresets.length === 4,
    obsPresets.map((p) => p.label).join(', '));
  const stThomas = obsPresets.find((p) => p.id === 'st-thomas');
  const tahiti = obsPresets.find((p) => p.id === 'tahiti');
  check('Default St. Thomas preset is 18.3°N 64.9°W and Tahiti is Southern Hemisphere',
    stThomas && stThomas.latDeg === 18.3 && stThomas.latHemi === 'N' && stThomas.lonDeg === 64.9 && stThomas.lonHemi === 'W'
    && tahiti && tahiti.latHemi === 'S' && tahiti.lonHemi === 'W');
  check('starchart.html dropdown includes all 4 location presets plus Current Location',
    [...expectedObsIds, 'current'].every((val) => html.includes(`value="${val}"`)));
}

console.log('\n=== 7. Dynamic Mobile Viewport Fill & Isotropic Zoom Geometry ===');
{
  // Desktop (non-dynamic): always stays canonical USNO 1440x828 / 1560x956 with full marginalia
  const fDesk = Engine.computeChartFrame(1400, 860, 4.0, { dynamic: false });
  check('Desktop (dynamic:false) preserves exact canonical USNO frame at 4× zoom',
    fDesk.skyW === 1440 && fDesk.skyH === 828 && fDesk.svgW === 1560 && fDesk.svgH === 956 && fDesk.marginaliaOpacity === 1);

  // Mobile landscape (e.g., 750x300, aspect 2.50 >> 1.632):
  const vpW = 750;
  const vpH = 300;
  const f1 = Engine.computeChartFrame(vpW, vpH, 1.0, { dynamic: true });
  check('Mobile landscape at 1.0× preserves exact original USNO chart fit & marginalia',
    f1.skyW === 1440 && f1.skyH === 828 && f1.svgW === 1560 && f1.svgH === 956 && f1.marginaliaOpacity === 1);

  const baseScale = Math.min(vpW / f1.svgW, vpH / f1.svgH);
  const fMid = Engine.computeChartFrame(vpW, vpH, 1.25, { dynamic: true });
  const scaleMid = Math.min(vpW / fMid.svgW, vpH / fMid.svgH);
  check('Mobile landscape at 1.25× hides marginalia, tightens margins & keeps baseScale constant',
    fMid.marginaliaOpacity === 0 && fMid.mb === 24 && fMid.mt === 26 && fMid.ml === 46 && fMid.mr === 46
    && fMid.skyH === 906 && Math.abs(fMid.skyW - 1800) < 1e-6 && Math.abs(scaleMid - baseScale) < 1e-9,
    `sky=${fMid.skyW.toFixed(0)}x${fMid.skyH.toFixed(0)}, svg=${fMid.svgW.toFixed(0)}x${fMid.svgH.toFixed(0)}`);

  // At high zoom (3.5×), must fill 100% of screen width & height with ZERO distortion
  let isoOk = true;
  for (const z of [1.0, 1.08, 1.25, 1.5, 2.0, 3.5, 8.0, 12.0]) {
    const f = Engine.computeChartFrame(vpW, vpH, z, { dynamic: true });
    const s = Math.min(vpW / f.svgW, vpH / f.svgH);
    // Isotropic check: screen scale is identical in X and Y, equals baseScale, and sky window never exceeds zoomed world
    if (Math.abs(s - baseScale) > 1e-9 || f.skyW > 1440 * z + 1e-9 || f.skyH > 828 * z + 1e-9) {
      isoOk = false;
    }
  }
  check('Mobile landscape maintains exact isotropic scale & valid world bounds across 1×–12×', isoOk);

  const f35 = Engine.computeChartFrame(vpW, vpH, 3.5, { dynamic: true });
  near('Mobile landscape at 3.5× fills 100% of viewport aspect ratio (zero side margins)', f35.svgW / f35.svgH, vpW / vpH, 1e-9);
  check('Mobile landscape at 3.5× devotes >94% of screen area to live sky chart',
    (f35.skyW / f35.svgW) > 0.95 && (f35.skyH / f35.svgH) > 0.94,
    `W=${(100 * f35.skyW / f35.svgW).toFixed(1)}%, H=${(100 * f35.skyH / f35.svgH).toFixed(1)}%`);

  // Symmetric check: taller-than-USNO viewport (400x350, aspect 1.143 < 1.632)
  const fTall1 = Engine.computeChartFrame(400, 350, 1.0, { dynamic: true });
  const fTall3 = Engine.computeChartFrame(400, 350, 3.0, { dynamic: true });
  near('Tall mobile viewport at 3.0× expands vertically to fill 100% of aspect ratio', fTall3.svgW / fTall3.svgH, 400 / 350, 1e-9);
  check('Tall mobile viewport preserves baseScale between 1.0× and 3.0×',
    Math.abs(Math.min(400 / fTall1.svgW, 350 / fTall1.svgH) - Math.min(400 / fTall3.svgW, 350 / fTall3.svgH)) < 1e-9);
}

console.log('\n=== 8. Progressive Web App (Manifest, Icons & Service Worker Integrity) ===');
{
  const manifestRaw = fs.readFileSync(path.join(rootDir, 'manifest.webmanifest'), 'utf8');
  const manifest = JSON.parse(manifestRaw);
  check('manifest.webmanifest uses standalone display & relative GitHub Pages paths',
    manifest.display === 'standalone' && manifest.start_url === './starchart.html' && manifest.scope === './',
    `display=${manifest.display}, start_url=${manifest.start_url}, scope=${manifest.scope}`);

  // Verify every icon exists and PNG dimensions match declared sizes
  const pngTargets = [
    ['icons/icon-192.png', 192, 192],
    ['icons/icon-512.png', 512, 512],
    ['icons/icon-maskable-512.png', 512, 512],
    ['icons/apple-touch-icon.png', 180, 180]
  ];
  let iconsOk = fs.existsSync(path.join(rootDir, 'icons/icon.svg'));
  for (const [rel, expW, expH] of pngTargets) {
    const buf = fs.readFileSync(path.join(rootDir, rel));
    const isPng = buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    if (!isPng || w !== expW || h !== expH) iconsOk = false;
  }
  const has192 = manifest.icons.some((ic) => ic.type === 'image/png' && ic.sizes === '192x192');
  const has512 = manifest.icons.some((ic) => ic.type === 'image/png' && ic.sizes === '512x512' && ic.purpose === 'any');
  const hasMask = manifest.icons.some((ic) => ic.type === 'image/png' && ic.sizes === '512x512' && ic.purpose === 'maskable');
  check('All PWA PNG & SVG icons exist with valid PNG headers and exact dimensions (192/512/maskable/180)',
    iconsOk && has192 && has512 && hasMask);

  // Verify every precached asset in sw.js exists on disk (no 404s on SW install)
  const swSrc = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
  const precacheMatch = swSrc.match(/PRECACHE_ASSETS\s*=\s*\[([\s\S]*?)\]/);
  const precacheUrls = precacheMatch ? [...precacheMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : [];
  const missingPrecache = precacheUrls
    .filter((u) => u !== './')
    .filter((u) => !fs.existsSync(path.join(rootDir, u.replace(/^\.\//, ''))));
  check('All sw.js PRECACHE_ASSETS exist on disk', precacheUrls.length >= 25 && missingPrecache.length === 0,
    `${precacheUrls.length} entries${missingPrecache.length ? ', MISSING: ' + missingPrecache.join(', ') : ''}`);

  // Verify all 3 HTML pages link manifest.webmanifest, apple-touch-icon, and js/pwa.js
  const pagesOk = ['starchart.html', 'index.html', 'lunar.html'].every((f) => {
    const src = fs.readFileSync(path.join(rootDir, f), 'utf8');
    return src.includes('rel="manifest" href="manifest.webmanifest"')
      && src.includes('apple-mobile-web-app-capable')
      && src.includes('icons/apple-touch-icon.png')
      && src.includes('src="js/pwa.js"');
  });
  check('All 3 pages (starchart, index, lunar) wire manifest, mobile web-app tags & js/pwa.js', pagesOk);
}

console.log('\n=== 9. Inverse Pretend Sextant Round-Trip Proofs & Spherical Arcs ===');
{
  // 1) Sun LL & UL round-trip inversion -> Form 104 forward physics recovers Ho === Hc to < 1e-6'!
  for (const [label, bodyId, utc, lat, lon, heVal, heUnit, icMin, weSec, tempC, pressMb] of [
    ['Sun LL (St. Thomas daylight)', 'sun-ll', { year: 2026, month: 6, day: 21, h: 15, m: 30, s: 18 }, 18.3, -64.9, 12, 'ft', 1.6, 45, 28, 1016],
    ['Sun UL (San Diego low alt)',   'sun-ul', { year: 2026, month: 12, day: 20, h: 15, m: 25, s: 0 }, 32.7, -117.2, 4.5, 'm', -1.2, -30, 14, 1020],
    ['Sirius (Tahiti S/W)',          'star:Sirius', { year: 2026, month: 2, day: 15, h: 6, m: 15, s: 42 }, -17.5, -149.6, 10, 'ft', 0.8, 15, 26, 1012]
  ]) {
    const s = Engine.synthesizeAltitudeSight({
      bodyId, utc, latDeg: lat, lonEastDeg: lon, heVal, heUnit, icMin, watchErrSec: weSec, tempC, pressureMb: pressMb, locationLabel: label
    });
    const dip = Cor.computeDip(heVal, heUnit);
    const haForward = s.hsDeg + (icMin - dip.dipArcmin) / 60;
    const altFwd = Cor.computeAltitudeCorrections({
      kind: s.kind, bodyId: s.bodyId, limb: s.limb, haDeg: haForward, utcMonth: utc.month,
      hpMin: s.altCorr.components.hpMin || 0, sdMin: s.altCorr.components.exactSD || 0,
      tempC, pressureMb: pressMb, useSeasonalSunSD: false
    });
    near(`${label} round-trip Ho === Hc`, (altFwd.hoDeg - s.hcDeg) * 60, 0, 1e-4, '′');

    // Verify Watch Time + Watch Error + ZD recovers exact UTC!
    const w = s.watch;
    const [ly, lmo, ld] = w.localDate.split('-').map(Number);
    const recoveredUtcMs = Date.UTC(ly, lmo - 1, ld, w.wtH, w.wtM, w.wtS) + w.zdHours * 3600000 + weSec * 1000;
    const origUtcMs = Date.UTC(utc.year, utc.month - 1, utc.day, utc.h, utc.m, utc.s);
    check(`${label} Watch Time + WE + ZD recovers exact UTC`, recoveredUtcMs === origUtcMs);
  }

  // 2) Vertical altitude circle arc: footpoint solves to Hc = 0° and top matches Sun exactly!
  const snapDay = Engine.computeSkySnapshot(2026, 6, 21, 15, 30, 18, { latDeg: 18.3, lonEastDeg: -64.9 });
  const vArc = Engine.computeVerticalArc(snapDay.observer.latDeg, snapDay.observer.lhaAries, snapDay.sun.znDeg, snapDay.sun.hcDeg, 0, 24);
  const footSol = SR.solvePZX(snapDay.observer.latDeg, vArc.foot.dec, M.wrap360(snapDay.observer.lhaAries + vArc.foot.sha));
  near('Vertical altitude arc footpoint sits exactly on horizon (Hc = 0°)', footSol.hcDeg, 0, 1e-6, '°');
  near('Vertical altitude arc top matches Sun Dec', vArc.top.dec, snapDay.sun.dec, 1e-6, '°');
  near('Vertical altitude arc top matches Sun SHA', M.wrap180(vArc.top.sha - snapDay.sun.sha), 0, 1e-6, '°');

  // 3) Lunar Distance round-trip inversion -> Stark LunarEngine recovers exact true UTC & Watch Error!
  const lunarSynth = Engine.synthesizeLunarDistanceSight({
    otherBodyId: 'sun',
    utc: { year: 2026, month: 1, day: 23, h: 22, m: 34, s: 18 },
    latDeg: 34.2, lonEastDeg: -128.8,
    heVal: 12, heUnit: 'ft', icMin: 1.4, instErrMin: 0,
    watchErrSec: 84, // watch 1m 24s slow -> Stark recovers +84s!
    moonAltLimb: 'LL', otherAltLimb: 'LL', moonDistLimb: 'auto',
    tempC: 14, pressureMb: 1016, locationLabel: 'Pacific'
  });
  check('Auto bright-limb selector chooses Near Limb for Moon–Sun', lunarSynth.resolvedDistLimb === 'near');
  const lunarFwd = LE.evaluateLunarSight({
    utcYear: 2026, utcMonth: 1, utcDay: 23,
    watchGmtH: lunarSynth.watch.watchH, watchGmtM: lunarSynth.watch.watchM, watchGmtS: lunarSynth.watch.watchS,
    otherBodyId: 'sun', altSource: 'measured',
    drLatDeg: 34.2, drLonDeg: -128.8,
    heVal: 12, heUnit: 'ft', icMin: 1.4, instErrMin: 0,
    moonAltLimb: 'LL', otherAltLimb: 'LL', moonDistLimb: lunarSynth.resolvedDistLimb,
    hsMoonDeg: lunarSynth.hsMoonDeg, hsOtherDeg: lunarSynth.hsOtherDeg, dsDeg: lunarSynth.dsDeg,
    tempC: 14, pressureMb: 1016, roundStark: false
  });
  // Residual ~0.0045' / ~0.5s comes solely from Almanac 0.1' HP rounding + 84s watch-time HP drift in evaluateLunarSight
  near('Lunar Distance round-trip exact cleared D === true D (within 0.01′)', (lunarFwd.exactClear.dTrueDeg - lunarSynth.trueDistDeg) * 60, 0, 0.01, '′');
  near('Lunar Distance round-trip recovers Watch Error (+84s within 1.0s)', lunarFwd.watchErrorSecExact, 84, 1.0, 's');

  // 4) Great-circle arc matches exact spherical angular distance
  const snapL = Engine.computeSkySnapshot(2026, 1, 23, 22, 34, 18, { latDeg: 34.2, lonEastDeg: -128.8 });
  const gc = Engine.computeGreatCircleArc(snapL.moon.sha, snapL.moon.dec, snapL.sun.sha, snapL.sun.dec, 0, 32);
  near('Great-circle arc angular distance matches true Moon–Sun distance', gc.distDeg, lunarSynth.trueDistDeg, 1e-6, '°');

  // 5) Lunar candidate ranker returns valid candidates excluding Moon
  const cands = Engine.rankLunarCandidates(snapL, 5);
  check('rankLunarCandidates returns top visible companions excluding Moon',
    cands.length > 0 && cands.every((c) => c.id !== 'moon' && c.distDeg >= 14 && c.distDeg <= 130),
    cands.map((c) => `${c.name}(${c.distDeg.toFixed(0)}°)`).join(', '));
}

console.log(`\n========================================`);
console.log(`RESULT: ${passed} passed, ${failed} failed`);
console.log(`========================================\n`);
if (failed > 0) process.exit(1);
