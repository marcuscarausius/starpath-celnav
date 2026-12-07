/**
 * ephemeris.js — Pure-JavaScript astronomical ephemeris engine for celestial navigation.
 *
 * Implements the mathematical models behind the Nautical Almanac Daily Pages:
 *  - Julian Date (Meeus Ch. 7) and Delta-T = TT - UT1 (Espenak & Meeus)
 *  - Nutation in longitude/obliquity & true obliquity (Meeus Ch. 22)
 *  - Greenwich Mean & Apparent Sidereal Time = GHA Aries (IAU 1982, Meeus Ch. 12)
 *  - Apparent Solar coordinates, distance, SD, HP (Meeus Ch. 25, ~0.05' precision)
 *  - Apparent Lunar coordinates, distance, HP, SD (Meeus Ch. 47 / ELP-2000/82 top terms, ~0.1'-0.2' precision)
 *  - Navigational Planets: Venus, Mars, Jupiter, Saturn (JPL Standish 1800-2050 + Meeus Jup/Sat perturbations + light-time + nutation + aberration)
 *  - Fixed Stars: IAU 1976 rigorous precession (Meeus Ch. 21) + proper motion + nutation + annual aberration (Meeus Ch. 23)
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const { sinD, cosD, tanD, asinD, atan2D, wrap360, wrap180 } = M;

  const EARTH_EQ_RADIUS_KM = 6378.137;
  const AU_KM = 149597870.7;
  const SPEED_OF_LIGHT_AU_PER_DAY = 173.1446326846693;
  const MOON_EARTH_MASS_RATIO = 81.30056; // Earth/Moon mass ratio => Moon/(Earth+Moon) = 1/82.30056
  const SUN_SD_1AU_ARCMIN = 15.99386;     // 959.63" / 60 (IAU standard solar semi-diameter at 1 AU)
  const SUN_HP_1AU_ARCMIN = 8.794143 / 60; // 0.14657'
  const MOON_K_RATIO = 0.2725076;          // Mean lunar radius / Earth equatorial radius (Nautical Almanac standard)

  /** Gregorian calendar UTC date/time -> Julian Date (Meeus Ch. 7). */
  function julianDate(year, month, day, hour = 0, min = 0, sec = 0) {
    let Y = year;
    let Mo = month;
    if (Mo <= 2) {
      Y -= 1;
      Mo += 12;
    }
    const A = Math.floor(Y / 100);
    const B = 2 - A + Math.floor(A / 4);
    const dayFrac = day + (hour + (min + sec / 60) / 60) / 24;
    return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (Mo + 1)) + dayFrac + B - 1524.5;
  }

  /** Approximate Delta-T (TT - UT1) in seconds (Espenak & Meeus polynomial for 1900-2150). */
  function deltaT(year, month = 7) {
    const y = year + (month - 0.5) / 12;
    if (y >= 2005 && y < 2050) {
      // Observed plateau ~69.2s in 2018-2026 transitioning smoothly
      if (y >= 2017 && y <= 2027) {
        return 69.2;
      }
      const t = y - 2000;
      return 62.92 + 0.32217 * t + 0.005589 * t * t;
    }
    if (y >= 1986 && y < 2005) {
      const t = y - 2000;
      return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5;
    }
    if (y >= 1961 && y < 1986) {
      const t = y - 1975;
      return 45.45 + 1.067 * t - t * t / 260 - t ** 3 / 718;
    }
    if (y >= 1941 && y < 1961) {
      const t = y - 1950;
      return 29.07 + 0.407 * t - t * t / 233 + t ** 3 / 2547;
    }
    if (y >= 2050 && y <= 2150) {
      const u = (y - 1820) / 100;
      return -20 + 32 * u * u - 0.5628 * (2150 - y);
    }
    const u = (y - 1820) / 100;
    return -20 + 32 * u * u;
  }

  /**
   * Nutation in longitude (dPsi, deg), nutation in obliquity (dEps, deg),
   * mean obliquity (eps0, deg), and true obliquity (eps, deg). (Meeus Ch. 22, low-mid precision ~0.5").
   */
  function nutationAndObliquity(jde) {
    const T = (jde - 2451545.0) / 36525.0;
    const T2 = T * T;
    const T3 = T2 * T;

    // Mean longitude of ascending node of Moon's orbit, Sun, Moon
    const omega = wrap360(125.04452 - 1934.136261 * T + 0.0020708 * T2 + T3 / 450000);
    const L = wrap360(280.4665 + 36000.7698 * T);
    const Lp = wrap360(218.3165 + 481267.8813 * T);
    const M = wrap360(357.52772 + 35999.05034 * T);

    // Nutation in arcseconds (principal terms of IAU 1980, accuracy < 0.3")
    const dPsiArcsec =
      (-17.1996 - 0.01742 * T) * sinD(omega)
      - 1.3187 * sinD(2 * L)
      - 0.2274 * sinD(2 * Lp)
      + 0.2062 * sinD(2 * omega)
      + 0.1426 * sinD(M)
      - 0.0517 * sinD(2 * L + M);

    const dEpsArcsec =
      (9.2025 + 0.00089 * T) * cosD(omega)
      + 0.5736 * cosD(2 * L)
      + 0.0977 * cosD(2 * Lp)
      - 0.0895 * cosD(2 * omega);

    // Mean obliquity of the ecliptic (Laskar / IAU, Meeus eq. 22.2) in arcseconds
    const eps0Arcsec = 84381.448 - 46.8150 * T - 0.00059 * T2 + 0.001813 * T3;
    const eps0 = eps0Arcsec / 3600;
    const dPsi = dPsiArcsec / 3600;
    const dEps = dEpsArcsec / 3600;
    const eps = eps0 + dEps;

    return { T, omega, dPsi, dEps, dPsiArcsec, dEpsArcsec, eps0, eps };
  }

  /**
   * Greenwich Mean & Apparent Sidereal Time in degrees (GAST === GHA Aries ♈).
   * Meeus Ch. 12, eq. 12.4.
   */
  function siderealTime(jdUT, jde) {
    const dUT = jdUT - 2451545.0;
    const T = dUT / 36525.0;
    const gmst = wrap360(
      280.46061837
      + 360.98564736629 * dUT
      + 0.000387933 * T * T
      - (T * T * T) / 38710000.0
    );
    const nut = nutationAndObliquity(jde !== undefined ? jde : jdUT);
    const eqEquinoxes = nut.dPsi * cosD(nut.eps); // degrees
    const gast = wrap360(gmst + eqEquinoxes);
    return { gmst, gast, eqEquinoxes, eqEquinoxesArcsec: eqEquinoxes * 3600, nut };
  }

  /** Convert ecliptic (lambda, beta) [deg] to equatorial (ra, dec) [deg] using obliquity eps [deg]. */
  function eclipticToEquatorial(lambda, beta, eps) {
    const sinB = sinD(beta);
    const cosB = cosD(beta);
    const sinL = sinD(lambda);
    const cosL = cosD(lambda);
    const sinE = sinD(eps);
    const cosE = cosD(eps);
    const ra = wrap360(atan2D(sinL * cosE - (sinB / cosB) * sinE, cosL));
    const dec = asinD(sinB * cosE + cosB * sinE * sinL);
    return { ra, dec };
  }

  /**
   * Apparent Geocentric Position of the Sun (Meeus Ch. 25, ~0.05' precision).
   */
  function sunPosition(jde) {
    const T = (jde - 2451545.0) / 36525.0;
    const T2 = T * T;
    const T3 = T2 * T;

    // Geometric mean longitude of Sun referred to mean equinox of date
    const L0 = wrap360(280.46646 + 36000.76983 * T + 0.0003032 * T2);
    // Mean anomaly of Sun
    const M = wrap360(357.52911 + 35999.05029 * T - 0.0001537 * T2);
    // Eccentricity of Earth's orbit
    const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T2;

    // Sun's Equation of the Center (Meeus Ch. 25)
    const c1 = (1.914602 - 0.004817 * T - 0.000014 * T2) * sinD(M);
    const c2 = (0.019993 - 0.000101 * T) * sinD(2 * M);
    const c3 = 0.000289 * sinD(3 * M);
    const C = c1 + c2 + c3;

    const trueLong = wrap360(L0 + C);
    const trueAnom = wrap360(M + C);
    // Radius vector in AU
    const R = (1.000001018 * (1 - e * e)) / (1 + e * cosD(trueAnom));

    // Nutation & aberration (Meeus Ch. 25 refined with Ch. 22 nutation)
    const nut = nutationAndObliquity(jde);
    const aberrationDeg = -20.4898 / (3600 * R); // -20.49" / R
    const appLong = wrap360(trueLong + nut.dPsi + aberrationDeg);

    // Small planetary perturbations for sub-arcminute precision (Venus, Jupiter, Moon ~10")
    const A = wrap360(153.23 + 22518.7541 * T);
    const B = wrap360(216.57 + 45037.5082 * T);
    const Cj = wrap360(312.69 + 32964.3577 * T);
    const D_m = wrap360(297.85 + 445267.1115 * T);
    const pertDeg =
      0.00134 * cosD(A)
      + 0.00154 * cosD(B)
      + 0.00200 * cosD(Cj)
      + 0.00179 * sinD(D_m);

    const lambda = wrap360(appLong + pertDeg);
    const ra = wrap360(atan2D(cosD(nut.eps) * sinD(lambda), cosD(lambda)));
    const dec = asinD(sinD(nut.eps) * sinD(lambda));

    const sd = SUN_SD_1AU_ARCMIN / R;
    const hp = SUN_HP_1AU_ARCMIN / R;

    return {
      T, L0, M, e, c1, c2, c3, C, trueLong, trueAnom, R,
      appLong, pertDeg, lambda,
      eps: nut.eps, eps0: nut.eps0, dEps: nut.dEps, dEpsArcsec: nut.dEpsArcsec,
      dPsi: nut.dPsi, dPsiArcsec: nut.dPsiArcsec, aberrationDeg,
      ra, dec, sd, hp
    };
  }

  // ── Meeus Chapter 47 Table 47.A: Periodic terms for Moon longitude (Sl, 1e-6 deg) & distance (Sr, km*1000) ──
  // Format: [D, M, Mp, F, Sl, Sr]
  const MOON_LR_TERMS = [
    [0, 0, 1, 0, 6288774, -20905355],
    [2, 0, -1, 0, 1274027, -3699111],
    [2, 0, 0, 0, 658314, -2955968],
    [0, 0, 2, 0, 213618, -569925],
    [0, 1, 0, 0, -185116, 48888],
    [0, 0, 0, 2, -114332, -3149],
    [2, 0, -2, 0, 58793, 246158],
    [2, -1, -1, 0, 57066, -152138],
    [2, 0, 1, 0, 53322, -170733],
    [2, -1, 0, 0, 45758, -204586],
    [0, 1, -1, 0, -40923, -129620],
    [1, 0, 0, 0, -34720, 108743],
    [0, 1, 1, 0, -30383, 104755],
    [2, 0, 0, -2, 15327, 10321],
    [0, 0, 1, 2, -12528, 0],
    [0, 0, 1, -2, 10980, 79661],
    [4, 0, -1, 0, 10675, -34782],
    [0, 0, 3, 0, 10034, -23210],
    [4, 0, -2, 0, 8548, -21636],
    [2, 1, -1, 0, -7888, 24208],
    [2, 1, 0, 0, -6766, 30824],
    [1, 0, -1, 0, -5163, -8379],
    [1, 1, 0, 0, 4987, -16675],
    [2, -1, 1, 0, 4036, -12831],
    [2, 0, 2, 0, 3994, -10445],
    [4, 0, 0, 0, 3861, -11650],
    [2, 0, -3, 0, 3665, 14403],
    [0, 1, -2, 0, -2689, -7003],
    [2, 0, -1, 2, -2602, 0],
    [2, -1, -2, 0, 2390, 10056],
    [1, 0, 1, 0, -2348, 6322],
    [2, -2, 0, 0, 2236, -9884],
    [0, 1, 2, 0, -2120, 5751],
    [0, 2, 0, 0, -2069, 0],
    [2, -2, -1, 0, 2048, -4950],
    [2, 0, 1, -2, -1773, 4130],
    [2, 0, 0, 2, -1595, 0],
    [4, -1, -1, 0, 1215, -3958],
    [0, 0, 2, 2, -1110, 0],
    [3, 0, -1, 0, -892, 3258],
    [2, 1, 1, 0, -810, 2616],
    [4, -1, -2, 0, 759, -1897],
    [0, 2, -1, 0, -713, -2117],
    [2, 2, -1, 0, -700, 2354],
    [2, 1, -2, 0, 691, 0],
    [2, -1, 0, -2, 596, 0],
    [4, 0, 1, 0, 549, -1423],
    [0, 0, 4, 0, 537, -1117],
    [4, -1, 0, 0, 520, -1571],
    [1, 0, -2, 0, -487, -1739],
    [2, 1, 0, -2, -399, 0],
    [0, 0, 2, -2, -381, -4421],
    [1, 1, 1, 0, 351, 0],
    [3, 0, -2, 0, -340, 0],
    [4, 0, -3, 0, 330, 0],
    [2, -1, 2, 0, 327, 0],
    [0, 2, 1, 0, -323, 1165],
    [1, 1, -1, 0, 299, 0],
    [2, 0, 3, 0, 294, 0],
    [2, 0, -1, -2, 0, 8752]
  ];

  // ── Meeus Chapter 47 Table 47.B: Periodic terms for Moon latitude (Sb, 1e-6 deg) ──
  // Format: [D, M, Mp, F, Sb]
  const MOON_B_TERMS = [
    [0, 0, 0, 1, 5128122],
    [0, 0, 1, 1, 280602],
    [0, 0, 1, -1, 277693],
    [2, 0, 0, -1, 173237],
    [2, 0, -1, 1, 55413],
    [2, 0, -1, -1, 46271],
    [2, 0, 0, 1, 32573],
    [0, 0, 2, 1, 17198],
    [2, 0, 1, -1, 9266],
    [0, 0, 2, -1, 8822],
    [2, -1, 0, -1, 8216],
    [2, 0, -2, -1, 4324],
    [2, 0, 1, 1, 4200],
    [2, 1, 0, -1, -3359],
    [2, -1, -1, 1, 2463],
    [2, -1, 0, 1, 2211],
    [2, -1, -1, -1, 2065],
    [0, 1, -1, -1, -1870],
    [4, 0, -1, -1, 1828],
    [0, 1, 0, 1, -1794],
    [0, 0, 0, 3, -1749],
    [0, 1, -1, 1, -1565],
    [1, 0, 0, 1, -1491],
    [0, 1, 1, 1, -1475],
    [0, 1, 1, -1, -1410],
    [0, 1, 0, -1, -1344],
    [1, 0, 0, -1, -1335],
    [0, 0, 3, 1, 1107],
    [4, 0, 0, -1, 1021],
    [4, 0, -1, 1, 833],
    [0, 0, 1, -3, 777],
    [4, 0, -2, 1, 671],
    [2, 0, 0, -3, 607],
    [2, 0, 2, -1, 596],
    [2, -1, 1, -1, 491],
    [2, 0, -2, 1, -451],
    [0, 0, 3, -1, 439],
    [2, 0, 2, 1, 422],
    [2, 0, -3, -1, 421],
    [2, 1, -1, 1, -366],
    [2, 1, 0, 1, -351],
    [4, 0, 0, 1, 331],
    [2, -1, 1, 1, 315],
    [2, -2, 0, -1, 302],
    [0, 0, 1, 3, -283],
    [2, 1, 1, -1, -229],
    [1, 1, 0, -1, 223],
    [1, 1, 0, 1, 223],
    [0, 1, -2, -1, -220],
    [2, 1, -1, -1, -220],
    [1, 0, 1, 1, -185],
    [2, -1, -2, -1, 181],
    [0, 1, 2, 1, -177],
    [4, 0, -2, -1, 176],
    [4, -1, -1, -1, 166],
    [1, 0, 1, -1, -164],
    [4, 0, 1, -1, 132],
    [1, 0, -1, -1, -119],
    [4, -1, 0, -1, 115],
    [2, -2, 0, 1, 107]
  ];

  /**
   * Apparent Geocentric Position of the Moon (Meeus Ch. 47, full 60+60 term ELP-2000/82 truncation).
   * Accuracy: ~10" in longitude, ~4" in latitude, ~0.01' in HP.
   */
  function moonPosition(jde) {
    const T = (jde - 2451545.0) / 36525.0;
    const T2 = T * T;
    const T3 = T2 * T;
    const T4 = T3 * T;

    // Moon's mean longitude L'
    const Lp = wrap360(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000);
    // Mean elongation of the Moon D
    const D = wrap360(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000);
    // Sun's mean anomaly M
    const M = wrap360(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000);
    // Moon's mean anomaly M'
    const Mp = wrap360(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000);
    // Moon's argument of latitude F
    const F = wrap360(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000);

    // Additional arguments (Venus, Jupiter, Earth flattening)
    const A1 = wrap360(119.75 + 131.849 * T);
    const A2 = wrap360(53.09 + 479264.290 * T);
    const A3 = wrap360(313.45 + 481266.484 * T);

    // Eccentricity factor E for terms involving Sun's mean anomaly M
    const E = 1 - 0.002516 * T - 0.0000074 * T2;
    const E2 = E * E;

    let sumL = 0;
    let sumR = 0;
    for (let i = 0; i < MOON_LR_TERMS.length; i++) {
      const [cD, cM, cMp, cF, sl, sr] = MOON_LR_TERMS[i];
      const arg = cD * D + cM * M + cMp * Mp + cF * F;
      const mult = Math.abs(cM) === 1 ? E : Math.abs(cM) === 2 ? E2 : 1;
      if (sl !== 0) sumL += sl * mult * sinD(arg);
      if (sr !== 0) sumR += sr * mult * cosD(arg);
    }

    // Additive terms for sumL (Meeus p. 338)
    sumL += 3958 * sinD(A1) + 1962 * sinD(Lp - F) + 318 * sinD(A2);

    let sumB = 0;
    for (let i = 0; i < MOON_B_TERMS.length; i++) {
      const [cD, cM, cMp, cF, sb] = MOON_B_TERMS[i];
      const arg = cD * D + cM * M + cMp * Mp + cF * F;
      const mult = Math.abs(cM) === 1 ? E : Math.abs(cM) === 2 ? E2 : 1;
      sumB += sb * mult * sinD(arg);
    }

    // Additive terms for sumB (Meeus p. 338)
    sumB +=
      -2235 * sinD(Lp)
      + 382 * sinD(A3)
      + 175 * sinD(A1 - F)
      + 175 * sinD(A1 + F)
      + 127 * sinD(Lp - Mp)
      - 115 * sinD(Lp + Mp);

    const lambdaMean = wrap360(Lp + sumL / 1000000);
    const beta = sumB / 1000000;
    const distKm = 385000.56 + sumR / 1000;
    const distAU = distKm / AU_KM;

    const nut = nutationAndObliquity(jde);
    const lambdaApp = wrap360(lambdaMean + nut.dPsi);
    const { ra, dec } = eclipticToEquatorial(lambdaApp, beta, nut.eps);

    // Equatorial horizontal parallax in arcminutes
    const hpDeg = asinD(EARTH_EQ_RADIUS_KM / distKm);
    const hp = hpDeg * 60;
    const sd = MOON_K_RATIO * hp;

    return {
      T, Lp, D, M, Mp, F,
      lambdaMean, lambdaApp, beta,
      distKm, distAU, hp, hpDeg, sd,
      eps: nut.eps, dPsi: nut.dPsi,
      ra, dec
    };
  }

  // ── JPL Standish (1992) Table 1 Keplerian elements (1800 AD - 2050 AD), mean ecliptic & equinox of J2000 ──
  // Format: { a0, da, e0, de, i0, di, L0, dL, wbar0, dwbar, om0, dom }
  const PLANET_ELEMENTS = {
    earth: {
      a0: 1.00000261, da: 0.00000562,
      e0: 0.01671123, de: -0.00004392,
      i0: -0.00001531, di: -0.01294668,
      L0: 100.46457166, dL: 35999.37244981,
      wbar0: 102.93768193, dwbar: 0.32327364,
      om0: 0.0, dom: 0.0
    },
    venus: {
      a0: 0.72333566, da: 0.00000390,
      e0: 0.00677672, de: -0.00004107,
      i0: 3.39467605, di: -0.00078890,
      L0: 181.97909950, dL: 58517.81538729,
      wbar0: 131.60246718, dwbar: 0.00268329,
      om0: 76.67984255, dom: -0.27769418
    },
    mars: {
      a0: 1.52371034, da: 0.00001847,
      e0: 0.09339410, de: 0.00007882,
      i0: 1.84969142, di: -0.00813131,
      L0: -4.55343205, dL: 19140.30268499,
      wbar0: -23.94362959, dwbar: 0.44441088,
      om0: 49.55953891, dom: -0.29257343
    },
    jupiter: {
      a0: 5.20288700, da: -0.00011607,
      e0: 0.04838624, de: -0.00013253,
      i0: 1.30439695, di: -0.00183714,
      L0: 34.39644051, dL: 3034.74612775,
      wbar0: 14.72847983, dwbar: 0.21252668,
      om0: 100.47390909, dom: 0.20469106
    },
    saturn: {
      a0: 9.53667594, da: -0.00125060,
      e0: 0.05386179, de: -0.00050991,
      i0: 2.48599187, di: 0.00193609,
      L0: 49.95424423, dL: 1222.49362201,
      wbar0: 92.59887831, dwbar: -0.41897216,
      om0: 113.66242448, dom: -0.28867794
    }
  };

  /** Solve Kepler's equation M = E - e sin(E) (angles in degrees) via Newton-Raphson. */
  function solveKepler(Mdeg, e) {
    const Mnorm = wrap180(Mdeg);
    const eDeg = e * M.RAD;
    let E = Mnorm + eDeg * sinD(Mnorm);
    for (let iter = 0; iter < 12; iter++) {
      const dM = Mnorm - (E - eDeg * sinD(E));
      const dE = dM / (1 - e * cosD(E));
      E += dE;
      if (Math.abs(dE) < 1e-10) break;
    }
    return E;
  }

  /** Heliocentric J2000 ecliptic rectangular coordinates (x, y, z) in AU for a planet at JDE. */
  function heliocentricJ2000(key, jde) {
    const T = (jde - 2451545.0) / 36525.0;
    const p = PLANET_ELEMENTS[key];
    const a = p.a0 + p.da * T;
    const e = p.e0 + p.de * T;
    const inc = p.i0 + p.di * T;
    const L = p.L0 + p.dL * T;
    const wbar = p.wbar0 + p.dwbar * T;
    const om = p.om0 + p.dom * T;
    const w = wbar - om;
    let Mdeg = wrap180(L - wbar);

    const E = solveKepler(Mdeg, e);
    const xp = a * (cosD(E) - e);
    const yp = a * Math.sqrt(1 - e * e) * sinD(E);

    const cosW = cosD(w), sinW = sinD(w);
    const cosO = cosD(om), sinO = sinD(om);
    const cosI = cosD(inc), sinI = sinD(inc);

    let x = (cosW * cosO - sinW * sinO * cosI) * xp + (-sinW * cosO - cosW * sinO * cosI) * yp;
    let y = (cosW * sinO + sinW * cosO * cosI) * xp + (-sinW * sinO + cosW * cosO * cosI) * yp;
    let z = (sinW * sinI) * xp + (cosW * sinI) * yp;

    // Mutual perturbation corrections for Jupiter & Saturn (great inequality, Paul Schlyter / Meeus Ch. 31)
    if (key === 'jupiter' || key === 'saturn') {
      const Mj = wrap360(19.8950 + 3034.6962 * T);
      const Ms = wrap360(316.9670 + 1222.1138 * T);
      const r = Math.sqrt(x * x + y * y + z * z);
      let lon = atan2D(y, x);
      let lat = asinD(z / r);
      if (key === 'jupiter') {
        lon +=
          -0.332 * sinD(2 * Mj - 5 * Ms - 67.6)
          - 0.056 * sinD(2 * Mj - 2 * Ms + 21)
          + 0.042 * sinD(3 * Mj - 5 * Ms + 21)
          - 0.036 * sinD(Mj - 2 * Ms)
          + 0.022 * cosD(Mj - Ms)
          + 0.023 * sinD(2 * Mj - 3 * Ms + 52)
          - 0.016 * sinD(Mj - 5 * Ms - 69);
      } else {
        lon +=
          +0.812 * sinD(2 * Mj - 5 * Ms - 67.6)
          - 0.229 * cosD(2 * Mj - 4 * Ms - 2)
          + 0.119 * sinD(Mj - 2 * Ms - 3)
          + 0.046 * sinD(2 * Mj - 6 * Ms - 69)
          + 0.014 * sinD(Mj - 3 * Ms + 32);
        lat +=
          -0.020 * cosD(2 * Mj - 4 * Ms - 2)
          + 0.018 * sinD(2 * Mj - 6 * Ms - 49);
      }
      x = r * cosD(lat) * cosD(lon);
      y = r * cosD(lat) * sinD(lon);
      z = r * sinD(lat);
    }

    return { x, y, z, a, e, inc, L: wrap360(L), M: wrap360(Mdeg), E: wrap360(E), r: Math.sqrt(x * x + y * y + z * z) };
  }

  /**
   * Rigorous IAU 1976 equatorial precession from J2000.0 to epoch JDE (Meeus Ch. 21, eq. 21.3-21.4).
   */
  function precessEquatorialJ2000(raJ2000, decJ2000, jde) {
    const T = (jde - 2451545.0) / 36525.0;
    const T2 = T * T;
    const T3 = T2 * T;
    const zeta = (2306.2181 * T + 0.30188 * T2 + 0.017998 * T3) / 3600;
    const z = (2306.2181 * T + 1.09468 * T2 + 0.018203 * T3) / 3600;
    const theta = (2004.3109 * T - 0.42665 * T2 - 0.041833 * T3) / 3600;

    const A = cosD(decJ2000) * sinD(raJ2000 + zeta);
    const B = cosD(theta) * cosD(decJ2000) * cosD(raJ2000 + zeta) - sinD(theta) * sinD(decJ2000);
    const C = sinD(theta) * cosD(decJ2000) * cosD(raJ2000 + zeta) + cosD(theta) * sinD(decJ2000);

    const ra = wrap360(atan2D(A, B) + z);
    const dec = Math.abs(decJ2000) > 88
      ? (C >= 0 ? 1 : -1) * M.acosD(Math.sqrt(A * A + B * B))
      : asinD(C);
    return { ra, dec, zeta, z, theta };
  }

  /**
   * Apply nutation and annual aberration to mean-of-date equatorial (ra, dec) (Meeus Ch. 23).
   */
  function applyNutationAndAberration(ra, dec, jde) {
    const nut = nutationAndObliquity(jde);
    const sun = sunPosition(jde);
    const eps = nut.eps;
    const dPsi = nut.dPsiArcsec;
    const dEps = nut.dEpsArcsec;

    const sinA = sinD(ra), cosA = cosD(ra);
    const sinD_ = sinD(dec), cosD_ = cosD(dec);
    const tanD_ = sinD_ / Math.max(1e-7, cosD_);
    const sinE = sinD(eps), cosE = cosD(eps);

    // Nutation in RA and Dec (arcseconds)
    const dRaNut = (cosE + sinE * sinA * tanD_) * dPsi - (cosA * tanD_) * dEps;
    const dDecNut = (sinE * cosA) * dPsi + sinA * dEps;

    // Annual aberration (Ron-Vondrak / Meeus eq. 23.2, kappa = 20.49552")
    const kappa = 20.49552;
    const sunLon = sun.trueLong;
    const e = sun.e;
    const pi = 102.93735 + 1.71946 * nut.T + 0.00046 * nut.T * nut.T;
    const sinS = sinD(sunLon), cosS = cosD(sunLon);
    const sinP = sinD(pi), cosP = cosD(pi);

    const secD = 1 / Math.max(1e-7, cosD_);
    const dRaAb =
      -kappa * (cosA * cosS * cosE + sinA * sinS) * secD
      + e * kappa * (cosA * cosP * cosE + sinA * sinP) * secD;
    const dDecAb =
      -kappa * (cosS * cosE * (tanD_ === 0 ? sinE / cosE : (sinE / cosE) * cosD_ - sinA * sinD_) + cosA * sinD_ * sinS)
      + e * kappa * (cosP * cosE * ((sinE / cosE) * cosD_ - sinA * sinD_) + cosA * sinD_ * sinP);

    return {
      ra: wrap360(ra + (dRaNut + dRaAb) / 3600),
      dec: Math.max(-90, Math.min(90, dec + (dDecNut + dDecAb) / 3600)),
      dRaNut, dDecNut, dRaAb, dDecAb
    };
  }

  /**
   * Apparent Geocentric Position of Venus, Mars, Jupiter, or Saturn.
   */
  function planetPosition(key, jde) {
    // Earth-Moon barycenter corrected to true Earth center using lunar vector
    const emb = heliocentricJ2000('earth', jde);
    const moon = moonPosition(jde);
    const frac = 1 / (1 + MOON_EARTH_MASS_RATIO);
    const mX = moon.distAU * cosD(moon.beta) * cosD(moon.lambdaMean);
    const mY = moon.distAU * cosD(moon.beta) * sinD(moon.lambdaMean);
    const mZ = moon.distAU * sinD(moon.beta);
    const ex = emb.x - frac * mX;
    const ey = emb.y - frac * mY;
    const ez = emb.z - frac * mZ;

    // Light-time iteration (2 steps suffice to < 0.01")
    let pl = heliocentricJ2000(key, jde);
    let dx = pl.x - ex, dy = pl.y - ey, dz = pl.z - ez;
    let distAU = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const tau = distAU / SPEED_OF_LIGHT_AU_PER_DAY;
    pl = heliocentricJ2000(key, jde - tau);
    dx = pl.x - ex; dy = pl.y - ey; dz = pl.z - ez;
    distAU = Math.sqrt(dx * dx + dy * dy + dz * dz);

    // Geocentric J2000 ecliptic -> J2000 equatorial
    const epsJ2000 = 23.43929111;
    const xEq = dx;
    const yEq = dy * cosD(epsJ2000) - dz * sinD(epsJ2000);
    const zEq = dy * sinD(epsJ2000) + dz * cosD(epsJ2000);

    const raJ2000 = wrap360(atan2D(yEq, xEq));
    const decJ2000 = asinD(zEq / distAU);

    // Precess J2000 -> mean of date, then apply nutation + aberration (actually light-time already covers planetary aberration?
    // Wait: evaluating planet at t - tau and Earth at t gives astrometric (geometric) J2000; stellar aberration adds Earth's velocity!
    // Meeus Ch. 33 notes evaluating planet at (t - tau) gives apparent position BEFORE nutation — adding only Earth velocity matches standard apparent!
    const prec = precessEquatorialJ2000(raJ2000, decJ2000, jde);
    const app = applyNutationAndAberration(prec.ra, prec.dec, jde);

    // Horizontal parallax in arcminutes
    const hp = SUN_HP_1AU_ARCMIN / distAU;
    // Phase defect note for Venus (equatorial radius 6051.8 km)
    const rSunEarth = Math.sqrt(ex * ex + ey * ey + ez * ez);
    const phaseCos = (pl.r * pl.r + distAU * distAU - rSunEarth * rSunEarth) / (2 * pl.r * distAU);
    const phaseAngle = M.acosD(phaseCos);

    return {
      key,
      helio: pl,
      distAU,
      tauDays: tau,
      raJ2000,
      decJ2000,
      ra: app.ra,
      dec: app.dec,
      hp,
      sd: 0,
      phaseAngle
    };
  }

  /**
   * Apparent Position of a Navigational Star at epoch JDE (proper motion + precession + nutation + aberration).
   * star: { name, raDeg (J2000), decDeg (J2000), pmRaMas (mas/yr, true arc = mu_alpha*cos(dec)), pmDecMas (mas/yr) }
   */
  function starPosition(star, jde) {
    const years = (jde - 2451545.0) / 365.25;
    const cosDec = Math.max(1e-6, cosD(star.decDeg));
    // Proper motion converted from mas/yr (with cos(dec) factor in RA as in Hipparcos) to degrees
    const raPM = wrap360(star.raDeg + ((star.pmRaMas || 0) * years) / (3600000 * cosDec));
    const decPM = Math.max(-90, Math.min(90, star.decDeg + ((star.pmDecMas || 0) * years) / 3600000));

    const prec = precessEquatorialJ2000(raPM, decPM, jde);
    const app = applyNutationAndAberration(prec.ra, prec.dec, jde);
    const sha = wrap360(360 - app.ra);

    return {
      star,
      yearsFromJ2000: years,
      ra: app.ra,
      dec: app.dec,
      sha,
      prec,
      hp: 0,
      sd: 0
    };
  }

  /**
   * Compute full Nautical Almanac quantities for a body at an exact UTC date/time AND at the bracketing whole hours.
   * bodyId: 'sun-ll', 'sun-ul', 'moon-ll', 'moon-ul', 'venus', 'mars', 'jupiter', 'saturn', or 'star:<name>'
   */
  function getAlmanacData(bodyId, utcYear, utcMonth, utcDay, utcH, utcM, utcS) {
    const dT = deltaT(utcYear, utcMonth);
    const jdHr = julianDate(utcYear, utcMonth, utcDay, utcH, 0, 0);
    const jdHrNext = jdHr + 1 / 24;
    const jdExact = julianDate(utcYear, utcMonth, utcDay, utcH, utcM, utcS);

    const jdeHr = jdHr + dT / 86400;
    const jdeHrNext = jdHrNext + dT / 86400;
    const jdeExact = jdExact + dT / 86400;

    const stHr = siderealTime(jdHr, jdeHr);
    const stHrNext = siderealTime(jdHrNext, jdeHrNext);
    const stExact = siderealTime(jdExact, jdeExact);

    const isSun = bodyId === 'sun-ll' || bodyId === 'sun-ul';
    const isMoon = bodyId === 'moon-ll' || bodyId === 'moon-ul';
    const isPlanet = bodyId === 'venus' || bodyId === 'mars' || bodyId === 'jupiter' || bodyId === 'saturn';
    const isStar = bodyId.startsWith('star:');
    const limb = bodyId.endsWith('-ul') ? 'UL' : bodyId.endsWith('-ll') ? 'LL' : 'center';

    let kind, label, adoptedRateDegPerHr;
    let ghaHr, ghaHrNext, ghaExact, decHr, decHrNext, decExact;
    let vMin = 0, dMin = 0, shaDeg = 0, hpMin = 0, sdMin = 0;
    let rawHr, rawExact;

    if (isSun) {
      kind = 'sun';
      label = limb === 'LL' ? 'Sun (Lower Limb)' : 'Sun (Upper Limb)';
      adoptedRateDegPerHr = 15.0;
      rawHr = sunPosition(jdeHr);
      const rawNext = sunPosition(jdeHrNext);
      rawExact = sunPosition(jdeExact);

      ghaHr = wrap360(stHr.gast - rawHr.ra);
      ghaHrNext = wrap360(stHrNext.gast - rawNext.ra);
      ghaExact = wrap360(stExact.gast - rawExact.ra);
      decHr = rawHr.dec;
      decHrNext = rawNext.dec;
      decExact = rawExact.dec;
      vMin = 0; // Nautical Almanac omits Sun v (always within ±0.25'/hr)
      dMin = signedDecRate(decHr, decHrNext);
      hpMin = rawHr.hp;
      sdMin = rawHr.sd;
    } else if (isMoon) {
      kind = 'moon';
      label = limb === 'LL' ? 'Moon (Lower Limb)' : 'Moon (Upper Limb)';
      adoptedRateDegPerHr = 14 + 19 / 60; // 14° 19.0' / hr
      rawHr = moonPosition(jdeHr);
      const rawNext = moonPosition(jdeHrNext);
      rawExact = moonPosition(jdeExact);

      ghaHr = wrap360(stHr.gast - rawHr.ra);
      ghaHrNext = wrap360(stHrNext.gast - rawNext.ra);
      ghaExact = wrap360(stExact.gast - rawExact.ra);
      decHr = rawHr.dec;
      decHrNext = rawNext.dec;
      decExact = rawExact.dec;

      const deltaGhaDeg = wrap360(ghaHrNext - ghaHr);
      vMin = (deltaGhaDeg - adoptedRateDegPerHr) * 60;
      dMin = signedDecRate(decHr, decHrNext);
      hpMin = rawHr.hp;
      sdMin = rawHr.sd;
    } else if (isPlanet) {
      kind = 'planet';
      label = bodyId.charAt(0).toUpperCase() + bodyId.slice(1);
      adoptedRateDegPerHr = 15.0;
      rawHr = planetPosition(bodyId, jdeHr);
      const rawNext = planetPosition(bodyId, jdeHrNext);
      rawExact = planetPosition(bodyId, jdeExact);

      ghaHr = wrap360(stHr.gast - rawHr.ra);
      ghaHrNext = wrap360(stHrNext.gast - rawNext.ra);
      ghaExact = wrap360(stExact.gast - rawExact.ra);
      decHr = rawHr.dec;
      decHrNext = rawNext.dec;
      decExact = rawExact.dec;

      const deltaGhaDeg = wrap360(ghaHrNext - ghaHr);
      vMin = (deltaGhaDeg - adoptedRateDegPerHr) * 60;
      dMin = signedDecRate(decHr, decHrNext);
      hpMin = rawHr.hp;
      sdMin = 0;
    } else if (isStar) {
      kind = 'star';
      const starName = bodyId.slice(5);
      const catalog = CelNav.STARS || [];
      const star = catalog.find((s) => s.name === starName) || catalog[0];
      label = `${star.name} (${star.bayer})`;
      adoptedRateDegPerHr = 15 + 2.4641 / 60; // 15.0410686° / hr (sidereal rate)
      rawHr = starPosition(star, jdeHr);
      rawExact = starPosition(star, jdeExact);

      // On Form 104 Box 2, for stars GHA hr is GHA Aries ♈!
      ghaHr = stHr.gast;
      ghaHrNext = stHrNext.gast;
      shaDeg = rawHr.sha;
      ghaExact = wrap360(stExact.gast + rawExact.sha);
      decHr = rawHr.dec;
      decHrNext = rawHr.dec;
      decExact = rawExact.dec;
      vMin = 0;
      dMin = 0;
      hpMin = 0;
      sdMin = 0;
    }

    // Actual hourly change in GHA (arcmin) for diagnostics
    const actualGhaStepDeg = wrap360(ghaHrNext - ghaHr);

    return {
      bodyId, kind, label, limb,
      jdHr, jdExact, jdeHr, jdeExact, deltaT: dT,
      stHr, stExact,
      adoptedRateDegPerHr,
      actualGhaStepDeg,
      ghaHr, ghaHrNext, ghaExact,
      ghaAriesHr: stHr.gast,
      ghaAriesExact: stExact.gast,
      shaDeg,
      vMin,
      decHr, decHrNext, decExact,
      dMin,
      decCrossesEquator: (decHr > 0 && decHrNext < 0) || (decHr < 0 && decHrNext > 0),
      hpMin,
      sdMin,
      rawHr,
      rawExact
    };
  }

  /**
   * Nautical Almanac `d` sign convention:
   *  '+' if the MAGNITUDE |Dec| is increasing toward the next hour (moving away from equator),
   *  '-' if the MAGNITUDE |Dec| is decreasing toward the next hour (moving toward equator).
   *  When crossing the equator (Dec changes sign), magnitude decreases through 0 so d is negative
   *  with total span (|Dec(h)| + |Dec(h+1)|) * 60.
   */
  function signedDecRate(decHr, decHrNext) {
    if ((decHr >= 0 && decHrNext >= 0) || (decHr <= 0 && decHrNext <= 0)) {
      return (Math.abs(decHrNext) - Math.abs(decHr)) * 60;
    }
    // Crossing equator: magnitude is shrinking through 0
    return -(Math.abs(decHr) + Math.abs(decHrNext)) * 60;
  }

  CelNav.Ephemeris = {
    EARTH_EQ_RADIUS_KM,
    AU_KM,
    SUN_SD_1AU_ARCMIN,
    SUN_HP_1AU_ARCMIN,
    MOON_K_RATIO,
    julianDate,
    deltaT,
    nutationAndObliquity,
    siderealTime,
    eclipticToEquatorial,
    sunPosition,
    moonPosition,
    heliocentricJ2000,
    solveKepler,
    planetPosition,
    precessEquatorialJ2000,
    applyNutationAndAberration,
    starPosition,
    getAlmanacData,
    signedDecRate
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
