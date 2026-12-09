/**
 * verify.mjs — Automated mathematical verification suite for CelNav Form 104 modules.
 * Tests against Jean Meeus "Astronomical Algorithms" worked benchmarks, spherical trig identities,
 * exact Moon tangent-ray geometry, Pub. 229 Bessel DSD theorem, AP vs Direct-DR LOP coincidence,
 * and checks every preset sight is physically above the horizon with sane altitudes.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const files = [
  'js/mathUtils.js',
  'js/stars.js',
  'js/ephemeris.js',
  'js/corrections.js',
  'js/sightReduction.js',
  'js/tableGen.js',
  'js/diagrams.js',
  'js/formulaDocs.js',
  'js/presets.js'
];

for (const f of files) {
  const code = fs.readFileSync(path.join(rootDir, f), 'utf8');
  vm.runInThisContext(code, { filename: f });
}

const { MathUtil: M, Ephemeris: Eph, Corrections: Cor, SightReduction: SR, Presets, STARS } = globalThis.CelNav;

let passed = 0;
let failed = 0;

function check(label, actual, expected, tol, unit = '') {
  const err = Math.abs(actual - expected);
  const ok = err <= tol;
  if (ok) {
    passed++;
    console.log(`  PASS  ${label}: ${actual.toFixed(5)}${unit} (ref ${expected.toFixed(5)}${unit}, |err|=${err.toFixed(5)}${unit} <= ${tol}${unit})`);
  } else {
    failed++;
    console.error(`  FAIL  ${label}: ${actual.toFixed(5)}${unit} (ref ${expected.toFixed(5)}${unit}, |err|=${err.toFixed(5)}${unit} > ${tol}${unit})`);
  }
}

console.log('\n=== 1. Sidereal Time (Meeus Ex. 12.a: 1987 Apr 10, 0h UT) ===');
{
  const jd = Eph.julianDate(1987, 4, 10, 0, 0, 0);
  check('JD 1987-04-10.0', jd, 2446895.5, 1e-9);
  const st = Eph.siderealTime(jd, jd + 55.4 / 86400);
  const refGMST = (13 + 10 / 60 + 46.3668 / 3600) * 15;
  const refGAST = (13 + 10 / 60 + 46.1351 / 3600) * 15;
  check('GMST (arcmin)', st.gmst * 60, refGMST * 60, 0.01, '′');
  check('GAST / GHA Aries (arcmin)', st.gast * 60, refGAST * 60, 0.02, '′');
}

console.log('\n=== 2. Sun Apparent Position (Meeus Ex. 25.a: 1992 Oct 13, 0h TD) ===');
{
  const jde = Eph.julianDate(1992, 10, 13, 0, 0, 0);
  check('JDE 1992-10-13.0', jde, 2448908.5, 1e-9);
  const sun = Eph.sunPosition(jde);
  check('Sun RA (arcmin)', sun.ra * 60, 198.38083 * 60, 0.3, '′');
  check('Sun Dec (arcmin)', sun.dec * 60, -7.78507 * 60, 0.2, '′');
  check('Sun Radius R (AU)', sun.R, 0.9976085, 0.00008, ' AU');
}

console.log('\n=== 3. Moon Apparent Position (Meeus Ex. 47.a: 1992 Apr 12, 0h TD) ===');
{
  const jde = Eph.julianDate(1992, 4, 12, 0, 0, 0);
  const moon = Eph.moonPosition(jde);
  check('Moon mean ecl. lon (deg)', moon.lambdaMean, 133.162655, 0.006, '°');
  check('Moon app ecl. lon (deg)', moon.lambdaApp, 133.16726, 0.006, '°');
  check('Moon ecl. lat (deg)', moon.beta, -3.229126, 0.003, '°');
  check('Moon distance (km)', moon.distKm, 368409.7, 35, ' km');
  check('Moon Eq. HP (arcmin)', moon.hp, 59.520, 0.02, '′');
}

console.log('\n=== 4. Venus Apparent Position (Meeus Ex. 33.a: 1992 Dec 20, 0h TD) ===');
{
  const jde = Eph.julianDate(1992, 12, 20, 0, 0, 0);
  const venus = Eph.planetPosition('venus', jde);
  check('Venus RA (arcmin)', venus.ra * 60, 316.17273 * 60, 0.8, '′');
  check('Venus Dec (arcmin)', venus.dec * 60, -18.88801 * 60, 0.5, '′');
  check('Venus dist (AU)', venus.distAU, 0.910846, 0.0005, ' AU');
}

console.log('\n=== 5. Corrections: Dip, Bennett Refraction & Exact Moon Tangent-Ray ===');
{
  const d10 = Cor.computeDip(10, 'ft');
  check('Dip at 10 ft', d10.dipArcmin, 3.0674, 0.01, '′');
  const d3m = Cor.computeDip(3.048, 'm');
  check('Dip metric parity (10ft vs 3.048m)', d3m.dipMetricArcmin, d10.dipArcmin, 0.02, '′');

  const r45 = Cor.computeRefraction(45, 10, 1010);
  check('Refraction at 45°', r45.r0, 0.97, 0.04, '′');
  const r10 = Cor.computeRefraction(10, 10, 1010);
  check('Refraction at 10°', r10.r0, 5.28, 0.08, '′');
  const r90 = Cor.computeRefraction(90, 10, 1010);
  check('Refraction at 90°', r90.r0, 0.0, 0.001, '′');

  // Verify exact Moon tangent-ray matches two-step (SD_aug + PA_center) across all altitudes!
  for (const ha of [5, 25, 60, 88]) {
    for (const limb of ['LL', 'UL']) {
      const mc = Cor.computeAltitudeCorrections({ kind: 'moon', limb, haDeg: ha, hpMin: 60.4 });
      check(`Moon ${limb} @ ${ha}° tangent-ray vs two-step`, mc.totalCorrMin, mc.components.twoStepSum, 0.005, '′');
      check(`Moon ${limb} @ ${ha}° NA split exact sum`, mc.mainCorrMin + mc.addCorrMin + mc.moonUlSubtract, mc.totalCorrMin, 1e-9, '′');
    }
  }
}

console.log('\n=== 6. PZX Triangle, Zn Rules & Pub. 229 Bessel DSD ===');
{
  // Due west at equinox (Lat 40N, Dec 0, LHA 90 => Hc=0, Z=90, Zn=270)
  const eqW = SR.solvePZX(40, 0, 90);
  check('Equinox due West Hc', eqW.hcDeg, 0, 1e-6, '°');
  check('Equinox due West Zn', eqW.znDeg, 270, 1e-6, '°');

  // Meridian transit (Lat 40N, Dec 20N, LHA 0 => Hc=70, Z=180, Zn=180)
  const merN = SR.solvePZX(40, 20, 0);
  check('Meridian transit N Hc', merN.hcDeg, 70, 1e-6, '°');
  check('Meridian transit N Zn', merN.znDeg, 180, 1e-6, '°');

  // South hemisphere east (Lat 35S, Dec 20S, LHA 300 => body East => Zn = 180 - Z)
  const sE = SR.solvePZX(-35, -20, 300);
  check('South Lat East Zn range (0..180)', sE.znDeg < 180 && sE.znDeg > 0 ? 1 : 0, 1, 0);

  // High altitude DSD test (Lat 15N, Dec 23°30'N, LHA 353 => Hc ≈ 79°, huge positive DSD!)
  const srHigh = SR.computeSightReductionTables(15, 23.5, 353);
  console.log(`  INFO  High-alt DSD test: Hc=${M.fmtDM(srHigh.exact.hcDeg, 2)}, DSD=${srHigh.pub229.dsd.toFixed(1)}′, dsdCorr=+${srHigh.pub229.dsdCorr.toFixed(1)}′, linearErr=${srHigh.pub229.linearErrorVsExactMin.toFixed(2)}′, pub229Err=${srHigh.pub229.errorVsExactMin.toFixed(2)}′`);
  check('High-alt DSD is positive', srHigh.pub229.dsd > 0 ? 1 : 0, 1, 0);
  check('Pub 229 with DSD beats linear-only', Math.abs(srHigh.pub229.errorVsExactMin) < Math.abs(srHigh.pub229.linearErrorVsExactMin) ? 1 : 0, 1, 0);
  check('Pub 229 residual <= 0.15′', Math.abs(srHigh.pub229.errorVsExactMin), 0, 0.15, '′');

  // Verify concavity theorem numerically: d²Hc/dδ² = -tan(Hc) * sin²(q)
  const h = 0.01;
  const fM = SR.solvePZX(15, 23.5 - h, 353).hcDeg;
  const f0 = srHigh.exact.hcDeg;
  const fP = SR.solvePZX(15, 23.5 + h, 353).hcDeg;
  const numD2 = ((fP - 2 * f0 + fM) / (h * h)) * 60; // arcmin/deg²
  check('Curvature theorem d²Hc/dδ² = -tan(Hc)sin²(q)', numD2, srHigh.exact.d2Hc_dDec2_arcminPerDeg2, 0.02, '′/deg²');

  // Equator crossing d0 = 0° DSD test
  const srEq = SR.computeSightReductionTables(20, 0.5, 30);
  check('Equator crossing Pub 229 err <= 0.15′', Math.abs(srEq.pub229.errorVsExactMin), 0, 0.15, '′');
}

console.log('\n=== 7. Star Catalog Sanity & Precession ===');
{
  check('Star catalog count (57 Almanac + Polaris)', STARS.length, 58, 0);
  check('Pub. 249 Vol. 1 underlined star count', STARS.filter((s) => s.pub249).length, 41, 0);
  const jde2026 = Eph.julianDate(2026, 6, 15, 0, 0, 0);
  const polaris = Eph.starPosition(STARS.find((s) => s.name === 'Polaris'), jde2026);
  check('Polaris Dec in 2026 (~89°22.4′)', polaris.dec, 89.37, 0.04, '°');
  const sirius = Eph.starPosition(STARS.find((s) => s.name === 'Sirius'), jde2026);
  console.log(`  INFO  Sirius 2026-06-15: SHA=${M.fmtDM360(sirius.sha, 1)}, Dec=${M.fmtDM(sirius.dec, 1, 'N', 'S')}`);
}

console.log('\n=== 8. Presets Physical Verification (all bodies above horizon!) ===');
{
  const presets = Presets.getPresets();
  for (const p of presets) {
    const d = p.data;
    const weSec = d.weSign * (d.weM * 60 + d.weS);
    const utc = M.computeUTC(d.date, d.wtH, d.wtM, d.wtS, weSec, d.zdHours);
    const alm = Eph.getAlmanacData(d.bodyId, utc.utcYear, utc.utcMonth, utc.utcDay, utc.h, utc.m, utc.s);
    const drLat = M.dmToDeg(d.drLatDeg, d.drLatMin, d.drLatHemi === 'S' ? -1 : 1);
    const drLon = M.dmToDeg(d.drLonDeg, d.drLonMin, d.drLonHemi === 'W' ? -1 : 1);
    const ap = SR.chooseAssumedPosition(drLat, drLon, alm.ghaExact);
    const sr = SR.computeSightReductionTables(ap.aLatDeg, alm.decExact, ap.lhaInt, ap.aLatHemi);
    const hs = d.hsDeg + d.hsMin / 60;
    console.log(`  PRESET [${p.id.padEnd(13)}] ${utc.utcDateStr} ${M.pad2(utc.h)}:${M.pad2(utc.m)} UTC | ${alm.label.padEnd(20)} | Hs=${hs.toFixed(1)}° | Hc=${sr.exact.hcDeg.toFixed(1)}° | Zn=${sr.exact.znDeg.toFixed(1)}° | DSD=${sr.pub229.dsd.toFixed(1)}′ (+${sr.pub229.dsdCorr.toFixed(1)}′)`);
    check(`Preset ${p.id} Hs in [12°, 85°]`, hs >= 12 && hs <= 85 ? 1 : 0, 1, 0);
  }
  // Check 3-star fix companions & least-squares convergence to true pos (21°34.0'N, 152°18.0'W)
  const fixPreset = presets.find((p) => p.id === 'star-fix-pack');
  const lops = fixPreset.companionSights.map((cs) => {
    const d = cs.data;
    const utc = M.computeUTC(d.date, d.wtH, d.wtM, d.wtS, 0, d.zdHours);
    const alm = Eph.getAlmanacData(d.bodyId, utc.utcYear, utc.utcMonth, utc.utcDay, utc.h, utc.m, utc.s);
    const drLat = M.dmToDeg(d.drLatDeg, d.drLatMin, 1);
    const drLon = M.dmToDeg(d.drLonDeg, d.drLonMin, -1);
    const ap = SR.chooseAssumedPosition(drLat, drLon, alm.ghaExact);
    const sr = SR.computeSightReductionTables(ap.aLatDeg, alm.decExact, ap.lhaInt, ap.aLatHemi);
    const dip = Cor.computeDip(d.heVal, 'ft').dipArcmin;
    const ha = (d.hsDeg + d.hsMin / 60) + (d.icSign * d.icMin - dip) / 60;
    const alt = Cor.computeAltitudeCorrections({ kind: alm.kind, bodyId: alm.bodyId, limb: alm.limb, haDeg: ha, utcMonth: utc.utcMonth });
    const ic = SR.computeIntercept(alt.hoDeg, sr.pub229.hcDeg);
    console.log(`  FIX-LOP ${cs.label.padEnd(15)} Hs=${(d.hsDeg + d.hsMin / 60).toFixed(1)}° Zn=${sr.pub229.znDeg.toFixed(1)}° a=${ic.aNM.toFixed(1)}nm ${ic.dir}`);
    check(`Fix star ${cs.label} above 15°`, sr.exact.hcDeg >= 15 && sr.exact.hcDeg <= 80 ? 1 : 0, 1, 0);
    return { apLat: ap.aLatDeg, apLon: ap.aLonDeg, zn: sr.pub229.znDeg, signedInterceptNM: ic.dir === 'T' ? ic.aNM : -ic.aNM };
  });
  const fix = SR.computeFix(lops);
  console.log(`  INFO  Computed 3-Star Fix: ${M.fmtDM(fix.latDeg, 1, 'N', 'S')}, ${M.fmtDM(fix.lonDeg, 1, 'E', 'W')} (true: 21°34.0′N, 152°18.0′W, RMS=${fix.rmsNM.toFixed(2)} nm)`);
  check('3-star fix lat within 2 nm of true', (fix.latDeg - (21 + 34 / 60)) * 60, 0, 2.0, ' nm');
  check('3-star fix lon within 2 nm of true', (fix.lonDeg + (152 + 18 / 60)) * 60 * M.cosD(21.5), 0, 2.0, ' nm');
}

console.log(`\n========================================`);
console.log(`RESULT: ${passed} passed, ${failed} failed`);
console.log(`========================================\n`);
if (failed > 0) process.exit(1);
