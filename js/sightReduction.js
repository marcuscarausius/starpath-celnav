/**
 * sightReduction.js — Spherical trigonometry (PZX triangle), Assumed Position selection,
 * Pub. 249 (Vols 2 & 3) linear interpolation, Pub. 229 split linear + Bessel double-second-difference (DSD)
 * interpolation, Zn rules, Marcq St. Hilaire intercept, direct DR comparison, and multi-sight least-squares Fix.
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const { sinD, cosD, tanD, asinD, atan2D, wrap360, roundTo } = M;

  /**
   * Choose Assumed Position (a-Lat, a-Lon) nearest to DR (drLat, drLon)
   * such that:
   *  - a-Lat is an integer whole degree (N = +, S = -)
   *  - LHA = GHA + a-Lon (signed: W = -, E = +) is an EXACT integer whole degree!
   *
   * On Form 104:
   *  - For West longitude: a-Lon minutes === GHA minutes ("00' W")
   *  - For East longitude: a-Lon minutes === 60' - GHA minutes ("60' E")
   *  - Chosen within ±30' (±0.5°) of DR longitude.
   */
  function chooseAssumedPosition(drLatDeg, drLonDeg, ghaDeg) {
    // Assumed Latitude: nearest integer degree to DR Lat
    const aLatDeg = Math.round(drLatDeg);

    // Exact LHA at DR position (signed lon: East +, West -)
    const lhaAtDR = wrap360(ghaDeg + drLonDeg);
    const lhaInt = Math.round(lhaAtDR) % 360;

    // Choose aLonDeg closest to drLonDeg satisfying (ghaDeg + aLonDeg) ≡ lhaInt (mod 360)
    let delta = lhaInt - lhaAtDR;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    let aLonDeg = drLonDeg + delta;
    if (aLonDeg > 180) aLonDeg -= 360;
    if (aLonDeg < -180) aLonDeg += 360;

    // For clean Form 104 display (matching 0.1' rounded GHA)
    const ghaRounded = roundTo(wrap360(ghaDeg) * 60, 1) / 60;
    const ghaDM = M.degToDM360(ghaRounded, 1);
    const drIsWest = aLonDeg < 0 || (aLonDeg === 0 && drLonDeg < 0);
    const aLonMin = drIsWest ? ghaDM.min : roundTo((60 - ghaDM.min) % 60, 1);

    // Choose integer degree of |aLon| minimizing |aLon - drLon|
    const targetAbs = Math.abs(drLonDeg);
    const degFloor = Math.floor(targetAbs);
    const candidates = [degFloor - 1, degFloor, degFloor + 1];
    let bestLon = aLonDeg;
    let bestErr = Infinity;
    for (const c of candidates) {
      if (c < 0 || c > 180) continue;
      const val = (drIsWest ? -1 : 1) * (c + aLonMin / 60);
      let err = Math.abs(val - drLonDeg);
      if (err > 180) err = 360 - err;
      if (err < bestErr) {
        bestErr = err;
        bestLon = val;
      }
    }
    const checkLha = Math.round(wrap360(ghaRounded + bestLon)) % 360;

    return {
      aLatDeg,
      aLatAbs: Math.abs(aLatDeg),
      aLatHemi: aLatDeg < 0 ? 'S' : 'N',
      aLonDeg: bestLon,
      aLonHemi: bestLon < 0 ? 'W' : 'E',
      aLonDM: M.degToDM(bestLon, 1),
      lhaInt: checkLha,
      lhaAtDR,
      deltaLonMin: (bestLon - drLonDeg) * 60,
      deltaLatMin: (aLatDeg - drLatDeg) * 60
    };
  }

  /**
   * Solve the PZX Spherical Navigation Triangle directly for Computed Altitude Hc,
   * Azimuth Angle Z (0°..180° from elevated pole), True Azimuth Zn (0°..360°),
   * and Parallactic Angle q (for curvature derivative d²Hc/dδ² = -tan(Hc) sin²(q)).
   *
   * @param {number} latDeg - signed latitude (+N, -S)
   * @param {number} decDeg - signed declination (+N, -S)
   * @param {number} lhaDeg - Local Hour Angle in [0, 360)
   * @param {string} [forcedLatHemi] - optional 'N' or 'S' when latDeg === 0
   */
  function solvePZX(latDeg, decDeg, lhaDeg, forcedLatHemi) {
    const lha = wrap360(lhaDeg);
    const isSouth = forcedLatHemi ? forcedLatHemi === 'S' : latDeg < 0;
    const phiAbs = Math.abs(latDeg);
    // Relative signed declination: positive when SAME name as latitude, negative when CONTRARY
    const decRel = isSouth ? -decDeg : decDeg;

    const sinPhi = sinD(phiAbs);
    const cosPhi = cosD(phiAbs);
    const sinDec = sinD(decRel);
    const cosDec = cosD(decRel);
    const cosLHA = cosD(lha);

    // Spherical Law of Cosines for Hc
    const sinHc = sinPhi * sinDec + cosPhi * cosDec * cosLHA;
    const hcDeg = asinD(sinHc);
    const cosHc = cosD(hcDeg);

    // Meridian angle t in [0, 180]
    const t = lha > 180 ? 360 - lha : lha;
    const sinT = sinD(t);

    // Numerically safe Azimuth Angle Z in [0°, 180°] measured from the elevated pole
    // Derived from: sin(Z) = cos(decRel)*sin(t)/cos(Hc), cos(Z) = (sin(decRel) - sin(phiAbs)*sin(Hc))/(cos(phiAbs)*cos(Hc))
    const numZ = cosDec * sinT;
    const denZ = cosPhi * sinDec - sinPhi * cosDec * cosLHA;
    const zDeg = atan2D(numZ, denZ); // always in [0, 180] since numZ >= 0

    // Standard Form 104 Z -> Zn rules
    const znDeg = zToZn(zDeg, lha, isSouth ? 'S' : 'N');

    // Parallactic angle q at celestial body X (for exact dHc/dDec = cos(q) and d²Hc/dDec² = -tan(Hc) sin²(q))
    const numQ = cosPhi * sinT;
    const denQ = sinPhi * cosDec - cosPhi * sinDec * cosLHA;
    const qDeg = atan2D(numQ, denQ);
    const dHc_dDec = cosD(qDeg); // arcmin per arcmin (also deg per deg)
    const d2Hc_dDec2_arcminPerDeg2 = -tanD(Math.min(89.5, Math.max(-89.5, hcDeg))) * (sinD(qDeg) ** 2) * (Math.PI / 180) * 60;

    return {
      latDeg,
      decDeg,
      lhaDeg: lha,
      tDeg: t,
      sameName: decRel >= 0,
      sinHc,
      hcDeg,
      cosHc,
      zDeg,
      znDeg,
      qDeg,
      dHc_dDec,
      d2Hc_dDec2_arcminPerDeg2,
      zenithDistDeg: 90 - hcDeg
    };
  }

  /** Apply Form 104 printed North/South Latitude Zn rules. */
  function zToZn(zDeg, lhaDeg, latHemi) {
    const lha = wrap360(lhaDeg);
    let zn;
    if (latHemi === 'N') {
      zn = lha > 180 ? zDeg : 360 - zDeg;
    } else {
      zn = lha > 180 ? 180 - zDeg : 180 + zDeg;
    }
    return wrap360(zn);
  }

  /**
   * Emulate Pub. 249 (Vols 2 & 3, 1' precision) AND Pub. 229 (0.1' precision + Bessel DSD)
   * table entries and interpolation for Form 104 Box 5 and Box 3 shaded block.
   *
   * Note on signed declination stepping:
   *  In both Pub. 249 and Pub. 229, declination is tabulated by whole degree |Dec| = 0°, 1°, 2°, ...
   *  with a Same-Name or Contrary-Name page. Increasing Dec from d0 to d0 + 1° moves AWAY from the equator.
   *  When d0 = 0°, the "previous" row (d_upper) steps across the equator to -1° (opposite name)!
   */
  function computeSightReductionTables(aLatDeg, decDeg, lhaInt, forcedLatHemi) {
    const decSign = decDeg < 0 ? -1 : 1; // +1 for N, -1 for S
    const decAbs = Math.abs(decDeg);
    let decWholeDeg = Math.floor(decAbs);
    let decMin = (decAbs - decWholeDeg) * 60;
    if (roundTo(decMin, 1) >= 60) {
      decWholeDeg += 1;
      decMin = 0;
    }
    const n = decMin / 60; // fractional declination increment in [0, 1)

    // Evaluate exact Hc at d0-1, d0, d0+1, d0+2 stepping away from equator (signed by decSign)
    const latHemi = forcedLatHemi || (aLatDeg < 0 ? 'S' : 'N');
    const pPrev = solvePZX(aLatDeg, decSign * (decWholeDeg - 1), lhaInt, latHemi);
    const p0 = solvePZX(aLatDeg, decSign * decWholeDeg, lhaInt, latHemi);
    const p1 = solvePZX(aLatDeg, decSign * (decWholeDeg + 1), lhaInt, latHemi);
    const p2 = solvePZX(aLatDeg, decSign * (decWholeDeg + 2), lhaInt, latHemi);
    const pExact = solvePZX(aLatDeg, decDeg, lhaInt, latHemi);

    // ── Pub. 249 (1' precision, integer Z, linear Table 5 interpolation) ──
    const p249TabHcMin = Math.round(p0.hcDeg * 60);
    const p249NextHcMin = Math.round(p1.hcDeg * 60);
    const p249d = Math.round((p1.hcDeg - p0.hcDeg) * 60); // exact difference rounded to nearest 1'
    const p249dCorr = Math.round(p249d * n);
    const p249HcDeg = (p249TabHcMin + p249dCorr) / 60;
    const p249Z = Math.round(p0.zDeg);
    const p249Zn = Math.round(zToZn(p249Z, lhaInt, latHemi)) % 360;

    // ── Pub. 229 (0.1' precision, 0.1° Z, split tens/units + Bessel Double Second Difference DSD) ──
    const p229TabHcMin = roundTo(p0.hcDeg * 60, 1);
    const dUpper = roundTo((p0.hcDeg - pPrev.hcDeg) * 60, 1);
    const dMain = roundTo((p1.hcDeg - p0.hcDeg) * 60, 1);
    const dLower = roundTo((p2.hcDeg - p1.hcDeg) * 60, 1);

    // Split dMain into tens part and units+tenths part (matching Pub. 229 Interpolation Table inside covers)
    const dSign = dMain < 0 ? -1 : 1;
    const dAbs = Math.abs(dMain);
    const tensBase = dSign * Math.floor(dAbs / 10) * 10;
    const unitsBase = roundTo(dMain - tensBase, 1);
    const tensCorr = roundTo(tensBase * n, 1);
    const unitsCorr = roundTo(unitsBase * n, 1);

    // Bessel's Double Second Difference:
    //   Δ²f0 = dMain - dUpper,  Δ²f1 = dLower - dMain
    //   Δ²f0 + Δ²f1 = dLower - dUpper
    //   Bessel term = [n(n-1)/4] * (Δ²f0 + Δ²f1) = [n(1-n)/4] * (dUpper - dLower)
    //   Because d²Hc/dδ² = -tan(Hc)*sin²(q) <= 0 for Hc > 0, (dUpper - dLower) >= 0 and dsdCorr >= 0!
    const dsd = roundTo(dUpper - dLower, 1);
    const besselCoeff = (n * (1 - n)) / 4; // in [0, 1/16 = 0.0625]
    const dsdCorrExact = besselCoeff * (dUpper - dLower);
    const dsdCorr = roundTo(dsdCorrExact, 1);

    const p229TotalDCorr = roundTo(tensCorr + unitsCorr + dsdCorr, 1);
    const p229LinearOnlyCorr = roundTo(dMain * n, 1);
    const p229HcDeg = (p229TabHcMin + p229TotalDCorr) / 60;
    const p229HcLinearDeg = (p229TabHcMin + p229LinearOnlyCorr) / 60;

    // Z interpolation for Pub. 229 (linear in Dec min)
    const z0 = roundTo(p0.zDeg, 1);
    const z1 = roundTo(p1.zDeg, 1);
    const zInterp = roundTo(z0 + (z1 - z0) * n, 1);
    const p229Zn = roundTo(zToZn(zInterp, lhaInt, latHemi), 1);

    // Same / Contrary name status
    const sameName = (latHemi === 'N' && decSign > 0) || (latHemi === 'S' && decSign < 0);

    return {
      aLatDeg,
      latHemi,
      lhaInt,
      decDeg,
      decHemi: decSign < 0 ? 'S' : 'N',
      decWholeDeg,
      decMin,
      n,
      sameName,
      exact: pExact,
      exactAtD0: p0,
      exactAtD1: p1,
      pub249: {
        tabHcDeg: p249TabHcMin / 60,
        nextHcDeg: p249NextHcMin / 60,
        d: p249d,
        dCorr: p249dCorr,
        hcDeg: p249HcDeg,
        zDeg: p249Z,
        znDeg: p249Zn,
        errorVsExactMin: (p249HcDeg - pExact.hcDeg) * 60,
        inRange: Math.abs(decWholeDeg) <= 29 // Pub. 249 Vols 2 & 3 cover Dec 0°–29°
      },
      pub229: {
        tabHcDeg: p229TabHcMin / 60,
        dUpper,
        d: dMain,
        dLower,
        tensBase,
        unitsBase,
        tensCorr,
        unitsCorr,
        dsd,
        besselCoeff,
        dsdCorrExact,
        dsdCorr,
        dCorr: p229TotalDCorr,
        hcDeg: p229HcDeg,
        hcLinearDeg: p229HcLinearDeg,
        zTabDeg: z0,
        zNextDeg: z1,
        zDeg: zInterp,
        znDeg: p229Zn,
        errorVsExactMin: (p229HcDeg - pExact.hcDeg) * 60,
        linearErrorVsExactMin: (p229HcLinearDeg - pExact.hcDeg) * 60,
        dsdSignificant: Math.abs(dsdCorrExact) >= 0.05
      }
    };
  }

  /**
   * Compute Marcq St. Hilaire Intercept:
   *  a = |Ho - Hc| in nautical miles (1 arcminute = 1 nm)
   *  'T' (Toward) if Ho > Hc ("Ho More Toward" — smaller zenith distance => closer to GP)
   *  'A' (Away)   if Ho < Hc ("Computed Greater Away")
   */
  function computeIntercept(hoDeg, hcDeg) {
    const diffMin = (hoDeg - hcDeg) * 60;
    const isToward = diffMin >= 0;
    return {
      diffMin,
      aNM: Math.abs(diffMin),
      dir: isToward ? 'T' : 'A',
      dirWord: isToward ? 'Toward' : 'Away'
    };
  }

  /**
   * Compute Intercept Terminal Point (ITP) from origin (latDeg, lonDeg) along Zn by signed distance (nm).
   * Uses local Mercator / mid-latitude plane approximation matching standard ocean plotting sheets.
   */
  function moveAlongBearing(latDeg, lonDeg, znDeg, signedDistNM) {
    const dLat = (signedDistNM * cosD(znDeg)) / 60;
    const midLat = latDeg + dLat / 2;
    const cosMid = Math.max(0.05, cosD(midLat));
    const dLon = (signedDistNM * sinD(znDeg)) / (60 * cosMid);
    return { latDeg: latDeg + dLat, lonDeg: lonDeg + dLon };
  }

  /**
   * Compute least-squares celestial Fix from 2 or more LOPs (each: { apLat, apLon, zn, signedInterceptNM }).
   * Minimizes sum of squared perpendicular distances from (x, y) in nm (East, North) about reference (refLat, refLon).
   */
  function computeFix(lops) {
    if (!lops || lops.length < 2) return null;
    const refLat = lops.reduce((s, l) => s + l.apLat, 0) / lops.length;
    const refLon = lops.reduce((s, l) => s + l.apLon, 0) / lops.length;
    const cosRef = Math.max(0.05, cosD(refLat));

    // Normal equation for each LOP i:
    //   n_i · (r - r_i) = a_i  where n_i = (sin Zn_i, cos Zn_i) in (East, North) nm
    //   => sin(Zn_i)*x + cos(Zn_i)*y = sin(Zn_i)*x_i + cos(Zn_i)*y_i + a_i = b_i
    let A = 0, B = 0, C = 0, D = 0, E = 0;
    const eqs = [];
    for (const l of lops) {
      const xi = (l.apLon - refLon) * 60 * cosRef;
      const yi = (l.apLat - refLat) * 60;
      const nx = sinD(l.zn);
      const ny = cosD(l.zn);
      const bi = nx * xi + ny * yi + l.signedInterceptNM;
      A += nx * nx;
      B += nx * ny;
      C += ny * ny;
      D += nx * bi;
      E += ny * bi;
      eqs.push({ nx, ny, bi });
    }
    const det = A * C - B * B;
    if (Math.abs(det) < 1e-4) return null; // nearly parallel LOPs

    const x = (C * D - B * E) / det;
    const y = (A * E - B * D) / det;

    // RMS residual distance (nm) — measures cocked-hat size
    let sumSq = 0;
    for (const q of eqs) {
      const r = q.nx * x + q.ny * y - q.bi;
      sumSq += r * r;
    }
    const rmsNM = Math.sqrt(sumSq / eqs.length);

    return {
      latDeg: refLat + y / 60,
      lonDeg: refLon + x / (60 * cosRef),
      rmsNM,
      lopCount: lops.length
    };
  }

  CelNav.SightReduction = {
    chooseAssumedPosition,
    solvePZX,
    zToZn,
    computeSightReductionTables,
    computeIntercept,
    moveAlongBearing,
    computeFix
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
