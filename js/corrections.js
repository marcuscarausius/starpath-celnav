/**
 * corrections.js — Mathematical formulae behind the Nautical Almanac tables used in Form 104:
 *  - Box 1: Dip of the sea horizon (Table A2, right side)
 *  - Box 3 (left/mid): Increments & Corrections ("Yellow Pages"): GHA (m,s), v corr., d corr.
 *  - Box 3 (right): Altitude corrections (Refraction, Temperature/Pressure Table A4, Parallax,
 *                   Semi-diameter, exact Moon tangent-ray identity & NA two-part split)
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const { sinD, cosD, tanD, asinD, acosD, roundTo } = M;

  const RE_M = 6371000.0;          // Mean Earth radius (m)
  const TERRESTRIAL_K = 0.165;     // Standard terrestrial refraction factor k = R_E / R_ray (gives 1.76' * sqrt(m) = 0.97' * sqrt(ft))
  const FT_TO_M = 0.3048;

  /**
   * Dip of the sea horizon in arcminutes (always subtracted from Hs).
   * Returns both the standard Nautical Almanac formula (0.97' sqrt(ft)) and the pure geometric dip (no refraction).
   */
  function computeDip(heightValue, unit = 'ft') {
    const h = Math.max(0, Number(heightValue) || 0);
    const hMeters = unit === 'm' ? h : h * FT_TO_M;
    const hFeet = unit === 'ft' ? h : h / FT_TO_M;

    // Exact spherical geometric dip (no atmospheric bending)
    const geomRad = Math.acos(RE_M / (RE_M + hMeters));
    const geomArcmin = geomRad * M.RAD * 60;

    // With standard terrestrial refraction (effective radius R_eff = R_E / (1 - k))
    const reffArcmin = Math.sqrt(1 - TERRESTRIAL_K) * geomArcmin;

    // Official Nautical Almanac formula: Dip = 0.97 * sqrt(ft) = 1.76 * sqrt(m)
    const naArcmin = 0.97 * Math.sqrt(hFeet);
    const naMetricArcmin = 1.76 * Math.sqrt(hMeters);

    return {
      hFeet,
      hMeters,
      geomArcmin,
      refractionSavingsArcmin: geomArcmin - reffArcmin,
      dipArcmin: naArcmin,
      dipRounded: roundTo(naArcmin, 1),
      dipMetricArcmin: naMetricArcmin,
      horizonDistNM: 1.17 * Math.sqrt(hFeet) // optical distance to sea horizon (nm)
    };
  }

  /**
   * Bennett's (1982) mean atmospheric refraction formula (arcminutes, always subtracted from Ha).
   * Standard conditions in the Nautical Almanac: T = 10°C (50°F), P = 1010 hPa/mb.
   */
  function computeRefraction(haDeg, tempC = 10, pressureMb = 1010) {
    const ha = Math.max(-0.5, Math.min(90, haDeg));
    if (ha >= 89.999) {
      return { r0: 0, factor: 1, r: 0, tempC, pressureMb, extraTP: 0 };
    }
    // Standard Bennett formula R0 = 1 / tan(ha + 7.31 / (ha + 4.4))
    const arg = ha + 7.31 / (ha + 4.4);
    const r0Base = 1.0 / tanD(arg);
    // Bennett's tiny refinement (keeps accuracy within 0.015' across 0°–90°, forces R=0 at 90°)
    const r0 = Math.max(0, r0Base - 0.06 * sinD(14.7 * r0Base + 13));

    // Nautical Almanac Table A4 pressure/temperature scaling factor
    const factor = (pressureMb / 1010.0) * (283.15 / (273.15 + tempC));
    const r = r0 * factor;
    return {
      r0,
      r0Simple: Math.max(0, r0Base),
      factor,
      r,
      extraTP: r - r0,
      tempC,
      pressureMb
    };
  }

  /**
   * Altitude corrections from Apparent Altitude Ha to Observed Altitude Ho (Form 104 Box 3 right column).
   * Returns:
   *  - mainCorrMin:      "altitude corr. all sights"
   *  - addCorrMin:       "additional altitude corr. moon, mars, venus"
   *  - moonUlSubtract:   -30.0 for Moon UL, 0 otherwise
   *  - totalCorrMin:     exact sum applied to Ha -> Ho
   *  - components:       physical breakdown (-R, +PA, ±SD, ±SD_aug, seasonal SD vs exact SD, etc.)
   */
  function computeAltitudeCorrections(opts) {
    const {
      kind,           // 'sun' | 'moon' | 'planet' | 'star'
      bodyId,         // e.g. 'sun-ll', 'moon-ul', 'venus'
      limb = 'center',// 'LL' | 'UL' | 'center'
      haDeg,
      utcMonth = 6,
      hpMin = 0,      // horizontal parallax in arcmin
      sdMin = 0,      // exact orbital semi-diameter in arcmin
      tempC = 10,
      pressureMb = 1010,
      useSeasonalSunSD = false // false => exact orbital SD = 15.994'/R; true => NA Table A2 seasonal mean
    } = opts;

    const ref = computeRefraction(haDeg, tempC, pressureMb);
    const R = ref.r;
    const h1 = haDeg - R / 60; // unrefracted topocentric altitude of sighted limb (deg)

    if (kind === 'star') {
      const total = -R;
      return {
        mainCorrMin: -R,
        addCorrMin: 0,
        moonUlSubtract: 0,
        totalCorrMin: total,
        hoDeg: haDeg + total / 60,
        ref,
        components: {
          refraction: -R,
          parallax: 0,
          sd: 0,
          sdLabel: 'None (point source)',
          exactVsTableDiff: 0
        }
      };
    }

    if (kind === 'planet') {
      const pa = hpMin * cosD(Math.max(0, haDeg));
      const isVenusOrMars = bodyId === 'venus' || bodyId === 'mars';
      // In Nautical Almanac Table A2: main corr = -R; additional corr = HP * cos(Ha) for Venus & Mars
      const mainCorrMin = -R;
      const addCorrMin = isVenusOrMars ? pa : 0;
      const total = mainCorrMin + addCorrMin;
      return {
        mainCorrMin,
        addCorrMin,
        moonUlSubtract: 0,
        totalCorrMin: total,
        hoDeg: haDeg + total / 60,
        ref,
        components: {
          refraction: -R,
          parallax: pa,
          hpMin,
          sd: 0,
          sdLabel: isVenusOrMars ? `HP = ${hpMin.toFixed(2)}′` : 'Negligible (< 0.04′)',
          exactVsTableDiff: isVenusOrMars ? 0 : pa
        }
      };
    }

    if (kind === 'sun') {
      // Nautical Almanac Table A2 splits year into Oct-Mar (16.15') and Apr-Sep (15.88')
      const isOctMar = utcMonth >= 10 || utcMonth <= 3;
      const seasonalSD = isOctMar ? 16.15 : 15.88;
      const exactSD = sdMin > 0 ? sdMin : seasonalSD;
      const activeSD = useSeasonalSunSD ? seasonalSD : exactSD;
      const sdSign = limb === 'UL' ? -1 : 1;

      const hp = hpMin > 0 ? hpMin : 0.1466;
      const pa = hp * cosD(Math.max(0, haDeg));
      const total = -R + pa + sdSign * activeSD;
      const tableTotal = -R + 0.15 * cosD(Math.max(0, haDeg)) + sdSign * seasonalSD;

      return {
        mainCorrMin: total,
        addCorrMin: 0,
        moonUlSubtract: 0,
        totalCorrMin: total,
        hoDeg: haDeg + total / 60,
        ref,
        components: {
          refraction: -R,
          parallax: pa,
          hpMin: hp,
          sd: sdSign * activeSD,
          exactSD,
          seasonalSD,
          seasonName: isOctMar ? 'Oct–Mar (near perihelion)' : 'Apr–Sep (near aphelion)',
          sdSign,
          tableTotal,
          exactVsTableDiff: (-R + pa + sdSign * exactSD) - tableTotal
        }
      };
    }

    if (kind === 'moon') {
      // Exact spherical-Earth tangent-ray identity (combines PA, SD, AND augmentation with zero approximation!):
      //   sin(Ho - H1) = sin(HP) * (cos(H1) ± k),  where H1 = Ha - R(Ha), k = 0.2725076
      const k = 0.2725076;
      const sdSign = limb === 'UL' ? -1 : 1;
      const hpDeg = hpMin / 60;
      const exactGeoShiftMin = asinD(sinD(hpDeg) * (cosD(h1) + sdSign * k)) * 60;
      const total = -R + exactGeoShiftMin;

      // Also compute equivalent two-step decomposition for educational display:
      // 1) Topocentric augmented semi-diameter of Moon (using exact geocentric altitude H_o in O-S-M law of cosines)
      const sinHP = sinD(hpDeg);
      const sdGeo = k * hpMin;
      const hoApproxDeg = h1 + exactGeoShiftMin / 60;
      const denom = Math.sqrt(Math.max(1e-9, 1 + sinHP * sinHP - 2 * sinHP * sinD(hoApproxDeg)));
      const sdAug = asinD((k * sinHP) / denom) * 60;
      const augAmount = sdAug - sdGeo;
      // 2) Parallax in altitude of Moon's center (at unrefracted center altitude H1 ± SD_aug)
      const hCenterTopo = h1 + (sdSign * sdAug) / 60;
      const paCenter = asinD(sinHP * cosD(hCenterTopo)) * 60;

      // Nautical Almanac two-part table split (baseline HP0 = 54.0', offset c = 1.9' in high altitudes / 0.3' in low
      // so every printed HP sub-table entry stays >= 0, plus the +30.0' shift for Upper Limb!)
      const hp0Deg = 54.0 / 60;
      const tableShiftOffset = haDeg >= 35 ? 1.9 : 0.3;
      const mainCorrMin = -R + asinD(sinD(hp0Deg) * (cosD(h1) + k)) * 60 - tableShiftOffset;
      const moonUlSubtract = limb === 'UL' ? -30.0 : 0.0;
      // By construction: mainCorrMin + addCorrMin + moonUlSubtract === total EXACTLY!
      const addCorrMin = total - mainCorrMin - moonUlSubtract;

      return {
        mainCorrMin,
        addCorrMin,
        moonUlSubtract,
        totalCorrMin: total,
        hoDeg: haDeg + total / 60,
        ref,
        components: {
          refraction: -R,
          h1Deg: h1,
          hpMin,
          k,
          sdSign,
          sdGeo,
          sdAug,
          augAmount,
          paCenter,
          exactGeoShiftMin,
          twoStepSum: -R + sdSign * sdAug + paCenter,
          tableShiftOffset,
          oblatenessNoteMin: -0.10 * cosD(haDeg) // typical mid-lat 45° oblateness note
        }
      };
    }

    return {
      mainCorrMin: -R,
      addCorrMin: 0,
      moonUlSubtract: 0,
      totalCorrMin: -R,
      hoDeg: haDeg - R / 60,
      ref,
      components: { refraction: -R, parallax: 0, sd: 0 }
    };
  }

  /**
   * Nautical Almanac "Increments & Corrections" ("Yellow Pages") formulae for Form 104 Box 3.
   *
   * @param {string} kind - 'sun' | 'planet' | 'moon' | 'star'
   * @param {number} m - UTC minutes (0..59)
   * @param {number} s - UTC seconds (0..59.9)
   * @param {number} vMin - hourly v value (arcmin)
   * @param {number} dMin - hourly d value (arcmin, signed +/- for increasing/decreasing |Dec|)
   * @param {boolean} useMidpointTrick - true mimics printed Yellow Pages factor (m + 0.5)/60; false uses exact (m + s/60)/60
   */
  function computeIncrements(kind, m, s, vMin = 0, dMin = 0, useMidpointTrick = true) {
    const minsExact = m + s / 60;
    const hrFracExact = minsExact / 60;
    const hrFracMid = (m + 0.5) / 60;

    // Adopted hourly GHA increment rates (degrees per hour)
    let rateDegPerHr = 15.0;
    let rateLabel = '15° 00.0′ / hr (mean solar)';
    if (kind === 'star') {
      rateDegPerHr = 15.0 + 2.46411 / 60; // 15° 02.46' / hr (360° * 1.002737909 / 24)
      rateLabel = '15° 02.46′ / hr (sidereal Aries ♈)';
    } else if (kind === 'moon') {
      rateDegPerHr = 14.0 + 19.0 / 60; // 14° 19.0' / hr
      rateLabel = '14° 19.0′ / hr (base lunar rate)';
    }

    const ghaIncDeg = rateDegPerHr * hrFracExact;
    const vFactor = useMidpointTrick ? hrFracMid : hrFracExact;
    const vCorrMin = (kind === 'moon' || kind === 'planet') ? vMin * vFactor : 0;
    const dCorrMin = (kind !== 'star') ? dMin * vFactor : 0;

    return {
      rateDegPerHr,
      rateLabel,
      minsExact,
      hrFracExact,
      hrFracMid,
      useMidpointTrick,
      ghaIncDeg,
      vCorrMin,
      vCorrExactMin: (kind === 'moon' || kind === 'planet') ? vMin * hrFracExact : 0,
      vCorrMidMin: (kind === 'moon' || kind === 'planet') ? vMin * hrFracMid : 0,
      dCorrMin,
      dCorrExactMin: (kind !== 'star') ? dMin * hrFracExact : 0,
      dCorrMidMin: (kind !== 'star') ? dMin * hrFracMid : 0
    };
  }

  CelNav.Corrections = {
    RE_M,
    TERRESTRIAL_K,
    FT_TO_M,
    computeDip,
    computeRefraction,
    computeAltitudeCorrections,
    computeIncrements
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
