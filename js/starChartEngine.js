/**
 * starChartEngine.js — Pure-math sky snapshot, lunar phase & bright-limb geometry,
 * planetary magnitude/elongation, ecliptic, and optional observer horizon engine
 * for the Interactive Navigational Star Chart.
 *
 * Uses the exact same CelNav.Ephemeris & CelNav.SightReduction engines as
 * index.html (Form 104) and lunar.html (Stark Lunar Distance Lab).
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const Eph = CelNav.Ephemeris;
  const SR = CelNav.SightReduction;
  const { sinD, cosD, tanD, acosD, atan2D, wrap360, wrap180 } = M;

  const SYNODIC_MONTH_DAYS = 29.530588861;

  const PLANET_META = [
    { key: 'venus',   name: 'Venus',   glyph: '♀', color: '#c47b0e', colorNight: '#ffd479' },
    { key: 'mars',    name: 'Mars',    glyph: '♂', color: '#b53422', colorNight: '#ff7b63' },
    { key: 'jupiter', name: 'Jupiter', glyph: '♃', color: '#24588a', colorNight: '#7cc4ff' },
    { key: 'saturn',  name: 'Saturn',  glyph: '♄', color: '#7a5118', colorNight: '#e8c782' }
  ];

  /**
   * Compute exact geocentric lunar phase geometry (Meeus Ch. 48, eqs. 48.1–48.5)
   * directly from sunPosition(jde) and moonPosition(jde).
   */
  function computeLunarPhase(sun, moon) {
    // Geocentric angular elongation psi between Sun and Moon (Meeus eq. 48.2)
    const cosPsi = Math.max(-1, Math.min(1,
      sinD(sun.dec) * sinD(moon.dec)
      + cosD(sun.dec) * cosD(moon.dec) * cosD(sun.ra - moon.ra)
    ));
    const elongationDeg = acosD(cosPsi);

    // Selenocentric phase angle i (Meeus eq. 48.3): 0° = Full, 180° = New
    const phaseAngleDeg = wrap360(atan2D(
      sun.R * sinD(elongationDeg),
      moon.distAU - sun.R * cosD(elongationDeg)
    ));
    const phaseAngle = phaseAngleDeg > 180 ? 360 - phaseAngleDeg : phaseAngleDeg;

    // Illuminated fraction of disk k in [0, 1] (Meeus eq. 48.1)
    const illuminatedFraction = (1 + cosD(phaseAngle)) / 2;

    // Ecliptic longitude difference Moon - Sun in [0, 360) determines waxing vs waning & age
    const deltaLon = wrap360(moon.lambdaApp - sun.lambda);
    const isWaxing = deltaLon < 180;
    const ageDays = (deltaLon / 360) * SYNODIC_MONTH_DAYS;

    // Position angle of the Moon's bright limb chi (Meeus eq. 48.5, measured East from North)
    const brightLimbPA = wrap360(atan2D(
      cosD(sun.dec) * sinD(sun.ra - moon.ra),
      sinD(sun.dec) * cosD(moon.dec) - cosD(sun.dec) * sinD(moon.dec) * cosD(sun.ra - moon.ra)
    ));

    let phaseName;
    if (deltaLon < 6.5 || deltaLon >= 353.5) phaseName = 'New Moon';
    else if (deltaLon < 83.5) phaseName = 'Waxing Crescent';
    else if (deltaLon < 96.5) phaseName = 'First Quarter';
    else if (deltaLon < 173.5) phaseName = 'Waxing Gibbous';
    else if (deltaLon < 186.5) phaseName = 'Full Moon';
    else if (deltaLon < 263.5) phaseName = 'Waning Gibbous';
    else if (deltaLon < 276.5) phaseName = 'Last Quarter';
    else phaseName = 'Waning Crescent';

    return {
      elongationDeg,
      phaseAngleDeg: phaseAngle,
      illuminatedFraction,
      illuminatedPct: illuminatedFraction * 100,
      deltaLon,
      isWaxing,
      ageDays,
      brightLimbPA,
      phaseName
    };
  }

  /**
   * Approximate visual apparent magnitude for the four navigational planets (Meeus Ch. 41).
   */
  function computePlanetMagnitude(key, pl) {
    const r = pl.helio.r;
    const d = pl.distAU;
    const i = pl.phaseAngle;
    const distTerm = 5 * Math.log10(Math.max(1e-6, r * d));
    if (key === 'venus') {
      return -4.40 + distTerm + 0.0009 * i + 0.000239 * i * i - 0.00000065 * i * i * i;
    }
    if (key === 'mars') {
      return -1.52 + distTerm + 0.016 * i;
    }
    if (key === 'jupiter') {
      return -9.40 + distTerm + 0.005 * i;
    }
    if (key === 'saturn') {
      // Approximate Saturnicentric latitude of Earth B from Saturn's ecliptic longitude vs ring node (~169.5°)
      const lonSat = wrap360(atan2D(pl.helio.y, pl.helio.x));
      const sinB = sinD(26.73) * sinD(lonSat - 169.5);
      const absSinB = Math.abs(sinB);
      return -8.88 + distTerm + 0.044 * i - 2.60 * absSinB + 1.25 * absSinB * absSinB;
    }
    return 0;
  }

  /**
   * Angular elongation of a planet from the Sun + East/West (Evening/Morning) classification.
   */
  function computeSolarElongation(sun, body) {
    const cosE = Math.max(-1, Math.min(1,
      sinD(sun.dec) * sinD(body.dec)
      + cosD(sun.dec) * cosD(body.dec) * cosD(body.ra - sun.ra)
    ));
    const deg = acosD(cosE);
    const dRa = wrap180(body.ra - sun.ra);
    const side = dRa >= 0 ? 'E' : 'W';
    let visibility;
    if (deg < 12) visibility = 'Near Sun (Conjunction)';
    else if (deg > 160) visibility = 'Near Opposition (All Night)';
    else visibility = side === 'E' ? 'Evening Sky (East of Sun)' : 'Morning Sky (West of Sun)';
    return { deg, side, visibility };
  }

  /**
   * Build the SVG path string for the illuminated region of a Moon phase disk of radius `r`,
   * centered at (0, 0), with canonical bright limb facing UP (-y).
   * Rotate by `svgRotateDeg = -brightLimbPA` for exact chart orientation (N=up, E=left, W=right),
   * or by `isWaxing ? +90 : -90` for classic upright Northern-hemisphere preview.
   */
  function buildMoonLitPath(r, phaseAngleDeg) {
    const cosI = cosD(phaseAngleDeg);
    if (cosI <= -0.998) return ''; // New Moon: virtually no lit sliver
    if (cosI >= 0.998) {
      // Full Moon: complete disk
      return `M ${-r},0 A ${r},${r} 0 1,1 ${r},0 A ${r},${r} 0 1,1 ${-r},0 Z`;
    }
    const ry = Math.max(0.01, Math.abs(cosI) * r);
    // Outer semicircular bright limb from (-r,0) over TOP (0,-r) to (+r,0): clockwise (sweep=1)
    // Terminator back from (+r,0) to (-r,0):
    //   gibbous (cosI > 0) bulges DOWN (sweep=1); crescent (cosI < 0) bulges UP (sweep=0).
    const termSweep = cosI >= 0 ? 1 : 0;
    return `M ${-r.toFixed(3)},0 A ${r.toFixed(3)},${r.toFixed(3)} 0 0,1 ${r.toFixed(3)},0 A ${r.toFixed(3)},${ry.toFixed(3)} 0 0,${termSweep} ${-r.toFixed(3)},0 Z`;
  }

  /**
   * Render a standalone SVG Moon phase icon (for Inspector / Solar System cards).
   * mode: 'upright' (waxing right, waning left) | 'sky' (exact bright-limb P.A. chi on star chart).
   */
  function renderMoonPhaseSvg(phase, sizePx = 48, mode = 'upright') {
    const r = 18;
    const litPath = buildMoonLitPath(r, phase.phaseAngleDeg);
    const rot = mode === 'sky'
      ? -phase.brightLimbPA
      : (phase.isWaxing ? 90 : -90);
    return `
      <svg class="moon-phase-svg" width="${sizePx}" height="${sizePx}" viewBox="-22 -22 44 44" aria-label="${phase.phaseName} (${phase.illuminatedPct.toFixed(0)}% illuminated)">
        <circle cx="0" cy="0" r="${r}" class="mp-dark" />
        <g transform="rotate(${rot.toFixed(2)})">
          ${litPath ? `<path d="${litPath}" class="mp-lit" />` : ''}
        </g>
        <circle cx="0" cy="0" r="${r}" class="mp-rim" />
      </svg>
    `;
  }

  /**
   * Sample the Ecliptic curve monotonically across u = 0..360° from any left-edge SHA,
   * so circular horizontal chart rotation produces a continuous unbroken polyline.
   */
  function computeEclipticCurve(epsDeg, leftSha = 0, stepDeg = 2) {
    const pts = [];
    for (let u = 0; u <= 360; u += stepDeg) {
      const sha = wrap360(leftSha + u);
      const dec = atan2D(-tanD(epsDeg) * sinD(sha), 1);
      pts.push({ u, sha, dec });
    }
    return pts;
  }

  /**
   * Sample the Observer Horizon curve (Hc = 0°) monotonically across u = 0..360° from any left-edge SHA.
   */
  function computeHorizonCurve(latDeg, lhaAries, leftSha = 0, stepDeg = 2) {
    const pts = [];
    if (Math.abs(latDeg) <= 0.15) return pts;
    for (let u = 0; u <= 360; u += stepDeg) {
      const sha = wrap360(leftSha + u);
      const lha = wrap360(lhaAries + sha);
      const dec = atan2D(-cosD(latDeg) * cosD(lha), sinD(latDeg));
      pts.push({ u, sha, dec });
    }
    return pts;
  }

  /**
   * Compute a complete astronomical sky snapshot for a UTC date/time using CelNav.Ephemeris.
   */
  function computeSkySnapshot(utcYear, utcMonth, utcDay, utcH = 0, utcM = 0, utcS = 0, observer = null) {
    const jdUT = Eph.julianDate(utcYear, utcMonth, utcDay, utcH, utcM, utcS);
    const dT = Eph.deltaT(utcYear, utcMonth);
    const jde = jdUT + dT / 86400;
    const st = Eph.siderealTime(jdUT, jde);
    const ghaAries = st.gast;
    const eps = st.nut.eps;

    // 1. Sun
    const sunRaw = Eph.sunPosition(jde);
    const sun = {
      id: 'sun',
      kind: 'sun',
      name: 'Sun',
      glyph: '☉',
      ra: sunRaw.ra,
      sha: wrap360(360 - sunRaw.ra),
      gha: wrap360(ghaAries - sunRaw.ra),
      dec: sunRaw.dec,
      sd: sunRaw.sd,
      hp: sunRaw.hp,
      distAU: sunRaw.R,
      lambda: sunRaw.lambda,
      mag: -26.7,
      raw: sunRaw
    };

    // 2. Moon + exact phase geometry
    const moonRaw = Eph.moonPosition(jde);
    const moonPhase = computeLunarPhase(sunRaw, moonRaw);
    const moon = {
      id: 'moon',
      kind: 'moon',
      name: 'Moon',
      glyph: '☾',
      ra: moonRaw.ra,
      sha: wrap360(360 - moonRaw.ra),
      gha: wrap360(ghaAries - moonRaw.ra),
      dec: moonRaw.dec,
      sd: moonRaw.sd,
      hp: moonRaw.hp,
      distKm: moonRaw.distKm,
      distAU: moonRaw.distAU,
      lambda: moonRaw.lambdaApp,
      beta: moonRaw.beta,
      phase: moonPhase,
      raw: moonRaw
    };

    // 3. Four Navigational Planets: Venus, Mars, Jupiter, Saturn
    const planets = PLANET_META.map((meta) => {
      const plRaw = Eph.planetPosition(meta.key, jde);
      const mag = computePlanetMagnitude(meta.key, plRaw);
      const elong = computeSolarElongation(sunRaw, plRaw);
      return {
        id: meta.key,
        kind: 'planet',
        key: meta.key,
        name: meta.name,
        glyph: meta.glyph,
        color: meta.color,
        colorNight: meta.colorNight,
        ra: plRaw.ra,
        sha: wrap360(360 - plRaw.ra),
        gha: wrap360(ghaAries - plRaw.ra),
        dec: plRaw.dec,
        hp: plRaw.hp,
        distAU: plRaw.distAU,
        helioAU: plRaw.helio.r,
        phaseAngle: plRaw.phaseAngle,
        illuminatedPct: ((1 + cosD(plRaw.phaseAngle)) / 2) * 100,
        mag,
        elongation: elong,
        raw: plRaw
      };
    });

    // 4. All 57 Navigational Stars + Polaris (exact proper motion + precession + nutation + aberration)
    const stars = (CelNav.STARS || []).map((s) => {
      const pos = Eph.starPosition(s, jde);
      return {
        id: `star:${s.name}`,
        nodeKey: `nav:${s.no}`,
        kind: 'star',
        no: s.no,
        name: s.name,
        bayer: s.bayer,
        constellation: s.constellation || '',
        mag: s.mag,
        magLabel: s.magLabel || s.mag.toFixed(1),
        magTier: s.magTier || (s.mag < 1.5 ? 1 : s.mag < 2.4 ? 2 : 3),
        pub249: !!s.pub249,
        ra: pos.ra,
        sha: pos.sha,
        gha: wrap360(ghaAries + pos.sha),
        dec: pos.dec,
        star: s,
        raw: pos
      };
    });

    // 5. Companion constellation stars (precessed J2000 -> epoch JDE for rigid constellation geometry)
    const compData = (CelNav.StarChartData && CelNav.StarChartData.COMPANION_STARS) || {};
    const companions = {};
    for (const [key, c] of Object.entries(compData)) {
      const prec = Eph.precessEquatorialJ2000(c.raDeg, c.decDeg, jde);
      companions[key] = {
        id: key,
        ra: prec.ra,
        sha: wrap360(360 - prec.ra),
        dec: prec.dec,
        mag: c.mag,
        tier: c.tier,
        label: c.label || '',
        dx: c.dx || 0,
        dy: c.dy || 0,
        anchor: c.anchor || 'start'
      };
    }

    // Node lookup table for stick figures
    const nodes = {};
    for (const stObj of stars) nodes[stObj.nodeKey] = stObj;
    for (const [k, cObj] of Object.entries(companions)) nodes[k] = cObj;

    // 6. Ecliptic polyline for true obliquity of date: tan(dec) = tan(eps) * sin(RA) = -tan(eps) * sin(SHA)
    const ecliptic = computeEclipticCurve(eps, 0, 2);

    // 7. Greenwich Meridian SHA (where GHA = 0° => SHA = wrap360(-GHA Aries))
    const greenwichMeridianSha = wrap360(-ghaAries);

    // 8. Optional Observer Zenith, Local Meridian, Horizon curve & Hc/Zn for every body
    let obsInfo = null;
    if (observer && Number.isFinite(observer.latDeg) && Number.isFinite(observer.lonEastDeg)) {
      const lat = Math.max(-89.9, Math.min(89.9, observer.latDeg));
      const lonE = observer.lonEastDeg;
      const lhaAries = wrap360(ghaAries + lonE);
      const zenithSha = wrap360(-lhaAries);
      const horizon = computeHorizonCurve(lat, lhaAries, 0, 2);
      const addAltAz = (b) => {
        if (!SR) return;
        const lha = wrap360(lhaAries + b.sha);
        const sol = SR.solvePZX(lat, b.dec, lha);
        b.lha = lha;
        b.hcDeg = sol.hcDeg;
        b.znDeg = sol.znDeg;
        b.aboveHorizon = sol.hcDeg >= 0;
      };
      addAltAz(sun);
      addAltAz(moon);
      planets.forEach(addAltAz);
      stars.forEach(addAltAz);

      obsInfo = {
        latDeg: lat,
        lonEastDeg: lonE,
        lhaAries,
        zenithSha,
        zenithDec: lat,
        horizon
      };
    }

    return {
      utc: { year: utcYear, month: utcMonth, day: utcDay, h: utcH, m: utcM, s: utcS },
      jdUT,
      jde,
      deltaT: dT,
      gmst: st.gmst,
      ghaAries,
      obliquityDeg: eps,
      greenwichMeridianSha,
      sun,
      moon,
      planets,
      stars,
      companions,
      nodes,
      ecliptic,
      observer: obsInfo
    };
  }

  const CHART_FRAME_DEFAULTS = {
    worldW: 1440,
    worldH: 828,
    baseMargin: { left: 64, right: 56, top: 40, bottom: 88 },
    compactMargin: { left: 46, right: 46, top: 26, bottom: 24 },
    marginTransitionSpan: 0.25,
    marginaliaFadeSpan: 0.09
  };

  /**
   * Compute dynamic SVG chart frame geometry for a given viewport container size (vpW x vpH)
   * and uniform camera zoom factor.
   *
   * - At zoom = 1.0 (or when opts.dynamic is false), returns the exact canonical USNO plate
   *   (1440 x 828 sky, 1560 x 956 SVG) with full marginalia.
   * - When opts.dynamic is true (mobile full-screen viewport) and zoom > 1.0:
   *   1. Fades out outer marginalia (axis titles, RA formula, magnitude scale) and tightens
   *      frame margins smoothly to compact edge rulers.
   *   2. Expands the inner sky viewport isotropically into any extra screen width or height
   *      up to filling 100% of (vpW x vpH), while keeping screen pixels/SVG-unit constant
   *      so horizontal and vertical zoom factors stay identically equal (zero distortion).
   */
  function computeChartFrame(vpW, vpH, zoom, opts = {}) {
    const cfg = CHART_FRAME_DEFAULTS;
    const bm = cfg.baseMargin;
    const cm = cfg.compactMargin;
    const worldW = cfg.worldW;
    const worldH = cfg.worldH;
    const baseSvgW = bm.left + worldW + bm.right;
    const baseSvgH = bm.top + worldH + bm.bottom;

    if (!opts.dynamic || !Number.isFinite(vpW) || !Number.isFinite(vpH) || vpW < 20 || vpH < 20) {
      return {
        ml: bm.left,
        mr: bm.right,
        mt: bm.top,
        mb: bm.bottom,
        skyW: worldW,
        skyH: worldH,
        svgW: baseSvgW,
        svgH: baseSvgH,
        maxSkyW: worldW,
        maxSkyH: worldH,
        fillZoom: 1.0,
        marginT: 0,
        marginaliaOpacity: 1
      };
    }

    const z = Math.max(1.0, Number.isFinite(zoom) ? zoom : 1.0);
    const marginT = Math.max(0, Math.min(1, (z - 1.0) / cfg.marginTransitionSpan));
    const marginaliaOpacity = Math.max(0, Math.min(1, 1 - (z - 1.0) / cfg.marginaliaFadeSpan));

    const ml = bm.left   + (cm.left   - bm.left)   * marginT;
    const mr = bm.right  + (cm.right  - bm.right)  * marginT;
    const mt = bm.top    + (cm.top    - bm.top)    * marginT;
    const mb = bm.bottom + (cm.bottom - bm.bottom) * marginT;

    const baseScale = Math.min(vpW / baseSvgW, vpH / baseSvgH);
    const fullSvgW = vpW / baseScale;
    const fullSvgH = vpH / baseScale;

    const maxSkyW = Math.max(worldW, fullSvgW - ml - mr);
    const maxSkyH = Math.max(worldH, fullSvgH - mt - mb);

    const skyW = Math.min(maxSkyW, worldW * z);
    const skyH = Math.min(maxSkyH, worldH * z);
    const svgW = ml + skyW + mr;
    const svgH = mt + skyH + mb;

    const compactMaxSkyW = Math.max(worldW, fullSvgW - cm.left - cm.right);
    const compactMaxSkyH = Math.max(worldH, fullSvgH - cm.top - cm.bottom);
    const fillZoom = Math.max(compactMaxSkyW / worldW, compactMaxSkyH / worldH);

    return {
      ml,
      mr,
      mt,
      mb,
      skyW,
      skyH,
      svgW,
      svgH,
      maxSkyW,
      maxSkyH,
      fillZoom,
      marginT,
      marginaliaOpacity
    };
  }

  CelNav.StarChartEngine = {
    SYNODIC_MONTH_DAYS,
    PLANET_META,
    CHART_FRAME_DEFAULTS,
    computeChartFrame,
    computeLunarPhase,
    computePlanetMagnitude,
    computeSolarElongation,
    buildMoonLitPath,
    renderMoonPhaseSvg,
    computeEclipticCurve,
    computeHorizonCurve,
    computeSkySnapshot
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
