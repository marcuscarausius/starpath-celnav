/**
 * verifyLunar.mjs — Comprehensive automated mathematical, structural & preset
 * verification suite for the Guided Stark Lunar Distance Lab (lunar.html).
 *
 * Run: node tests/verifyLunar.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Load browser IIFE scripts in exact lunar.html <script defer> order
const ctx = {
  console, Math, Date, Number, String, Array, Object, Boolean, Error,
  isFinite, isNaN, parseFloat, parseInt, Set, Map
};
ctx.globalThis = ctx;
ctx.window = ctx;

const scripts = [
  'js/mathUtils.js',
  'js/stars.js',
  'js/ephemeris.js',
  'js/corrections.js',
  'js/sightReduction.js',
  'js/lunarEngine.js',
  'js/lunarTableGen.js',
  'js/lunarFormulaDocs.js',
  'js/lunarDiagrams.js',
  'js/lunarPresets.js'
];
for (const rel of scripts) {
  const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
  vm.runInNewContext(src, ctx, { filename: rel });
}

const {
  MathUtil: M,
  LunarEngine: LE,
  LunarTableGen: LTG,
  LunarFormulaDocs: LDocs,
  LunarDiagrams: LDiag,
  LunarPresets
} = ctx.CelNav;

let passed = 0;
let failed = 0;
function check(name, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}${detail ? `  (${detail})` : ''}`);
  } else {
    failed++;
    console.error(`  ✗ FAIL: ${name}${detail ? `  (${detail})` : ''}`);
  }
}
function near(name, actual, expected, tol, unit = '') {
  const err = Math.abs(actual - expected);
  check(name, Number.isFinite(actual) && err <= tol, `got=${actual.toFixed(6)}${unit}, exp=${expected.toFixed(6)}${unit}, err=${err.toExponential(2)}`);
}

console.log('\n═══ 1. Stark Core Log Functions (Table K, Gaussians, log Dec, Tables 7 & 8) ═══');
for (const deg of [1.25, 17.4, 45.0, 61.21, 118.7, 165.0]) {
  const k = LE.tableK(deg);
  const back = LE.invTableK(k);
  near(`Table K round-trip at ${deg}°`, back, deg, 1e-9, '°');
}
near('Table K(90°) = -log10(0.5) = 0.301030', LE.tableK(90), Math.log10(2), 1e-6);
near('Gaussian G(0) = log10(2) = 0.301030', LE.tableGaussian(0), Math.log10(2), 1e-6);

// Gaussian addition exactness for both branches (Possibility 1 & Possibility 2)
{
  const g1 = LE.starkGaussianAdd(1.42180, 0.63377, false);
  check('Gaussian Possibility 1 branch detected (right < left)', g1.branch === 'right-lesser');
  near('Gaussian Pos 1 exact sum 10^-kFinal = 10^-kL + 10^-kR',
    Math.pow(10, -g1.kFinal), Math.pow(10, -1.42180) + Math.pow(10, -0.63377), 1e-12);

  const g2 = LE.starkGaussianAdd(0.52100, 1.18400, false);
  check('Gaussian Possibility 2 branch detected (left < right)', g2.branch === 'left-lesser');
  near('Gaussian Pos 2 exact sum 10^-kFinal = 10^-kL + 10^-kR',
    Math.pow(10, -g2.kFinal), Math.pow(10, -0.52100) + Math.pow(10, -1.18400), 1e-12);
}

// Bruce Stark's own published Table 7 & Table 8 benchmarks!
near("Bruce Stark's Table 7 benchmark: T7(31.8') = 0.8778", M.roundTo(LE.table7(31.8), 4), 0.8778, 1e-4);
near('Table 7 round-trip at 18.4\'', LE.invTable7(LE.table7(18.4)), 18.4, 1e-9, '\'');
near('Table 8 at 30m 00s (1800s) = log10(2) = 0.30103', LE.table8(1800), Math.log10(2), 1e-6);
near('Table 8 round-trip at 2058s', LE.invTable8(LE.table8(2058)), 2058, 1e-7, 's');
near('log Dec(60°) = -log10(0.5) = 0.30103', LE.tableLogDec(60), Math.log10(2), 1e-6);

console.log('\n═══ 2. Tables 2 & 3 Zero-Shift Q Identity & Wrong-Way (WWP/WWRef) Round-Trip ═══');
for (const [ma, sa, hp] of [[6.0, 44.0, 54.2], [28.5, 54.0, 60.3], [48.2, 30.8, 57.9], [72.0, 14.0, 61.1]]) {
  const t2 = LE.computeTable2(ma, hp, 10, 1010);
  const t3 = LE.computeTable3(sa, 'star', 0, 10, 1010);
  const exactQ = -Math.log10((M.cosD(t2.mTrueDeg) * M.cosD(t3.sTrueDeg)) / (M.cosD(ma) * M.cosD(sa)));
  near(`Q2 + Q3 exact zero-shift cancellation (Ma=${ma}°, Sa=${sa}°, HP=${hp}')`, t2.totalQ2 + t3.q3, exactQ, 1e-12);
  check(`Table 2 Q2 > 0 & Table 3 Q3 >= 0 (Ma=${ma}°, Sa=${sa}°)`, t2.totalQ2 > 0 && t3.q3 >= -1e-6, `Q2=${LE.fmtQStark(t2.totalQ2)}, Q3=${LE.fmtQStark(t3.q3)}`);
  near(`Table 2 main + sidebar == total c_M (HP=${hp}')`, t2.mainCorrMin + t2.remCorrMin, t2.totalCorrMin, 1e-12);

  // Wrong-Way round-trip: true M -> WWP + WWRef -> recovers apparent Ma!
  const ww = LE.computeWrongWay({ kind: 'moon', hcDeg: t2.mTrueDeg, hpMin: hp, tempC: 10, pressureMb: 1010 });
  near(`WWP + WWRef exact inverse of Table 2 (Ma=${ma}°) `, ww.appAltDeg * 60, ma * 60, 0.002, '\'');
}

console.log('\n═══ 3. Table 6 Low-Altitude Oblique Contraction & Page 3 Time Adjustment ═══');
{
  const cVert = LE.computeObliqueContraction(6.0, 46.0, 40.0, 16.0, 10, 1010);
  const cHoriz = LE.computeObliqueContraction(6.0, 6.0, 40.0, 16.0, 10, 1010);
  check('Table 6 vertical contraction at 6° is significant (>0.25\')', cVert.contractionMin > 0.25, `${cVert.contractionMin.toFixed(3)}'`);
  check('Table 6 near-horizontal contraction at 6° is tiny (<0.01\')', cHoriz.contractionMin < 0.01, `${cHoriz.contractionMin.toFixed(4)}'`);

  // Page 3 Robert Eno altitude adjustment check
  const adj = LE.computeAltitudeAdjustment({
    t1Sec: 22 * 3600 + 28 * 60 + 42,
    tObsSec: 22 * 3600 + 32 * 60 + 54, // +252s
    t2Sec: 22 * 3600 + 38 * 60 + 2,    // +560s span
    h1Deg: 47 + 12.0 / 60,
    h2Deg: 48 + 45.0 / 60              // +93.0'
  });
  near('Page 3 Table 8+7 interpolation matches exact linear', adj.hAdjStarkDeg * 60, adj.hAdjExactDeg * 60, 0.1, '\'');
}

console.log('\n═══ 4. End-to-End Verification of All 6 Worked 2026 Lunar Presets ═══');
const presets = LunarPresets.getPresets();
check('6 worked lunar presets loaded', presets.length === 6, `count=${presets.length}`);

for (const p of presets) {
  const d = p.data;
  const [y, mo, da] = d.date.split('-').map(Number);
  const drLat = M.dmToDeg(d.drLatDeg, d.drLatMin, d.drLatHemi === 'S' ? -1 : 1);
  const drLonEast = M.dmToDeg(d.drLonDeg, d.drLonMin, d.drLonHemi === 'W' ? -1 : 1);
  const res = LE.evaluateLunarSight({
    utcYear: y, utcMonth: mo, utcDay: da,
    watchGmtH: d.watchGmtH, watchGmtM: d.watchGmtM, watchGmtS: d.watchGmtS,
    drLatDeg: drLat, drLonDeg: drLonEast,
    otherBodyId: d.otherBodyId,
    altSource: d.altSource,
    heVal: d.heVal, heUnit: d.heUnit,
    moonAltLimb: d.moonAltLimb, otherAltLimb: d.otherAltLimb,
    hsMoonDeg: M.dmToDeg(d.hsMoonDeg, d.hsMoonMin, 1),
    hsOtherDeg: M.dmToDeg(d.hsOtherDeg, d.hsOtherMin, 1),
    dsDeg: M.dmToDeg(d.dsDeg, d.dsMin, 1),
    icMin: d.icSign * d.icMin,
    instErrMin: d.instSign * d.instErrMin,
    moonDistLimb: d.moonDistLimb,
    tempC: d.tempC, pressureMb: d.pressureMb,
    roundStark: true
  });

  const clearErrMin = Math.abs(res.dClearedDeg - res.exactClear.dTrueDeg) * 60;
  const d1ErrMin = Math.abs(res.d1Deg - res.hr1Block.distExactDeg) * 60;
  const d2ErrMin = Math.abs(res.d2Deg - res.hr2Block.distExactDeg) * 60;
  const gmtErrSec = Math.abs(res.watchErrorSecStark - p.expectedWatchErrSec);

  check(`[${p.id}] Geometry valid & Cleared D in [D#1, D#2] bracket`, res.geomValid && res.inBracket && res.maDeg > 5 && res.saDeg > 5,
    `Ma=${res.maDeg.toFixed(1)}°, Sa=${res.saDeg.toFixed(1)}°, D=${M.fmtDM(res.dClearedDeg, 1)}`);
  check(`[${p.id}] Stark 5-place D matches exact clearing within 0.10'`, clearErrMin <= 0.10, `err=${clearErrMin.toFixed(3)}'`);
  check(`[${p.id}] Stark D#1 & D#2 match exact ephemeris within 0.10'`, d1ErrMin <= 0.10 && d2ErrMin <= 0.10, `d1Err=${d1ErrMin.toFixed(3)}', d2Err=${d2ErrMin.toFixed(3)}'`);
  check(`[${p.id}] Recovers true GMT & Watch Error within 15s`, gmtErrSec <= 15,
    `recovered Δt=${Math.round(res.watchErrorSecStark)}s vs planted=${p.expectedWatchErrSec}s (err=${gmtErrSec.toFixed(1)}s)`);

  // Verify HTML formula cards, mini-tables & SVG diagrams render cleanly with zero NaN/undefined!
  const htmlAll = [
    LDocs.renderSec1Formulas(res),
    LDocs.renderSec2Formulas(res),
    LDocs.renderSec3Formulas(res),
    LDocs.renderSec4Formulas(res),
    LDiag.renderLunarSphere(res, 40, 24, true),
    LDiag.renderLunarClockAndLimb(res)
  ].join('\n');
  check(`[${p.id}] Formula cards, mini-tables & SVGs have no NaN/undefined`,
    htmlAll.length > 5000 && !/\bNaN\b|\bundefined\b/.test(htmlAll), `len=${htmlAll.length}`);
}

console.log('\n═══ 5. DOM ID Integrity & Static Asset Hygiene Audit ═══');
{
  const html = fs.readFileSync(path.join(rootDir, 'lunar.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(rootDir, 'js/lunarApp.js'), 'utf8');
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const usedIds = [...new Set([...appJs.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]))];
  const missing = usedIds.filter((id) => !htmlIds.has(id));
  check('All static $("...") IDs in lunarApp.js exist in lunar.html', missing.length === 0,
    missing.length ? `missing: ${missing.join(', ')}` : `${usedIds.length} IDs verified`);

  // Check prefix IDs for s2, h1, h2 Gaussian boxes & hour blocks
  const dynamicMissing = [];
  for (const pfx of ['s2', 'h1', 'h2']) {
    for (const sfx of ['g-left-sub', 'g-left-res', 'g-right-sub', 'g-right-res', 'g-branch']) {
      if (!htmlIds.has(`${pfx}-${sfx}`)) dynamicMissing.push(`${pfx}-${sfx}`);
    }
  }
  for (const pfx of ['h1', 'h2']) {
    for (const sfx of ['date', 'hr', 'star-block', 'sha-d', 'sha-m', 'aries-d', 'aries-m', 'starsum-d', 'starsum-m', 'star360-row', 'starg-d', 'starg-m', 'mgha-d', 'mgha-m', 'ogha-lbl', 'ogha-d', 'ogha-m', 'dgha-d', 'dgha-m', 'mdec-d', 'mdec-m', 'mdec-h', 'odec-lbl', 'odec-d', 'odec-m', 'odec-h', 'ddec-d', 'ddec-m', 'dec-rule', 'kgha', 'ldec1', 'ldec2', 'krsum', 'kdec', 'D-d', 'D-m']) {
      if (!htmlIds.has(`${pfx}-${sfx}`)) dynamicMissing.push(`${pfx}-${sfx}`);
    }
  }
  check('All dynamic h1-/h2-/s2- IDs exist in lunar.html', dynamicMissing.length === 0,
    dynamicMissing.length ? `missing: ${dynamicMissing.join(', ')}` : 'all present');

  // Verify Aries uses monochrome text variation selector in HTML & JS docs
  const docsJs = fs.readFileSync(path.join(rootDir, 'js/lunarFormulaDocs.js'), 'utf8');
  const tblJs = fs.readFileSync(path.join(rootDir, 'js/lunarTableGen.js'), 'utf8');
  const bareAries = (s) => /♈(?!&#xFE0E;|\uFE0E)/.test(s);
  check('Aries symbol uses U+FE0E monochrome selector in HTML/formula/table output',
    !bareAries(html.replace(/<option[\s\S]*?<\/option>/g, '').replace(/<optgroup[^>]*>/g, '').replace(/title="[^"]*"/g, '')) &&
    !bareAries(docsJs.replace(/Applies to:[^\n]*/g, '')) &&
    !bareAries(tblJs));
}

console.log(`\n══════════════════════════════════════════════════`);
console.log(`  RESULTS: ${passed} passed, ${failed} failed`);
console.log(`══════════════════════════════════════════════════\n`);
process.exit(failed > 0 ? 1 : 0);
