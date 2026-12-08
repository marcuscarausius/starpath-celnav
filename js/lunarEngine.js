/**
 * lunarEngine.js — Complete mathematical engine for Bruce Stark's
 * "Tables for Clearing the Lunar Distance and Finding Universal Time by Sextant Observation"
 * (Starpath Publications) + Robert Eno's Page 3 Altitude-to-Common-Time worksheet.
 *
 * Exposes globalThis.CelNav.LunarEngine (zero dependencies, runs in browser file:// and Node vm).
 *
 * Implements both:
 *  1) Exact double-precision spherical geometry & orbital ephemeris (zero-approximation reference)
 *  2) Authentic Bruce Stark paper-table workflow:
 *     - Option 1: Table 1 (Measured Hs -> Sa, Ma via IC + Dip ± SD)
 *     - Option 2: WWP & WWRef ("Wrong Way" iterative Parallax & Refraction: Computed Hc -> Sa, Ma)
 *     - Table 2 (Moon Refraction & Parallax split into integer HP + HP-tenths sidebar, plus Q2 with -12,7 shift)
 *     - Table 3 (Other Body Refraction & Parallax for Sun/Venus/Mars/Jupiter/Saturn/Stars, plus Q3 with +12,7 shift)
 *     - Ma ~ Sa -> H ~ H (Left '-' column when Sa > Ma; Right '+' column when Ma > Sa)
 *     - Table 4 (Moon Augmented SD), Table 5 (Sun Orbital SD), Table 6 (Low-altitude oblique SD contraction)
 *     - Table K (negative log10 haversine to 5 decimals) & Gaussians Table (log10(1 + 10^-dK))
 *     - Cleared Lunar Distance D, Preceding Hour D#1, Following Hour D#2 (using log Dec = -log10 cos dec)
 *     - Table 7 (log10(240 / dMin)) & Table 8 (log10(3600 / tSec)) -> Computed GMT, Watch Error & Longitude
 *     - Page 3 Altitude Adjustment to Common Time via Table 8 & Table 7
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const Eph = CelNav.Ephemeris;
  const Cor = CelNav.Corrections;
  const SR = CelNav.SightReduction;
  const { sinD, cosD, tanD, asinD, acosD, atan2D, wrap360, roundTo } = M;

  // Bruce Stark's exact zero-shift constant for Table 2 / Table 3 Q columns:
  // For any star/sun/planet, -log10(cos S / cos s) ≈ -R0 / ln(10) >= -0.000127 ("-12,7" in units of 10^-5).
  // Stark adds +0.000127 to Table 3 and subtracts 0.000127 from Table 2 so BOTH entries stay positive
  // and cancel identically upon addition: Q2 + Q3 === -log10((cos M * cos S) / (cos m * cos s)).
  const Q_SHIFT = 0.000127;
  const MOON_K = 0.2725076; // IAU Moon/Earth radius ratio (matches corrections.js)

  // ── Core Stark Logarithmic Functions ───────────────────────────────────────

  /** Haversine of angle in degrees: hav(x) = sin^2(x/2) = (1 - cos x)/2. */
  function havD(deg) {
    const s = sinD(deg / 2);
    return s * s;
  }

  /** Inverse haversine in degrees [0, 180]. */
  function ahavD(h) {
    const clamped = Math.max(0, Math.min(1, h));
    return 2 * asinD(Math.sqrt(clamped));
  }

  /**
   * Stark Table K: Negative base-10 logarithm of haversine.
   * K(x) = -log10(hav(x)) = -2 * log10(sin(x / 2)) >= 0.
   * Returns Infinity if x == 0 (guarded at 1e-12 deg).
   */
  function tableK(deg) {
    const a = Math.abs(deg);
    if (a <= 1e-9) return 18.0; // effectively infinite (hav = 0)
    const h = havD(a);
    return -Math.log10(Math.max(1e-18, h));
  }

  /** Inverse of Stark Table K: angle in degrees [0, 180] from K = -log10(hav(x)). */
  function invTableK(kVal) {
    if (!Number.isFinite(kVal) || kVal >= 17.5) return 0;
    if (kVal <= 0) return 180;
    const h = Math.pow(10, -kVal);
    return ahavD(h);
  }

  /**
   * Stark Gaussians Table (addition logarithm for negative logs):
   * Given K_min and K_max with dK = K_max - K_min >= 0:
   *   10^(-K_min) + 10^(-K_max) = 10^(-K_min) * (1 + 10^(-dK))
   *   => -log10(sum) = K_min - G(dK), where G(dK) = log10(1 + 10^(-dK)) in (0, 0.30103].
   */
  function tableGaussian(dK) {
    const d = Math.max(0, dK);
    if (d > 12) return 0;
    return Math.log10(1 + Math.pow(10, -d));
  }

  /**
   * Stark "log Dec." Table: Negative base-10 logarithm of cosine of declination.
   * logDec(dec) = -log10(cos(dec)) >= 0.
   */
  function tableLogDec(decDeg) {
    const c = cosD(Math.min(89.9999, Math.abs(decDeg)));
    return -Math.log10(Math.max(1e-12, c));
  }

  /**
   * Stark Table 7 (Proportional Logarithm of Arc, base 240.0' = 4°):
   * T7(arcMin) = log10(240.0 / arcMin) = log10(2400 / (10 * arcMin)).
   * Stark benchmark: T7(31.8') = log10(2400 / 318) = 0.8778.
   */
  function table7(arcMin) {
    const m = Math.abs(arcMin);
    if (m <= 1e-6) return 6.0;
    return Math.log10(240.0 / m);
  }

  /** Inverse of Stark Table 7: arcminutes from T7 value. */
  function invTable7(val) {
    return 240.0 * Math.pow(10, -val);
  }

  /**
   * Stark Table 8 (Proportional Logarithm of Time, base 3600 s = 60 min):
   * T8(sec) = log10(3600 / sec) = log10(60 / min).
   */
  function table8(seconds) {
    const s = Math.abs(seconds);
    if (s <= 1e-6) return 6.0;
    return Math.log10(3600.0 / s);
  }

  /** Inverse of Stark Table 8: seconds from T8 value. */
  function invTable8(val) {
    return 3600.0 * Math.pow(10, -val);
  }

  // ── Formatting helpers matching Bruce Stark's printed tables ───────────────

  /**
   * Format a 5-decimal K or Gaussian value with Stark's vertical bar marker ("X.XX|XXX")
   * or plain string ("X.XXXXX").
   */
  function fmtK(val, withBar = false) {
    if (!Number.isFinite(val)) return '—';
    const r = roundTo(Math.max(0, val), 5);
    const s = r.toFixed(5); // e.g. "0.30103"
    if (!withBar) return s;
    const [intPart, decPart] = s.split('.');
    return `${intPart}.${decPart.slice(0, 2)}<span class="k-bar">|</span>${decPart.slice(2)}`;
  }

  /**
   * Format a 6-decimal value (half of sum of two K's, or Q) using Stark's comma
   * before the 6th decimal place, e.g. "0.41234,5" or for Q "342,6" (units of 10^-5).
   */
  function fmtK6(val, withBar = false) {
    if (!Number.isFinite(val)) return '—';
    const r = roundTo(val, 6);
    const sign = r < 0 ? '−' : '';
    const s = Math.abs(r).toFixed(6); // "0.412345"
    const [intPart, decPart] = s.split('.');
    if (!withBar) return `${sign}${intPart}.${decPart.slice(0, 5)},${decPart.slice(5)}`;
    return `${sign}${intPart}.${decPart.slice(0, 2)}<span class="k-bar">|</span>${decPart.slice(2, 5)},${decPart.slice(5)}`;
  }

  /**
   * Format Q in Bruce Stark's printed compact notation: units of 10^-5 with 6th decimal after comma!
   * Example: 0.003426 -> "342,6" (and full decimal "0.00342,6").
   */
  function fmtQStark(qVal) {
    if (!Number.isFinite(qVal)) return '—';
    const scaled = roundTo(qVal * 100000, 1);
    const sign = scaled < 0 ? '−' : '';
    const abs = Math.abs(scaled);
    const whole = Math.floor(abs + 1e-9);
    const tenth = Math.round((abs - whole) * 10);
    return `${sign}${whole},${tenth}`;
  }

  // ── Semidiameter & Low-Altitude Contraction (Tables 4, 5, 6) ───────────────

  /**
   * Stark Table 4: Moon's Augmented Semidiameter (arcminutes) given apparent altitude Ma and HP.
   * Uses exact topocentric distance ratio: sin(SD_aug) = sin(SD0) * cos(H1) / cos(M_true),
   * where H1 = Ma - R(Ma) and sin(M_true - H1) = sin(HP) * cos(H1).
   */
  function computeMoonAugSD(maDeg, hpMin, tempC = 10, pressureMb = 1010) {
    const hpDeg = hpMin / 60;
    const sinHP = sinD(hpDeg);
    const sdGeo = asinD(MOON_K * sinHP) * 60;
    const ref = Cor.computeRefraction(maDeg, tempC, pressureMb);
    const h1 = maDeg - ref.r / 60;
    const paCenterDeg = asinD(sinHP * cosD(h1));
    const mTrue = h1 + paCenterDeg;
    const denom = Math.sqrt(Math.max(1e-9, 1 + sinHP * sinHP - 2 * sinHP * sinD(mTrue)));
    const sdAug = asinD((MOON_K * sinHP) / denom) * 60;
    const augAmount = sdAug - sdGeo;
    return {
      sdGeo,
      sdAug,
      augAmount,
      h1,
      mTrue,
      paCenterMin: paCenterDeg * 60,
      refMin: ref.r
    };
  }

  /**
   * Stark Table 6: Low-Altitude Oblique Semidiameter Contraction due to differential refraction.
   * Bruce Stark's exact formula:
   *   Delta_v = (R(h - SD) - R(h + SD)) / 2  (difference in refraction across the vertical semidiameter)
   *   Contraction along the lunar-distance great circle = Delta_v * cos^2(theta),
   * where theta is the "Angle from the Vertical" at the low body toward the companion body:
   *   cos(theta) = (sin(h_other) - sin(h_low) * cos(D)) / (cos(h_low) * sin(D)).
   */
  function computeObliqueContraction(hLowDeg, hOtherDeg, distDeg, sdMin, tempC = 10, pressureMb = 1010) {
    if (sdMin <= 0 || hLowDeg >= 45 || distDeg <= 0.5 || distDeg >= 179.5) {
      return { contractionMin: 0, deltaVertMin: 0, angleFromVertDeg: 90, cosTheta: 0, active: false };
    }
    const sdDeg = sdMin / 60;
    const hBelow = Math.max(0.1, hLowDeg - sdDeg);
    const hAbove = Math.min(89.9, hLowDeg + sdDeg);
    const rBelow = Cor.computeRefraction(hBelow, tempC, pressureMb).r;
    const rAbove = Cor.computeRefraction(hAbove, tempC, pressureMb).r;
    // Scale to exact semidiameter if hLowDeg - sdDeg hit floor
    const actualSpan = (hAbove - hBelow) / 2;
    const deltaVertMin = actualSpan > 1e-6 ? ((rBelow - rAbove) / 2) * (sdDeg / actualSpan) : 0;

    const denom = Math.max(1e-7, cosD(hLowDeg) * sinD(distDeg));
    const cosTheta = Math.max(-1, Math.min(1, (sinD(hOtherDeg) - sinD(hLowDeg) * cosD(distDeg)) / denom));
    const angleFromVertDeg = acosD(Math.abs(cosTheta));
    const contractionMin = Math.max(0, deltaVertMin * cosTheta * cosTheta);

    return {
      contractionMin,
      deltaVertMin,
      angleFromVertDeg,
      cosTheta,
      active: contractionMin >= 0.005
    };
  }

  // ── Option 1 (Table 1) & Option 2 (WWP + WWRef) ───────────────────────────

  /**
   * Stark Table 1: Convert measured Sextant Altitude Hs to Apparent Altitude of Center (Ma or Sa).
   * Combines Index Correction (applied to Hs), Dip of Horizon (-0.97' sqrt(ft)), and ±SD of sighted limb.
   */
  function computeTable1(opts) {
    const {
      kind, // 'moon' | 'sun' | 'planet' | 'star'
      limb = 'LL', // 'LL' | 'UL' | 'center'
      hsDeg,
      icMin = 0,
      heVal = 0,
      heUnit = 'ft',
      hpMin = 0,
      sdSunMin = 16.0,
      tempC = 10,
      pressureMb = 1010
    } = opts;

    const dip = Cor.computeDip(heVal, heUnit);
    const haLimb = hsDeg + (icMin - dip.dipArcmin) / 60;
    let sdApplied = 0;
    let sdNote = 'Point source (0.0′)';

    if (kind === 'sun') {
      const sign = limb === 'UL' ? -1 : 1;
      sdApplied = sign * sdSunMin;
      sdNote = `${limb === 'UL' ? '−' : '+'}Sun SD (${sdSunMin.toFixed(2)}′)`;
    } else if (kind === 'moon') {
      const sign = limb === 'UL' ? -1 : 1;
      // Estimate center apparent altitude iteratively (1 step converges to <0.001')
      const sdEst = computeMoonAugSD(Math.max(1, haLimb), hpMin, tempC, pressureMb).sdAug;
      const maEst = haLimb + (sign * sdEst) / 60;
      const sdExact = computeMoonAugSD(Math.max(1, maEst), hpMin, tempC, pressureMb).sdAug;
      sdApplied = sign * sdExact;
      sdNote = `${limb === 'UL' ? '−' : '+'}Moon Aug SD (${sdExact.toFixed(2)}′)`;
    }

    // Table 1 entry in Stark's book tabulates Dip ± SD (after IC, or total IC − Dip ± SD).
    // We report both pure Table 1 (Dip ± SD) and combined with IC so the form stays crystal clear.
    const table1CorrMin = -dip.dipArcmin + sdApplied;
    const totalCorrMin = icMin + table1CorrMin;
    const appAltDeg = hsDeg + totalCorrMin / 60;

    return {
      dip,
      icMin,
      sdApplied,
      sdNote,
      table1CorrMin,
      totalCorrMin,
      appAltDeg
    };
  }

  /**
   * Stark "Wrong Way" Parallax (WWP) and "Wrong Way" Refraction (WWRef):
   * Inverts true geocentric altitude Hc -> apparent altitude of center (Ma or Sa).
   *   Forward physics:  H_true = H_app - R(H_app) + PA(H_app - R(H_app))
   *   Step 1 (WWP):     Find H1 such that H1 + PA(H1) = Hc  =>  WWP = -(Hc - H1) = -PA(H1) <= 0
   *   Step 2 (WWRef):   Find H_app such that H_app - R(H_app) = H1  =>  WWRef = +(H_app - H1) = +R(H_app) >= 0
   *   Check:            H_app = Hc + WWP + WWRef  (exact inverse to < 1e-6 arcmin!)
   */
  function computeWrongWay(opts) {
    const {
      kind, // 'moon' | 'sun' | 'planet' | 'star'
      hcDeg,
      hpMin = 0,
      tempC = 10,
      pressureMb = 1010
    } = opts;

    const hpDeg = hpMin / 60;
    const sinHP = sinD(hpDeg);

    // Step 1: Iterative Wrong-Way Parallax (solves H1 + asin(sin(HP)*cos(H1)) = Hc)
    let h1 = hcDeg;
    const wwpIters = [];
    if (hpMin > 0.0001) {
      for (let i = 0; i < 6; i++) {
        const paDeg = asinD(sinHP * cosD(h1));
        h1 = hcDeg - paDeg;
        wwpIters.push({ iter: i + 1, paMin: paDeg * 60, h1Deg: h1 });
      }
    }
    const wwpMin = (h1 - hcDeg) * 60; // negative (subtracted from Hc)

    // Step 2: Iterative Wrong-Way Refraction (solves H_app - R(H_app) = H1)
    let hApp = h1;
    const wwrefIters = [];
    for (let i = 0; i < 6; i++) {
      const rMin = Cor.computeRefraction(hApp, tempC, pressureMb).r;
      hApp = h1 + rMin / 60;
      wwrefIters.push({ iter: i + 1, refMin: rMin, hAppDeg: hApp });
    }
    const wwrefMin = (hApp - h1) * 60; // positive (added to H1)

    // Note: For Sun/Venus/Mars, Stark folds the tiny solar/planetary parallax into WWRef (or Table 3).
    // For Moon, WWP and WWRef are separate lines on the form; for Other Body, net WWRef = +R - PA.
    const otherNetWWRefMin = kind === 'moon' ? wwrefMin : (wwrefMin + wwpMin);

    return {
      hcDeg,
      h1Deg: h1,
      appAltDeg: hApp,
      wwpMin: kind === 'moon' ? wwpMin : 0,
      wwrefMin: kind === 'moon' ? wwrefMin : otherNetWWRefMin,
      rawParallaxMin: wwpMin,
      rawRefractionMin: wwrefMin,
      wwpIters,
      wwrefIters
    };
  }

  // ── Stark Tables 2 & 3 (Refraction, Parallax, and Zero-Shifted Q) ─────────

  /**
   * Stark Table 2 (Moon Refraction & Parallax + Moon portion of Q).
   * Splits into:
   *   - Main row at integer HP_base = floor(HP) (53'–61')
   *   - Sidebar row for the HP tenths remainder (HP - HP_base in [0.0', 0.9'])
   * Exact physics:
   *   H1 = Ma - R(Ma)
   *   M_true = H1 + asin(sin(HP) * cos(H1))
   *   c_M = (M_true - Ma) * 60  (> 0, always positive for Moon above ~0.5°)
   *   q_M_exact = -log10(cos(M_true) / cos(Ma))  (> 0)
   *   Q_2 = q_M_exact - Q_SHIFT  (still positive; cancels +Q_SHIFT in Table 3!)
   */
  function computeTable2(maDeg, hpMin, tempC = 10, pressureMb = 1010) {
    const evalAtHP = (hpVal) => {
      const ref = Cor.computeRefraction(maDeg, tempC, pressureMb);
      const h1 = maDeg - ref.r / 60;
      const paDeg = asinD(sinD(hpVal / 60) * cosD(h1));
      const mTrue = h1 + paDeg;
      const corrMin = (mTrue - maDeg) * 60; // PA - R > 0
      const qExact = -Math.log10(Math.max(1e-12, cosD(mTrue)) / Math.max(1e-12, cosD(maDeg)));
      return { refMin: ref.r, h1, paMin: paDeg * 60, mTrue, corrMin, qExact };
    };

    const hpBase = Math.floor(hpMin);
    const hpRem = roundTo(hpMin - hpBase, 2);

    const base = evalAtHP(hpBase);
    const full = evalAtHP(hpMin);

    const mainCorrMin = base.corrMin;
    const remCorrMin = full.corrMin - base.corrMin;
    const totalCorrMin = full.corrMin;

    // Stark zero-shift applied once to Table 2 main entry:
    const mainQ = base.qExact - Q_SHIFT;
    const remQ = full.qExact - base.qExact;
    const totalQ2 = full.qExact - Q_SHIFT;

    return {
      maDeg,
      hpMin,
      hpBase,
      hpRem,
      refMin: full.refMin,
      paMin: full.paMin,
      mTrueDeg: full.mTrue,
      mainCorrMin,
      remCorrMin,
      totalCorrMin,
      qExactMoon: full.qExact,
      mainQ,
      remQ,
      totalQ2
    };
  }

  /**
   * Stark Table 3 (Other Body Refraction & Parallax + Other Body portion of Q).
   * Exact physics:
   *   H1 = Sa - R(Sa)
   *   S_true = H1 + PA(H1)  (where PA = 0 for stars, ~0.15'*cos(Sa) for Sun, p*cos(Sa) for Venus/Mars)
   *   c_S = (Sa - S_true) * 60 = R(Sa) - PA(H1) >= 0  (positive magnitude of downward net shift!)
   *   q_S_exact = -log10(cos(S_true) / cos(Sa))  (<= 0, typically -0.000122)
   *   Q_3 = q_S_exact + Q_SHIFT  (always >= 0, typically +0.000005, cancels -Q_SHIFT in Table 2!)
   */
  function computeTable3(saDeg, kind, hpMin = 0, tempC = 10, pressureMb = 1010) {
    const ref = Cor.computeRefraction(saDeg, tempC, pressureMb);
    const h1 = saDeg - ref.r / 60;
    const effectiveHP = kind === 'star' ? 0 : hpMin;
    const paDeg = effectiveHP > 0 ? asinD(sinD(effectiveHP / 60) * cosD(h1)) : 0;
    const sTrue = h1 + paDeg;
    const corrMin = (saDeg - sTrue) * 60; // R - PA >= 0
    const qExactOther = -Math.log10(Math.max(1e-12, cosD(sTrue)) / Math.max(1e-12, cosD(saDeg)));
    const q3 = qExactOther + Q_SHIFT;

    return {
      saDeg,
      kind,
      hpMin: effectiveHP,
      refMin: ref.r,
      paMin: paDeg * 60,
      sTrueDeg: sTrue,
      corrMin,
      qExactOther,
      q3
    };
  }

  // ── Exact Spherical Clearing & Stark Gaussian Addition Helper ──────────────

  /**
   * Exact double-precision clearing of lunar distance (zero approximation):
   *   cos(dZ) = (cos Da - sin Ma sin Sa) / (cos Ma cos Sa)
   *   cos(D)  = sin M sin S + cos M cos S cos(dZ)
   * Equivalently in haversines (algebraically identical):
   *   hav(D)  = (cos M cos S / (cos Ma cos Sa)) * sqrt(hav(Da - |Ma-Sa|) * hav(Da + |Ma-Sa|)) + hav(|M - S|)
   */
  function clearLunarExact(daDeg, maDeg, saDeg, mTrueDeg, sTrueDeg) {
    const cosMa = cosD(maDeg);
    const cosSa = cosD(saDeg);
    const cosdZ = Math.max(-1, Math.min(1, (cosD(daDeg) - sinD(maDeg) * sinD(saDeg)) / Math.max(1e-12, cosMa * cosSa)));
    const cosDTrue = Math.max(-1, Math.min(1, sinD(mTrueDeg) * sinD(sTrueDeg) + cosD(mTrueDeg) * cosD(sTrueDeg) * cosdZ));
    const dTrueDeg = acosD(cosDTrue);
    return {
      dTrueDeg,
      deltaZDeg: acosD(cosdZ),
      cosdZ
    };
  }

  /**
   * Perform Stark's Gaussian Addition on two K-values:
   *   kLeft  (e.g., K(H~H) or K(Dec diff))
   *   kRight (e.g., half+Q or K(dGHA) + logDec1 + logDec2)
   * Computes kResult = -log10(10^(-kLeft) + 10^(-kRight)) = K_min - G(K_max - K_min).
   * Returns complete trace matching Stark's left/right columns and "or" cross-over routing!
   */
  function starkGaussianAdd(kLeft, kRight, round5 = true) {
    const kl = round5 ? roundTo(kLeft, 5) : kLeft;
    const kr = round5 ? roundTo(kRight, 5) : kRight;

    // Possibility 1: kRight <= kLeft (copy right under left; subtract on left; Gaussian goes under right; final K on right)
    // Possibility 2: kLeft < kRight  (copy left under right; subtract on right; Gaussian goes under left; final K on left)
    const branch = kr <= kl ? 'right-lesser' : 'left-lesser';
    const kMin = Math.min(kl, kr);
    const kMax = Math.max(kl, kr);
    const dK = round5 ? roundTo(kMax - kMin, 5) : (kMax - kMin);
    const gRaw = tableGaussian(dK);
    const gVal = round5 ? roundTo(gRaw, 5) : gRaw;
    const kFinal = round5 ? roundTo(kMin - gVal, 5) : (kMin - gVal);
    const angleDeg = invTableK(kFinal);

    return {
      kLeft: kl,
      kRight: kr,
      branch, // 'right-lesser' (Possibility 1) | 'left-lesser' (Possibility 2)
      kMin,
      kMax,
      dK,
      gVal,
      kFinal,
      angleDeg,
      angleRoundedDeg: roundTo(angleDeg * 60, 1) / 60
    };
  }

  // ── Whole-Hour Almanac Distance Computation (Page 2: D#1 and D#2) ──────────

  /** Get GHA, Dec, HP, SD, SHA, GHA Aries for a body at an exact whole UTC hour (jdUT). */
  function getBodyAtJD(bodyId, jdUT, dT) {
    const jde = jdUT + dT / 86400;
    const st = Eph.siderealTime(jdUT, jde);
    const isSun = bodyId === 'sun' || bodyId === 'sun-ll' || bodyId === 'sun-ul';
    const isMoon = bodyId === 'moon' || bodyId === 'moon-ll' || bodyId === 'moon-ul';
    const isPlanet = ['venus', 'mars', 'jupiter', 'saturn'].includes(bodyId);
    const isStar = bodyId.startsWith('star:');

    if (isMoon) {
      const r = Eph.moonPosition(jde);
      return {
        kind: 'moon', label: 'Moon',
        gha: wrap360(st.gast - r.ra), dec: r.dec, hp: r.hp, sd: r.sd,
        sha: 0, ghaAries: st.gast, raw: r, st
      };
    }
    if (isSun) {
      const r = Eph.sunPosition(jde);
      return {
        kind: 'sun', label: 'Sun',
        gha: wrap360(st.gast - r.ra), dec: r.dec, hp: r.hp, sd: r.sd,
        sha: 0, ghaAries: st.gast, raw: r, st
      };
    }
    if (isPlanet) {
      const r = Eph.planetPosition(bodyId, jde);
      const name = bodyId[0].toUpperCase() + bodyId.slice(1);
      return {
        kind: 'planet', label: name,
        gha: wrap360(st.gast - r.ra), dec: r.dec, hp: r.hp, sd: 0,
        sha: 0, ghaAries: st.gast, raw: r, st
      };
    }
    if (isStar) {
      const starName = bodyId.slice(5);
      const star = CelNav.STARS.find((s) => s.name === starName) || CelNav.STARS[0];
      const r = Eph.starPosition(star, jde);
      const ghaStar = wrap360(st.gast + r.sha);
      return {
        kind: 'star', label: star.name,
        gha: ghaStar, dec: r.dec, hp: 0, sd: 0,
        sha: r.sha, ghaAries: st.gast, raw: r, st, star
      };
    }
    throw new Error(`Unknown lunar companion bodyId: ${bodyId}`);
  }

  /**
   * Exact spherical angular separation between two equatorial positions (GHA, Dec).
   * Exact formula: hav(D) = cos(dec1)*cos(dec2)*hav(dGHA) + hav(dec1 - dec2).
   */
  function exactAngularDistance(gha1, dec1, gha2, dec2) {
    let dGha = Math.abs(wrap360(gha1) - wrap360(gha2));
    if (dGha > 180) dGha = 360 - dGha;
    const dDec = Math.abs(dec1 - dec2);
    const h = cosD(dec1) * cosD(dec2) * havD(dGha) + havD(dDec);
    return ahavD(h);
  }

  /**
   * Compute one Page-2 hourly distance block (D#1 or D#2) via Bruce Stark's exact workflow:
   *   - Optional Star GHA = SHA + GHA Aries (- 360 if >= 360)
   *   - GHA difference (<= 180°) -> K(dGHA)
   *   - Dec 1 -> log Dec 1, Dec 2 -> log Dec 2
   *   - Right column sum = K(dGHA) + log Dec 1 + log Dec 2
   *   - Dec difference (Same=subtract, Contrary=add) -> K(dDec)
   *   - Gaussian addition -> K(D_hr) -> inverse Table K -> D_hr
   */
  function computeHourDistanceBlock(moonPos, otherPos, roundStark = true) {
    // Round Almanac entries to 0.1' if mimicking paper Nautical Almanac
    const r01 = (deg) => (roundStark ? roundTo(deg * 60, 1) / 60 : deg);

    const isStar = otherPos.kind === 'star';
    const sha = r01(otherPos.sha);
    const ghaAries = r01(otherPos.ghaAries);
    const starSumRaw = sha + ghaAries;
    const starWrapped = starSumRaw >= 360;
    const otherGha = isStar ? (starWrapped ? starSumRaw - 360 : starSumRaw) : r01(otherPos.gha);
    const moonGha = r01(moonPos.gha);

    let ghaDiff = Math.abs(moonGha - otherGha);
    let ghaWrapped360 = false;
    if (ghaDiff > 180) {
      ghaDiff = 360 - ghaDiff;
      ghaWrapped360 = true;
    }

    const moonDec = r01(moonPos.dec);
    const otherDec = r01(otherPos.dec);
    const sameName = (moonDec >= 0 && otherDec >= 0) || (moonDec < 0 && otherDec < 0);
    const decDiff = sameName ? Math.abs(Math.abs(moonDec) - Math.abs(otherDec)) : (Math.abs(moonDec) + Math.abs(otherDec));

    const kGhaRaw = tableK(ghaDiff);
    const logDec1Raw = tableLogDec(moonDec);
    const logDec2Raw = tableLogDec(otherDec);
    const kDecDiffRaw = tableK(decDiff);

    const kGha = roundStark ? roundTo(kGhaRaw, 5) : kGhaRaw;
    const logDec1 = roundStark ? roundTo(logDec1Raw, 5) : logDec1Raw;
    const logDec2 = roundStark ? roundTo(logDec2Raw, 5) : logDec2Raw;
    const kRightSum = roundStark ? roundTo(kGha + logDec1 + logDec2, 5) : (kGha + logDec1 + logDec2);
    const kLeft = roundStark ? roundTo(kDecDiffRaw, 5) : kDecDiffRaw;

    const gauss = starkGaussianAdd(kLeft, kRightSum, roundStark);
    const exactDistDeg = exactAngularDistance(moonPos.gha, moonPos.dec, otherPos.gha, otherPos.dec);

    return {
      isStar,
      sha,
      ghaAries,
      starSumRaw,
      starWrapped,
      moonGha,
      otherGha,
      ghaDiff,
      ghaWrapped360,
      moonDec,
      otherDec,
      sameName,
      decDiff,
      kGha,
      logDec1,
      logDec2,
      kRightSum,
      kLeft,
      gauss,
      distDeg: roundStark ? gauss.angleRoundedDeg : gauss.angleDeg,
      distExactDeg: exactDistDeg,
      diffVsExactMin: (gauss.angleDeg - exactDistDeg) * 60
    };
  }

  /** Convert JD (UT) back to civil calendar date/time components. */
  function jdToUTCComponents(jdUT) {
    const ms = (jdUT - 2440587.5) * 86400000;
    const dt = new Date(Math.round(ms));
    const y = dt.getUTCFullYear();
    const mo = dt.getUTCMonth() + 1;
    const da = dt.getUTCDate();
    const h = dt.getUTCHours();
    const m = dt.getUTCMinutes();
    const s = dt.getUTCSeconds();
    return {
      year: y, month: mo, day: da, h, m, s,
      dateStr: `${y}-${M.pad2(mo)}-${M.pad2(da)}`,
      readableDate: M.formatReadableDate(y, mo, da)
    };
  }

  // ── Exact Continuous Ephemeris Root-Finder for True GMT ────────────────────

  /**
   * Solve D_ephemeris(t) = targetDistDeg for t within [jdHr1 - 1.5h, jdHr1 + 2.5h]
   * using damped secant / Newton iteration. Gives the exact continuous-ephemeris GMT
   * (including 2nd-difference lunar orbital curvature!).
   */
  function solveExactGMT(otherBodyId, targetDistDeg, jdHr1, dT) {
    const distAt = (jd) => {
      const mPos = getBodyAtJD('moon', jd, dT);
      const oPos = getBodyAtJD(otherBodyId, jd, dT);
      return exactAngularDistance(mPos.gha, mPos.dec, oPos.gha, oPos.dec);
    };

    const d1 = distAt(jdHr1);
    const d2 = distAt(jdHr1 + 1 / 24);
    const hourlyRate = d2 - d1; // deg / hr
    if (Math.abs(hourlyRate) < 1e-4) {
      return { converged: false, fracHours: 0, secondsPastHr1: 0, d1, d2, hourlyRateMinPerHr: 0, secondDiffSec: 0 };
    }

    // Initial linear guess
    let frac = (targetDistDeg - d1) / hourlyRate;
    const linearSec = frac * 3600;
    frac = Math.max(-1.5, Math.min(2.5, frac));

    const epsHr = 1 / 3600; // 1 second step for numerical derivative
    let converged = false;
    for (let i = 0; i < 8; i++) {
      const jd = jdHr1 + frac / 24;
      const f = distAt(jd) - targetDistDeg;
      if (Math.abs(f) < 1e-8) { converged = true; break; }
      const df = (distAt(jd + epsHr / 24) - distAt(jd - epsHr / 24)) / (2 * epsHr);
      if (Math.abs(df) < 1e-6) break;
      const step = f / df;
      frac -= Math.max(-0.5, Math.min(0.5, step));
      if (Math.abs(step) * 3600 < 0.005) { converged = true; break; }
    }

    const secondsPastHr1 = frac * 3600;
    // Also evaluate midpoint second difference: dMid - (d1+d2)/2
    const dMid = distAt(jdHr1 + 0.5 / 24);
    const midCurvatureMin = (dMid - 0.5 * (d1 + d2)) * 60;

    return {
      converged,
      fracHours: frac,
      secondsPastHr1,
      linearSec,
      secondDiffSec: secondsPastHr1 - linearSec,
      d1,
      d2,
      dMid,
      midCurvatureMin,
      hourlyRateMinPerHr: hourlyRate * 60,
      secPerArcmin: 3600 / Math.abs(hourlyRate * 60)
    };
  }

  // ── Page 3: Robert Eno's Form For Adjusting Observed Altitudes to Common Time ──

  /**
   * Compute Page 3 Altitude Adjustment using Stark Table 8 and Table 7:
   *   t1 (1st Alt time), tObs (Lunar Distance time), t2 (Last Alt time)
   *   h1 (1st Observed Alt), h2 (Last Observed Alt)
   *   Box 1 = T8(|tObs - t1|)
   *   Box 2 = T8(|t2 - t1|)
   *   Box 3 = Box 1 - Box 2 = log10(|t2 - t1| / |tObs - t1|)
   *   Box 4 = T7(|h2 - h1| in arcmin)
   *   Box 5 = Box 3 + Box 4 = T7(deltaH_interp)
   *   Increment = invTable7(Box 5), signed with (h2 - h1) and sign of (tObs - t1)/(t2 - t1).
   */
  function computeAltitudeAdjustment(opts) {
    const { t1Sec, tObsSec, t2Sec, h1Deg, h2Deg } = opts;
    const dtObs = Math.abs(tObsSec - t1Sec);
    const dtSpan = Math.abs(t2Sec - t1Sec);
    const dhDeg = h2Deg - h1Deg;
    const dhMin = Math.abs(dhDeg) * 60;

    const valid = dtSpan > 0.5 && dtObs > 0.05 && dhMin > 0.001;
    const box1 = dtObs > 0.05 ? roundTo(table8(dtObs), 4) : 0;
    const box2 = dtSpan > 0.5 ? roundTo(table8(dtSpan), 4) : 0;
    const box3 = roundTo(box1 - box2, 4);
    const box4 = dhMin > 0.001 ? roundTo(table7(dhMin), 4) : 0;
    const box5 = roundTo(box3 + box4, 4);

    // Direction: +1 if altitude increases in direction of tObs from t1, -1 if decreases
    const timeRatioSigned = dtSpan > 0 ? (tObsSec - t1Sec) / (t2Sec - t1Sec) : 0;
    const incDir = (dhDeg * timeRatioSigned) >= 0 ? 1 : -1;
    const incStarkMin = valid ? incDir * roundTo(invTable7(box5), 1) : 0;
    const incExactMin = dtSpan > 0 ? dhDeg * 60 * timeRatioSigned : 0;

    return {
      valid,
      dtObsSec: dtObs,
      dtSpanSec: dtSpan,
      dhMin,
      dhSign: dhDeg >= 0 ? 1 : -1,
      box1,
      box2,
      box3,
      box4,
      box5,
      incDir,
      incStarkMin,
      incExactMin,
      hAdjStarkDeg: h1Deg + incStarkMin / 60,
      hAdjExactDeg: h1Deg + incExactMin / 60
    };
  }

  // ── Complete End-to-End Sight Reduction Pipeline ───────────────────────────

  /**
   * Evaluate the entire Stark Lunar Distance workflow (Sections 1–4) with optional
   * per-section manual overrides for Manual / Hybrid Practice mode!
   */
  function evaluateLunarSight(params) {
    const {
      utcYear, utcMonth, utcDay,
      watchGmtH, watchGmtM, watchGmtS, // Watch/approx GMT (determines bracketing hours Hr1, Hr2)
      precedingHourOverride = null,    // Optional explicit preceding GMT hour (0..23)
      drLatDeg, drLonDeg,              // Signed (+N/-S, +W/-E — note Form 104 convention: E positive? Let's use explicit signed +N/-S, +E/-W!)
      otherBodyId = 'sun',             // 'sun' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'star:<Name>'
      altSource = 'measured',          // 'measured' (Option 1: Hs + Table 1) | 'computed' (Option 2: Hc + WWP/WWRef)
      heVal = 10, heUnit = 'ft',
      moonAltLimb = 'LL',              // 'LL' | 'UL' (for measured Hs of Moon)
      otherAltLimb = 'LL',             // 'LL' | 'UL' | 'center' (for measured Hs of Sun/Star/Planet)
      hsMoonDeg = 35,
      hsOtherDeg = 25,
      dsDeg = 60,                      // Sextant Lunar Distance Ds
      icMin = 0,                       // Index Correction (+off / -on) in arcmin
      instErrMin = 0,                  // Instrument error (+off / -on) in arcmin
      moonDistLimb = 'near',           // 'near' (add Moon SD, + Sun SD if Sun) | 'far' (subtract Moon SD)
      tempC = 10,
      pressureMb = 1010,
      roundStark = true,               // True: round intermediate table outputs like Bruce Stark's printed tables
      sections = {},                   // Per-section 'formula' | 'manual'
      manual = {}
    } = params;

    const secMode = (k) => (sections && sections[k] === 'manual' ? 'manual' : 'formula');

    // Time setup
    const dT = Eph.deltaT(utcYear, utcMonth);
    const hr1 = precedingHourOverride !== null ? precedingHourOverride : watchGmtH;
    const jdHr1 = Eph.julianDate(utcYear, utcMonth, utcDay, hr1, 0, 0);
    const jdHr2 = jdHr1 + 1 / 24;
    const jdWatch = Eph.julianDate(utcYear, utcMonth, utcDay, watchGmtH, watchGmtM, watchGmtS);
    const hr1Info = jdToUTCComponents(jdHr1);
    const hr2Info = jdToUTCComponents(jdHr2);

    // Ephemeris at watch GMT (for HP, Sun SD, Option 2 Hc) and at Preceding / Following Whole Hours
    const moonWatch = getBodyAtJD('moon', jdWatch, dT);
    const otherWatch = getBodyAtJD(otherBodyId, jdWatch, dT);
    const moonHr1 = getBodyAtJD('moon', jdHr1, dT);
    const otherHr1 = getBodyAtJD(otherBodyId, jdHr1, dT);
    const moonHr2 = getBodyAtJD('moon', jdHr2, dT);
    const otherHr2 = getBodyAtJD(otherBodyId, jdHr2, dT);

    // Almanac HP for Moon (rounded to 0.1' in formula display, or manual override)
    const hpMoonFormula = roundTo(moonWatch.hp, 1);
    const hpMoonUsed = secMode('almanac') === 'manual' && Number.isFinite(manual.hpMoon) ? manual.hpMoon : hpMoonFormula;
    const isVenusOrMars = otherBodyId === 'venus' || otherBodyId === 'mars';
    const pOtherFormula = isVenusOrMars ? roundTo(otherWatch.hp, 2) : (otherWatch.kind === 'sun' ? 0.15 : 0);
    const pOtherUsed = (secMode('almanac') === 'manual' && isVenusOrMars && Number.isFinite(manual.pOther))
      ? manual.pOther
      : pOtherFormula;

    // Computed Hc at DR position & Watch GMT (always computed for reference, and used in Option 2!)
    // Note: drLonDeg is signed (+E / -W) matching SightReduction.solvePZX(lat, dec, lha) where LHA = GHA + lonEast
    const lhaMoonWatch = wrap360(moonWatch.gha + drLonDeg);
    const lhaOtherWatch = wrap360(otherWatch.gha + drLonDeg);
    const pzxMoon = SR.solvePZX(drLatDeg, moonWatch.dec, lhaMoonWatch);
    const pzxOther = SR.solvePZX(drLatDeg, otherWatch.dec, lhaOtherWatch);
    const znMoon = pzxMoon.znDeg;
    const znOther = pzxOther.znDeg;

    // ── SECTION 1: Apparent Altitudes Sa, Ma -> Ma ~ Sa -> Tables 2 & 3 -> H ~ H ──
    const t1Moon = computeTable1({
      kind: 'moon', limb: moonAltLimb, hsDeg: hsMoonDeg, icMin, heVal, heUnit,
      hpMin: hpMoonUsed, tempC, pressureMb
    });
    const t1Other = computeTable1({
      kind: otherWatch.kind, limb: otherWatch.kind === 'sun' ? otherAltLimb : 'center',
      hsDeg: hsOtherDeg, icMin, heVal, heUnit,
      sdSunMin: otherWatch.sd, tempC, pressureMb
    });
    const wwMoon = computeWrongWay({ kind: 'moon', hcDeg: pzxMoon.hcDeg, hpMin: hpMoonUsed, tempC, pressureMb });
    const wwOther = computeWrongWay({
      kind: otherWatch.kind, hcDeg: pzxOther.hcDeg,
      hpMin: otherWatch.kind === 'sun' ? otherWatch.hp : (isVenusOrMars ? pOtherUsed : 0),
      tempC, pressureMb
    });

    let saCorrFormulaMin, maCorrFormulaMin, maWwpFormulaMin = 0, maWwrefFormulaMin = 0;
    let saDegFormula, maDegFormula;
    if (altSource === 'computed') {
      saCorrFormulaMin = wwOther.wwrefMin;
      maWwpFormulaMin = wwMoon.wwpMin;
      maWwrefFormulaMin = wwMoon.wwrefMin;
      maCorrFormulaMin = wwMoon.wwpMin + wwMoon.wwrefMin;
      saDegFormula = pzxOther.hcDeg + saCorrFormulaMin / 60;
      maDegFormula = pzxMoon.hcDeg + maCorrFormulaMin / 60;
    } else {
      saCorrFormulaMin = t1Other.totalCorrMin;
      maCorrFormulaMin = t1Moon.totalCorrMin;
      saDegFormula = hsOtherDeg + saCorrFormulaMin / 60;
      maDegFormula = hsMoonDeg + maCorrFormulaMin / 60;
    }

    // Apply Manual override for Section 1 (Table 1 / WW)
    const saCorrUsedMin = (secMode('tbl1') === 'manual' && Number.isFinite(manual.saCorrMin))
      ? manual.saCorrMin
      : (roundStark ? roundTo(saCorrFormulaMin, 1) : saCorrFormulaMin);
    const maWwpUsedMin = (secMode('tbl1') === 'manual' && altSource === 'computed' && Number.isFinite(manual.maWwpMin))
      ? manual.maWwpMin
      : (roundStark ? roundTo(maWwpFormulaMin, 1) : maWwpFormulaMin);
    const maWwrefUsedMin = (secMode('tbl1') === 'manual' && altSource === 'computed' && Number.isFinite(manual.maWwrefMin))
      ? manual.maWwrefMin
      : (roundStark ? roundTo(maWwrefFormulaMin, 1) : maWwrefFormulaMin);
    const maCorrUsedMin = altSource === 'computed'
      ? (maWwpUsedMin + maWwrefUsedMin)
      : ((secMode('tbl1') === 'manual' && Number.isFinite(manual.maCorrMin))
        ? manual.maCorrMin
        : (roundStark ? roundTo(maCorrFormulaMin, 1) : maCorrFormulaMin));

    const saBaseDeg = altSource === 'computed' ? pzxOther.hcDeg : hsOtherDeg;
    const maBaseDeg = altSource === 'computed' ? pzxMoon.hcDeg : hsMoonDeg;
    const saDeg = saBaseDeg + saCorrUsedMin / 60;
    const maDeg = maBaseDeg + maCorrUsedMin / 60;

    // Which column? Left ('sa-greater') if Sa >= Ma (subtract C); Right ('ma-greater') if Ma > Sa (add C)
    const altCol = maDeg > saDeg ? 'ma-greater' : 'sa-greater';
    const maSimSaDeg = Math.abs(maDeg - saDeg);

    // Tables 2 & 3
    const t2 = computeTable2(maDeg, hpMoonUsed, tempC, pressureMb);
    const t3 = computeTable3(saDeg, otherWatch.kind, otherWatch.kind === 'sun' ? otherWatch.hp : pOtherUsed, tempC, pressureMb);

    const t2MainC = (secMode('tbl23') === 'manual' && Number.isFinite(manual.t2MainC))
      ? manual.t2MainC : (roundStark ? roundTo(t2.mainCorrMin, 2) : t2.mainCorrMin);
    const t2RemC = (secMode('tbl23') === 'manual' && Number.isFinite(manual.t2RemC))
      ? manual.t2RemC : (roundStark ? roundTo(t2.remCorrMin, 2) : t2.remCorrMin);
    const t3C = (secMode('tbl23') === 'manual' && Number.isFinite(manual.t3C))
      ? manual.t3C : (roundStark ? roundTo(t3.corrMin, 2) : t3.corrMin);

    const t2MainQ = (secMode('tbl23') === 'manual' && Number.isFinite(manual.t2MainQ))
      ? manual.t2MainQ / 100000 : (roundStark ? roundTo(t2.mainQ, 6) : t2.mainQ);
    const t2RemQ = (secMode('tbl23') === 'manual' && Number.isFinite(manual.t2RemQ))
      ? manual.t2RemQ / 100000 : (roundStark ? roundTo(t2.remQ, 6) : t2.remQ);
    const t3Q = (secMode('tbl23') === 'manual' && Number.isFinite(manual.t3Q))
      ? manual.t3Q / 100000 : (roundStark ? roundTo(t3.q3, 6) : t3.q3);

    const sumCMin = t2MainC + t2RemC + t3C;
    const sumCRoundedMin = roundStark ? roundTo(sumCMin, 1) : sumCMin;
    const sumQ = t2MainQ + t2RemQ + t3Q;

    // H ~ H:
    //   Right column (Ma > Sa): H~H = (Ma - Sa) + C_rounded
    //   Left column (Sa >= Ma): H~H = |(Sa - Ma) - C_rounded| (note rare overtake when Sa - Ma < C!)
    const signedHHMin = altCol === 'ma-greater'
      ? (maSimSaDeg * 60 + sumCRoundedMin)
      : (maSimSaDeg * 60 - sumCRoundedMin);
    const moonOvertookOther = altCol === 'sa-greater' && signedHHMin < 0;
    const hhDeg = Math.abs(signedHHMin) / 60;

    // ── SECTION 2: Tables 4, 5, 6 -> Da -> Table K -> half + Q -> Gaussians -> D ──
    const t4 = computeMoonAugSD(maDeg, hpMoonUsed, tempC, pressureMb);
    const t5SunSD = otherWatch.kind === 'sun' ? otherWatch.sd : 0;

    // Preliminary Da estimate for Table 6 angle-from-vertical calculation
    const sdSign = moonDistLimb === 'far' ? -1 : 1;
    const roughLimbMin = otherWatch.kind === 'sun'
      ? (moonDistLimb === 'far' ? (t5SunSD - t4.sdAug) : (t4.sdAug + t5SunSD))
      : (sdSign * t4.sdAug);
    const daEstDeg = dsDeg + (icMin + instErrMin + roughLimbMin) / 60;

    // Table 6: Low-altitude oblique semidiameter contraction (Moon and, if Sun, Sun too!)
    const t6Moon = computeObliqueContraction(maDeg, saDeg, daEstDeg, t4.sdAug, tempC, pressureMb);
    const t6Sun = otherWatch.kind === 'sun'
      ? computeObliqueContraction(saDeg, maDeg, daEstDeg, t5SunSD, tempC, pressureMb)
      : { contractionMin: 0, deltaVertMin: 0, angleFromVertDeg: 90, cosTheta: 0, active: false };
    const t6TotalFormula = t6Moon.contractionMin + t6Sun.contractionMin;

    const t4Used = (secMode('tbl456') === 'manual' && Number.isFinite(manual.t4))
      ? manual.t4 : (roundStark ? roundTo(t4.sdAug, 2) : t4.sdAug);
    const t5Used = (secMode('tbl456') === 'manual' && otherWatch.kind === 'sun' && Number.isFinite(manual.t5))
      ? manual.t5 : (roundStark ? roundTo(t5SunSD, 2) : t5SunSD);
    const t45Sum = t4Used + t5Used;
    const t6Used = (secMode('tbl456') === 'manual' && Number.isFinite(manual.t6))
      ? manual.t6 : (roundStark ? roundTo(t6TotalFormula, 2) : t6TotalFormula);
    const netSdBeforeRound = Math.max(0, t45Sum - t6Used);
    const netSdRounded = roundStark ? roundTo(netSdBeforeRound, 1) : netSdBeforeRound;

    // Split off (+) and on (-) columns matching Stark's Page 1 bottom!
    const icOff = icMin > 0 ? icMin : 0;
    const icOn = icMin < 0 ? Math.abs(icMin) : 0;
    const instOff = instErrMin > 0 ? instErrMin : 0;
    const instOn = instErrMin < 0 ? Math.abs(instErrMin) : 0;
    // Near limb goes in off (+) column; Far limb goes in on (-) column!
    // (Note: For Sun-Moon, the Moon's illuminated limb always faces the Sun, so Near-Near is standard and puts Moon+Sun SD in off +.)
    const limbOff = moonDistLimb === 'near' ? netSdRounded : 0;
    const limbOn = moonDistLimb === 'far' ? netSdRounded : 0;

    const offColSumMin = icOff + instOff + limbOff;
    const onColSumMin = icOn + instOn + limbOn;
    const dsPlusOffDeg = dsDeg + offColSumMin / 60;
    const daDeg = dsPlusOffDeg - onColSumMin / 60;

    // Da - (Ma~Sa) and Da + (Ma~Sa)
    const daMinusAltDeg = Math.abs(daDeg - maSimSaDeg);
    const daPlusAltDeg = daDeg + maSimSaDeg;
    const geomValid = daDeg > maSimSaDeg + 0.001 && daPlusAltDeg < 179.95;

    // Table K lookups (Section 2)
    const kDiffFormula = tableK(daMinusAltDeg);
    const kSumFormula = tableK(daPlusAltDeg);
    const kHHFormula = tableK(hhDeg);

    const kDiffUsed = (secMode('kgauss') === 'manual' && Number.isFinite(manual.kDiff))
      ? manual.kDiff : (roundStark ? roundTo(kDiffFormula, 5) : kDiffFormula);
    const kSumUsed = (secMode('kgauss') === 'manual' && Number.isFinite(manual.kSum))
      ? manual.kSum : (roundStark ? roundTo(kSumFormula, 5) : kSumFormula);
    const kTwoSum = kDiffUsed + kSumUsed;
    const kHalf = kTwoSum / 2; // exact to 6th decimal (,0 or ,5!)
    const kHalfPlusQRaw = kHalf + sumQ;
    const kHalfPlusQ = roundStark ? roundTo(kHalfPlusQRaw, 5) : kHalfPlusQRaw;

    const kHHUsed = (secMode('kgauss') === 'manual' && Number.isFinite(manual.kHH))
      ? manual.kHH : (roundStark ? roundTo(kHHFormula, 5) : kHHFormula);

    // Gaussian Addition -> Cleared Lunar Distance D!
    const clearGauss = starkGaussianAdd(kHHUsed, kHalfPlusQ, roundStark);
    const dClearedDeg = roundStark ? clearGauss.angleRoundedDeg : clearGauss.angleDeg;

    // Exact double-precision clearing reference (using exact unrounded Ma, Sa, M_true, S_true, Da_exact)
    const daExactDeg = dsDeg + (icMin + instErrMin + (moonDistLimb === 'near' ? (t4.sdAug + t5SunSD - t6TotalFormula) : -(t4.sdAug + t5SunSD - t6TotalFormula))) / 60;
    const exactT2 = computeTable2(maDegFormula, moonWatch.hp, tempC, pressureMb);
    const exactT3 = computeTable3(saDegFormula, otherWatch.kind, otherWatch.kind === 'sun' ? otherWatch.hp : (isVenusOrMars ? otherWatch.hp : 0), tempC, pressureMb);
    const exactClear = clearLunarExact(daExactDeg, maDegFormula, saDegFormula, exactT2.mTrueDeg, exactT3.sTrueDeg);

    // ── SECTION 3: Page 2 Whole-Hour Almanac Lunar Distances D#1 and D#2 ──
    const hr1Block = computeHourDistanceBlock(moonHr1, otherHr1, roundStark);
    const hr2Block = computeHourDistanceBlock(moonHr2, otherHr2, roundStark);

    // Allow manual override of D#1 / D#2 in manual mode if user wants to practice Page 2 Table 7&8 independently
    const d1Deg = hr1Block.distDeg;
    const d2Deg = hr2Block.distDeg;

    // ── SECTION 4: Tables 7 & 8 -> Computed GMT, Watch Error & Longitude ──
    const d1ToDMin = Math.abs(dClearedDeg - d1Deg) * 60;
    const d1ToD2Min = Math.abs(d2Deg - d1Deg) * 60;
    const dIncreasing = d2Deg >= d1Deg;
    const inBracket = dIncreasing
      ? (dClearedDeg >= d1Deg - 1e-6 && dClearedDeg <= d2Deg + 1e-6)
      : (dClearedDeg <= d1Deg + 1e-6 && dClearedDeg >= d2Deg - 1e-6);

    const t7NumFormula = table7(d1ToDMin);
    const t7DenFormula = table7(d1ToD2Min);
    const t7NumUsed = (secMode('tbl78') === 'manual' && Number.isFinite(manual.t7Num))
      ? manual.t7Num : (roundStark ? roundTo(t7NumFormula, 4) : t7NumFormula);
    const t7DenUsed = (secMode('tbl78') === 'manual' && Number.isFinite(manual.t7Den))
      ? manual.t7Den : (roundStark ? roundTo(t7DenFormula, 4) : t7DenFormula);

    const t8Val = roundStark ? roundTo(t7NumUsed - t7DenUsed, 4) : (t7NumUsed - t7DenUsed);
    const elapsedSecStarkRaw = d1ToD2Min > 0.01 ? invTable8(t8Val) : 0;
    // Sign if outside bracket on the low side:
    const signedFracLinear = d1ToD2Min > 0.001
      ? ((dClearedDeg - d1Deg) / (d2Deg - d1Deg))
      : 0;
    const elapsedSecStark = inBracket
      ? Math.round(elapsedSecStarkRaw)
      : Math.round(signedFracLinear * 3600);
    const elapsedSecExactLinear = signedFracLinear * 3600;

    const computedJdStark = jdHr1 + elapsedSecStark / 86400;
    const computedGmtStark = jdToUTCComponents(computedJdStark);
    const minPastHr1 = Math.floor(Math.max(0, Math.min(3599, elapsedSecStark)) / 60);
    const secPastHr1 = Math.max(0, Math.min(3599, elapsedSecStark)) % 60;

    // Exact continuous ephemeris root-finder on exact cleared D
    const exactGmtSolve = solveExactGMT(otherBodyId, exactClear.dTrueDeg, jdHr1, dT);
    const computedJdExact = jdHr1 + exactGmtSolve.secondsPastHr1 / 86400;
    const computedGmtExact = jdToUTCComponents(computedJdExact);

    // Watch Error & Implied Longitude Error
    // Watch Error = Computed GMT - Watch GMT (positive => watch is SLOW, negative => watch is FAST!)
    const watchErrorSecStark = (computedJdStark - jdWatch) * 86400;
    const watchErrorSecExact = (computedJdExact - jdWatch) * 86400;
    // Longitude shift: 4 seconds of GMT = 1' of longitude (15'/min).
    // If true GMT is LATER than assumed/watch GMT (watch slow, +dt), Greenwich meridian has rotated further West,
    // so an unchanged local time corresponds to a position further WEST (or East depending on sign;
    // specifically Lon_W = GMT - LMT, so dLon_West = +dGMT * 15'/min = +watchErrorSec / 4 arcmin West!).
    const lonErrArcminWest = watchErrorSecStark / 4.0;
    const adjustedLonEastDeg = drLonDeg - lonErrArcminWest / 60; // since drLonDeg is +E / -W

    // Sensitivity metrics (arcmin per hour, seconds of GMT per 0.1' of lunar distance error)
    const rateMinPerHr = d1ToD2Min;
    const secPerTenthArcmin = rateMinPerHr > 0.1 ? (3600 / (rateMinPerHr * 10)) : 999;

    // Warnings
    const warnings = [];
    if (maDeg < 5) warnings.push(`Moon apparent altitude is very low (${maDeg.toFixed(1)}°) — refraction anomalies make clearing uncertain.`);
    if (saDeg < 5) warnings.push(`${otherWatch.label} apparent altitude is very low (${saDeg.toFixed(1)}°) — check atmospheric T/P and Table 6 contraction.`);
    if (!geomValid) warnings.push(`Geometry impossible: apparent distance Da (${daDeg.toFixed(2)}°) must exceed |Ma − Sa| (${maSimSaDeg.toFixed(2)}°).`);
    if (rateMinPerHr < 10) warnings.push(`Very slow lunar distance rate (${rateMinPerHr.toFixed(1)}′/hr) — poor body geometry for timing GMT.`);
    if (!inBracket) warnings.push(`Cleared distance D (${M.fmtDM(dClearedDeg, 1)}) lies outside [${M.fmtDM(d1Deg, 1)}, ${M.fmtDM(d2Deg, 1)}] for ${M.pad2(hr1Info.h)}h–${M.pad2(hr2Info.h)}h GMT — check Watch GMT hour or sextant Ds.`);

    return {
      params,
      dT,
      hr1Info,
      hr2Info,
      jdHr1,
      jdHr2,
      jdWatch,
      moonWatch,
      otherWatch,
      moonHr1,
      otherHr1,
      moonHr2,
      otherHr2,
      hpMoonFormula,
      hpMoonUsed,
      isVenusOrMars,
      pOtherFormula,
      pOtherUsed,
      pzxMoon,
      pzxOther,
      znMoon,
      znOther,
      lhaMoonWatch,
      lhaOtherWatch,
      // Section 1
      t1Moon,
      t1Other,
      wwMoon,
      wwOther,
      saBaseDeg,
      maBaseDeg,
      saCorrFormulaMin,
      maCorrFormulaMin,
      maWwpFormulaMin,
      maWwrefFormulaMin,
      saCorrUsedMin,
      maCorrUsedMin,
      maWwpUsedMin,
      maWwrefUsedMin,
      saDeg,
      maDeg,
      saDegFormula,
      maDegFormula,
      altCol,
      maSimSaDeg,
      t2,
      t3,
      t2MainC,
      t2RemC,
      t3C,
      t2MainQ,
      t2RemQ,
      t3Q,
      sumCMin,
      sumCRoundedMin,
      sumQ,
      signedHHMin,
      moonOvertookOther,
      hhDeg,
      // Section 2
      t4,
      t5SunSD,
      t6Moon,
      t6Sun,
      t6TotalFormula,
      t4Used,
      t5Used,
      t45Sum,
      t6Used,
      netSdBeforeRound,
      netSdRounded,
      icOff,
      icOn,
      instOff,
      instOn,
      limbOff,
      limbOn,
      offColSumMin,
      onColSumMin,
      dsPlusOffDeg,
      daDeg,
      daExactDeg,
      daMinusAltDeg,
      daPlusAltDeg,
      geomValid,
      kDiffFormula,
      kSumFormula,
      kHHFormula,
      kDiffUsed,
      kSumUsed,
      kTwoSum,
      kHalf,
      kHalfPlusQRaw,
      kHalfPlusQ,
      kHHUsed,
      clearGauss,
      dClearedDeg,
      exactT2,
      exactT3,
      exactClear,
      // Section 3
      hr1Block,
      hr2Block,
      d1Deg,
      d2Deg,
      // Section 4
      d1ToDMin,
      d1ToD2Min,
      dIncreasing,
      inBracket,
      t7NumFormula,
      t7DenFormula,
      t7NumUsed,
      t7DenUsed,
      t8Val,
      elapsedSecStark,
      elapsedSecExactLinear,
      minPastHr1,
      secPastHr1,
      computedJdStark,
      computedGmtStark,
      exactGmtSolve,
      computedJdExact,
      computedGmtExact,
      watchErrorSecStark,
      watchErrorSecExact,
      lonErrArcminWest,
      adjustedLonEastDeg,
      rateMinPerHr,
      secPerTenthArcmin,
      warnings
    };
  }

  CelNav.LunarEngine = {
    Q_SHIFT,
    MOON_K,
    havD,
    ahavD,
    tableK,
    invTableK,
    tableGaussian,
    tableLogDec,
    table7,
    invTable7,
    table8,
    invTable8,
    fmtK,
    fmtK6,
    fmtQStark,
    computeMoonAugSD,
    computeObliqueContraction,
    computeTable1,
    computeWrongWay,
    computeTable2,
    computeTable3,
    clearLunarExact,
    starkGaussianAdd,
    getBodyAtJD,
    exactAngularDistance,
    computeHourDistanceBlock,
    jdToUTCComponents,
    solveExactGMT,
    computeAltitudeAdjustment,
    evaluateLunarSight
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
