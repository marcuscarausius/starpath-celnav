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
  const Cor = CelNav.Corrections;
  const SR = CelNav.SightReduction;
  const { sinD, cosD, tanD, asinD, acosD, atan2D, wrap360, wrap180, roundTo } = M;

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

  /**
   * Convert horizontal (altitude h, true azimuth Zn) at an observer (latDeg, lhaAries)
   * back into equatorial celestial chart coordinates (sha, dec).
   * Inverse of SightReduction.solvePZX!
   */
  function altAzToEquatorial(latDeg, lhaAries, altDeg, znDeg) {
    const sinDec = Math.max(-1, Math.min(1,
      sinD(latDeg) * sinD(altDeg) + cosD(latDeg) * cosD(altDeg) * cosD(znDeg)
    ));
    const dec = asinD(sinDec);
    const lha = wrap360(atan2D(
      -sinD(znDeg) * cosD(altDeg),
      cosD(latDeg) * sinD(altDeg) - sinD(latDeg) * cosD(altDeg) * cosD(znDeg)
    ));
    const sha = wrap360(lha - lhaAries);
    return { sha, dec, lha };
  }

  /**
   * Trace the exact spherical vertical circle (constant true azimuth Zn) from the
   * horizon (alt = 0°) to a body's altitude (alt = hcDeg) for visual altitude indication.
   */
  function computeVerticalArc(latDeg, lhaAries, znDeg, hcDeg, leftSha = 0, steps = 32) {
    const n = Math.max(4, steps);
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const altDeg = (hcDeg * i) / n;
      const eq = altAzToEquatorial(latDeg, lhaAries, altDeg, znDeg);
      pts.push({
        altDeg,
        sha: eq.sha,
        dec: eq.dec,
        u: wrap360(eq.sha - leftSha)
      });
    }
    const ticks = [];
    if (Math.abs(hcDeg) >= 15) {
      const step = Math.abs(hcDeg) >= 50 ? 15 : 10;
      const sign = hcDeg >= 0 ? 1 : -1;
      for (let a = step; a < Math.abs(hcDeg) - 3; a += step) {
        const alt = sign * a;
        const eq = altAzToEquatorial(latDeg, lhaAries, alt, znDeg);
        ticks.push({ altDeg: alt, sha: eq.sha, dec: eq.dec, u: wrap360(eq.sha - leftSha) });
      }
    }
    const mid = pts[Math.floor(pts.length / 2)];
    return {
      pts,
      ticks,
      foot: pts[0],
      top: pts[pts.length - 1],
      mid
    };
  }

  /**
   * Trace the exact spherical great-circle arc (SLERP) between two celestial bodies
   * given by (sha1, dec1) and (sha2, dec2).
   */
  function computeGreatCircleArc(sha1, dec1, sha2, dec2, leftSha = 0, steps = 48) {
    const toVec = (sha, dec) => {
      const ra = wrap360(360 - sha);
      const cd = cosD(dec);
      return [cd * cosD(ra), cd * sinD(ra), sinD(dec)];
    };
    const v1 = toVec(sha1, dec1);
    const v2 = toVec(sha2, dec2);
    const dot = Math.max(-1, Math.min(1, v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]));
    const omegaRad = Math.acos(dot);
    const distDeg = omegaRad * M.RAD;
    const sinOm = Math.sin(omegaRad);
    const n = Math.max(8, steps);
    const pts = [];

    for (let i = 0; i <= n; i++) {
      const f = i / n;
      let x, y, z;
      if (sinOm < 1e-7) {
        x = v1[0] * (1 - f) + v2[0] * f;
        y = v1[1] * (1 - f) + v2[1] * f;
        z = v1[2] * (1 - f) + v2[2] * f;
      } else {
        const a = Math.sin((1 - f) * omegaRad) / sinOm;
        const b = Math.sin(f * omegaRad) / sinOm;
        x = a * v1[0] + b * v2[0];
        y = a * v1[1] + b * v2[1];
        z = a * v1[2] + b * v2[2];
      }
      const norm = Math.hypot(x, y, z) || 1;
      const dec = asinD(Math.max(-1, Math.min(1, z / norm)));
      const ra = wrap360(atan2D(y / norm, x / norm));
      const sha = wrap360(360 - ra);
      pts.push({ sha, dec, u: wrap360(sha - leftSha), frac: f });
    }
    return {
      distDeg,
      pts,
      mid: pts[Math.floor(pts.length / 2)]
    };
  }

  /**
   * Determine automatically whether the Moon's illuminated limb faces 'near' (toward)
   * or 'far' (away from) a chosen companion body using the exact bright-limb P.A. chi.
   */
  function computeAutoMoonDistLimb(moon, other, sun) {
    if (!moon || !other) return 'near';
    if (other.kind === 'sun' || other.id === 'sun') return 'near';
    const chi = moon.phase && Number.isFinite(moon.phase.brightLimbPA)
      ? moon.phase.brightLimbPA
      : (sun ? wrap360(atan2D(
        cosD(sun.dec) * sinD(sun.ra - moon.ra),
        sinD(sun.dec) * cosD(moon.dec) - cosD(sun.dec) * sinD(moon.dec) * cosD(sun.ra - moon.ra)
      )) : 0);
    const psi = wrap360(atan2D(
      cosD(other.dec) * sinD(other.ra - moon.ra),
      sinD(other.dec) * cosD(moon.dec) - cosD(other.dec) * sinD(moon.dec) * cosD(other.ra - moon.ra)
    ));
    return cosD(psi - chi) >= 0 ? 'near' : 'far';
  }

  /**
   * Exact inverse sextant altitude synthesizer ("Pretend Sextant Measurement" -> Form 104).
   * Inverts Form 104's Dip, Index Error, Bennett Refraction (T/P), Parallax & Semi-Diameter
   * from true UTC, observer Lat/Lon, and Watch Error to predict exact Apparent Altitude Ha
   * and raw Sextant Reading Hs.
   */
  function synthesizeAltitudeSight(opts) {
    const CorMod = CelNav.Corrections || Cor;
    const {
      bodyId = 'sun-ll',
      utc, // { year, month, day, h, m, s }
      latDeg,
      lonEastDeg,
      heVal = 10,
      heUnit = 'ft',
      icMin = 0,          // signed: + off the arc, - on the arc
      watchErrSec = 0,    // signed: + watch slow (+S), - watch fast (-F)
      zdHours = null,     // optional; defaults to standard nautical zone Math.round(-lonEastDeg / 15)
      tempC = 10,
      pressureMb = 1010,
      locationLabel = ''
    } = opts;

    const alm = Eph.getAlmanacData(bodyId, utc.year, utc.month, utc.day, utc.h, utc.m, utc.s);
    const lhaTrue = wrap360(alm.ghaExact + lonEastDeg);
    const pzx = SR.solvePZX(latDeg, alm.decExact, lhaTrue);
    const hcDeg = pzx.hcDeg;
    const znDeg = pzx.znDeg;

    const evalForward = (haTest) => CorMod.computeAltitudeCorrections({
      kind: alm.kind,
      bodyId: alm.bodyId,
      limb: alm.limb,
      haDeg: haTest,
      utcMonth: utc.month,
      hpMin: alm.hpMin,
      sdMin: alm.sdMin,
      tempC,
      pressureMb,
      useSeasonalSunSD: false
    });

    // Invert Ho = Ha + totalCorr(Ha) cleanly even down to grazing horizon altitudes
    let haDeg = Math.max(-0.5, hcDeg);
    let altCorr = evalForward(haDeg);
    if (hcDeg > -1.3) {
      for (let i = 0; i < 12; i++) {
        altCorr = evalForward(Math.max(-0.5, haDeg));
        const err = altCorr.hoDeg - hcDeg;
        if (Math.abs(err) < 1e-10) break;
        const damp = haDeg < 2.5 ? 0.65 : 1.0;
        haDeg = Math.max(-0.5, Math.min(90, haDeg - damp * err));
      }
      altCorr = evalForward(Math.max(-0.5, haDeg));
      // Fallback bisection if grazing horizon did not hit tight tolerance
      if (Math.abs(altCorr.hoDeg - hcDeg) > 1e-6 && hcDeg >= -1.0) {
        let lo = -0.5;
        let hi = Math.min(90, hcDeg + 1.2);
        for (let i = 0; i < 40; i++) {
          const mid = 0.5 * (lo + hi);
          if (evalForward(mid).hoDeg < hcDeg) lo = mid;
          else hi = mid;
        }
        haDeg = 0.5 * (lo + hi);
        altCorr = evalForward(haDeg);
      }
    }

    const dip = CorMod.computeDip(heVal, heUnit);
    // Forward Box 1: Ha = Hs + IC - Dip  =>  Inverse: Hs = Ha + Dip - IC
    const hsDeg = haDeg + (dip.dipArcmin - icMin) / 60;

    // Watch Time from exact UTC, ZD (West positive), and Watch Error (Slow positive: UTC = WT + WE + ZD)
    const zd = Number.isFinite(zdHours) ? Math.round(zdHours) : Math.max(-12, Math.min(12, Math.round(-lonEastDeg / 15)));
    const utcMs = Date.UTC(utc.year, utc.month - 1, utc.day, utc.h, utc.m, utc.s);
    const watchMs = utcMs - zd * 3600000 - watchErrSec * 1000;
    const wDt = new Date(watchMs);
    const localDate = `${wDt.getUTCFullYear()}-${M.pad2(wDt.getUTCMonth() + 1)}-${M.pad2(wDt.getUTCDate())}`;
    const wtH = wDt.getUTCHours();
    const wtM = wDt.getUTCMinutes();
    const wtS = wDt.getUTCSeconds();

    const weAbs = Math.abs(Math.round(watchErrSec));
    const weSign = watchErrSec < 0 ? -1 : 1;
    const weM = Math.floor(weAbs / 60);
    const weS = weAbs % 60;

    const hsClamped = Math.max(0, hsDeg);
    const hsDM = M.degToDM(hsClamped, 1);
    const haDM = M.degToDM(Math.max(0, haDeg), 1);

    const params = new URLSearchParams({
      source: 'starchart',
      date: localDate,
      wtH: String(wtH),
      wtM: String(wtM),
      wtS: String(wtS),
      weSign: String(weSign),
      weM: String(weM),
      weS: String(weS),
      zd: String(zd),
      body: alm.bodyId,
      lat: latDeg.toFixed(5),
      lon: lonEastDeg.toFixed(5),
      he: String(roundTo(heVal, 2)),
      heU: heUnit,
      hs: hsClamped.toFixed(5),
      ic: roundTo(icMin, 2).toFixed(2),
      t: String(roundTo(tempC, 1)),
      p: String(roundTo(pressureMb, 1))
    });
    if (locationLabel) params.set('loc', locationLabel);

    return {
      bodyId: alm.bodyId,
      bodyLabel: alm.label,
      kind: alm.kind,
      limb: alm.limb,
      utc,
      latDeg,
      lonEastDeg,
      hcDeg,
      znDeg,
      haDeg,
      hsDeg,
      hsDM,
      haDM,
      dip,
      icMin,
      altCorr,
      refractionMin: altCorr.components.refraction || 0,
      parallaxMin: altCorr.components.parallax || altCorr.components.paCenter || 0,
      sdMin: altCorr.components.sd || (altCorr.components.sdSign ? altCorr.components.sdSign * (altCorr.components.sdAug || 0) : 0),
      totalAltCorrMin: altCorr.totalCorrMin,
      aboveGeomHorizon: hcDeg >= 0,
      aboveAppHorizon: haDeg >= 0 && hsDeg >= 0,
      isLowAltitude: hcDeg >= 0 && hcDeg < 5,
      watch: { localDate, wtH, wtM, wtS, zdHours: zd, watchErrSec, weSign, weM, weS },
      form104Url: `index.html?${params.toString()}`
    };
  }

  /**
   * Exact inverse Lunar Distance sextant synthesizer ("Pretend Lunar Sight" -> Stark Lunar Lab).
   * Inverts Stark's Tables 1–6 (Wrong-Way Parallax/Refraction, spherical cosines Da,
   * Moon augmented SD, Sun orbital SD, Table 6 low-altitude oblique contraction, Dip, IC & IE)
   * from true UTC & observer position to predict raw sextant readings Ds, Hs_Moon, and Hs_Other.
   */
  function synthesizeLunarDistanceSight(opts) {
    const LE = CelNav.LunarEngine;
    const CorMod = CelNav.Corrections || Cor;
    if (!LE) return null;

    const {
      otherBodyId = 'sun',
      utc, // { year, month, day, h, m, s }
      latDeg,
      lonEastDeg,
      heVal = 10,
      heUnit = 'ft',
      icMin = 0,
      instErrMin = 0,
      watchErrSec = 0, // + watch slow (+S), - watch fast (-F) => Watch GMT = True UTC - watchErrSec
      moonAltLimb = 'LL',
      otherAltLimb = 'LL',
      moonDistLimb = 'auto', // 'auto' | 'near' | 'far'
      tempC = 10,
      pressureMb = 1010,
      locationLabel = ''
    } = opts;

    const dT = Eph.deltaT(utc.year, utc.month);
    const jdTrue = Eph.julianDate(utc.year, utc.month, utc.day, utc.h, utc.m, utc.s);
    const moon = LE.getBodyAtJD('moon', jdTrue, dT);
    const other = LE.getBodyAtJD(otherBodyId, jdTrue, dT);
    const sunRaw = Eph.sunPosition(jdTrue + dT / 86400);
    const resolvedDistLimb = moonDistLimb === 'auto'
      ? computeAutoMoonDistLimb({ ra: moon.ra, dec: moon.dec }, { kind: other.kind, ra: other.ra, dec: other.dec }, sunRaw)
      : moonDistLimb;

    // True geocentric altitudes & azimuths
    const pzxM = SR.solvePZX(latDeg, moon.dec, wrap360(moon.gha + lonEastDeg));
    const pzxO = SR.solvePZX(latDeg, other.dec, wrap360(other.gha + lonEastDeg));
    const trueDistDeg = LE.exactAngularDistance(moon.gha, moon.dec, other.gha, other.dec);

    // Lunar distance rate of change (arcmin/hr) via symmetric ±30m central difference
    const mMinus = LE.getBodyAtJD('moon', jdTrue - 0.5 / 24, dT);
    const oMinus = LE.getBodyAtJD(otherBodyId, jdTrue - 0.5 / 24, dT);
    const mPlus = LE.getBodyAtJD('moon', jdTrue + 0.5 / 24, dT);
    const oPlus = LE.getBodyAtJD(otherBodyId, jdTrue + 0.5 / 24, dT);
    const dMinus = LE.exactAngularDistance(mMinus.gha, mMinus.dec, oMinus.gha, oMinus.dec);
    const dPlus = LE.exactAngularDistance(mPlus.gha, mPlus.dec, oPlus.gha, oPlus.dec);
    const signedRateMinPerHr = (dPlus - dMinus) * 60;
    const rateMinPerHr = Math.abs(signedRateMinPerHr);
    const secPerTenthArcmin = rateMinPerHr > 0.1 ? (3600 / (rateMinPerHr * 10)) : 999;

    // Invert geocentric Hc -> apparent center altitudes Ma, Sa (Stark Wrong-Way)
    const wwM = LE.computeWrongWay({ kind: 'moon', hcDeg: pzxM.hcDeg, hpMin: moon.hp, tempC, pressureMb });
    const wwO = LE.computeWrongWay({ kind: other.kind, hcDeg: pzxO.hcDeg, hpMin: other.hp, tempC, pressureMb });
    const maDeg = wwM.appAltDeg;
    const saDeg = wwO.appAltDeg;

    // Exact apparent center-to-center distance Da using invariant azimuth difference dZ
    const dZ = Math.abs(wrap180(pzxM.znDeg - pzxO.znDeg));
    const cosDa = Math.max(-1, Math.min(1, sinD(maDeg) * sinD(saDeg) + cosD(maDeg) * cosD(saDeg) * cosD(dZ)));
    const daDeg = acosD(cosDa);

    // Exact limb corrections (Stark Tables 4, 5, 6) to invert Da -> raw sextant Ds
    const t4 = LE.computeMoonAugSD(Math.max(0.5, maDeg), moon.hp, tempC, pressureMb);
    const t5SunSD = other.kind === 'sun' ? other.sd : 0;
    const t6M = LE.computeObliqueContraction(Math.max(0.5, maDeg), Math.max(0.5, saDeg), daDeg, t4.sdAug, tempC, pressureMb);
    const t6O = other.kind === 'sun'
      ? LE.computeObliqueContraction(Math.max(0.5, saDeg), Math.max(0.5, maDeg), daDeg, t5SunSD, tempC, pressureMb)
      : { contractionMin: 0, active: false };
    const t6TotalMin = t6M.contractionMin + t6O.contractionMin;
    const netSdMin = Math.max(0, t4.sdAug + t5SunSD - t6TotalMin);
    const limbSign = resolvedDistLimb === 'far' ? -1 : 1;
    // Forward Stark Page 1: Da = Ds + IC + IE + limbSign * netSdMin
    const dsDeg = daDeg - (icMin + instErrMin + limbSign * netSdMin) / 60;

    // Invert Ma, Sa -> measured sextant limb altitudes Hs_Moon, Hs_Other (Table 1)
    const dip = CorMod.computeDip(heVal, heUnit);
    const sdMoonAlt = (moonAltLimb === 'UL' ? -1 : 1) * t4.sdAug;
    const effOtherAltLimb = other.kind === 'sun' ? otherAltLimb : 'center';
    const sdOtherAlt = other.kind === 'sun' ? ((effOtherAltLimb === 'UL' ? -1 : 1) * other.sd) : 0;
    const hsMoonDeg = maDeg - (icMin - dip.dipArcmin + sdMoonAlt) / 60;
    const hsOtherDeg = saDeg - (icMin - dip.dipArcmin + sdOtherAlt) / 60;

    // Watch GMT = True UTC - watchErrSec
    const utcMs = Date.UTC(utc.year, utc.month - 1, utc.day, utc.h, utc.m, utc.s);
    const watchMs = utcMs - watchErrSec * 1000;
    const wDt = new Date(watchMs);
    const watchDate = `${wDt.getUTCFullYear()}-${M.pad2(wDt.getUTCMonth() + 1)}-${M.pad2(wDt.getUTCDate())}`;
    const watchH = wDt.getUTCHours();
    const watchM = wDt.getUTCMinutes();
    const watchS = wDt.getUTCSeconds();

    // Page 3 bracketed altitudes (-4m and +5m around Watch GMT)
    const hsMoonAtOffset = (dtSec) => {
      const jd = jdTrue + dtSec / 86400;
      const mP = LE.getBodyAtJD('moon', jd, dT);
      const pzx = SR.solvePZX(latDeg, mP.dec, wrap360(mP.gha + lonEastDeg));
      const ww = LE.computeWrongWay({ kind: 'moon', hcDeg: pzx.hcDeg, hpMin: mP.hp, tempC, pressureMb });
      const sdA = (moonAltLimb === 'UL' ? -1 : 1) * LE.computeMoonAugSD(Math.max(0.5, ww.appAltDeg), mP.hp, tempC, pressureMb).sdAug;
      return Math.max(0, ww.appAltDeg - (icMin - dip.dipArcmin + sdA) / 60);
    };
    const dt1 = new Date(watchMs - 240000);
    const dt2 = new Date(watchMs + 300000);
    const h1Deg = hsMoonAtOffset(-240);
    const h2Deg = hsMoonAtOffset(300);

    const bothAboveHorizon = pzxM.hcDeg >= 0 && pzxO.hcDeg >= 0;
    const bothSightable = hsMoonDeg >= 0 && hsOtherDeg >= 0 && dsDeg > 0 && dsDeg < 180;
    const altSource = bothSightable ? 'measured' : 'computed';

    const params = new URLSearchParams({
      source: 'starchart',
      date: watchDate,
      wH: String(watchH),
      wM: String(watchM),
      wS: String(watchS),
      other: otherBodyId,
      altSrc: altSource,
      lat: latDeg.toFixed(5),
      lon: lonEastDeg.toFixed(5),
      he: String(roundTo(heVal, 2)),
      heU: heUnit,
      ic: roundTo(icMin, 2).toFixed(2),
      ie: roundTo(instErrMin, 2).toFixed(2),
      mLimb: moonAltLimb,
      oLimb: effOtherAltLimb,
      dLimb: resolvedDistLimb,
      hsM: Math.max(0, hsMoonDeg).toFixed(5),
      hsO: Math.max(0, hsOtherDeg).toFixed(5),
      ds: Math.max(0, dsDeg).toFixed(5),
      t: String(roundTo(tempC, 1)),
      p: String(roundTo(pressureMb, 1)),
      weSec: String(Math.round(watchErrSec)),
      t1H: String(dt1.getUTCHours()), t1M: String(dt1.getUTCMinutes()), t1S: String(dt1.getUTCSeconds()),
      h1: h1Deg.toFixed(5),
      t2H: String(dt2.getUTCHours()), t2M: String(dt2.getUTCMinutes()), t2S: String(dt2.getUTCSeconds()),
      h2: h2Deg.toFixed(5)
    });
    if (locationLabel) params.set('loc', locationLabel);

    return {
      otherBodyId,
      otherLabel: other.label,
      otherKind: other.kind,
      utc,
      latDeg,
      lonEastDeg,
      moonHcDeg: pzxM.hcDeg,
      moonZnDeg: pzxM.znDeg,
      otherHcDeg: pzxO.hcDeg,
      otherZnDeg: pzxO.znDeg,
      maDeg,
      saDeg,
      hsMoonDeg,
      hsOtherDeg,
      trueDistDeg,
      daDeg,
      dsDeg,
      signedRateMinPerHr,
      rateMinPerHr,
      secPerTenthArcmin,
      resolvedDistLimb,
      moonAltLimb,
      otherAltLimb: effOtherAltLimb,
      dip,
      icMin,
      instErrMin,
      t4,
      t5SunSD,
      t6TotalMin,
      netSdMin,
      bothAboveHorizon,
      bothSightable,
      watch: { watchDate, watchH, watchM, watchS, watchErrSec },
      lunarUrl: `lunar.html?${params.toString()}`
    };
  }

  /**
   * Rank the best visible companion bodies for a Lunar Distance sight at the current sky snapshot.
   * Prefers bodies above the horizon, 18°–125° from the Moon, close to the Moon's orbital plane
   * (fast hourly lunar distance rate), and bright enough for easy sextant acquisition.
   */
  function rankLunarCandidates(snapshot, maxCount = 5) {
    if (!snapshot || !snapshot.moon) return [];
    const moon = snapshot.moon;
    const LE = CelNav.LunarEngine;
    const candidates = [
      snapshot.sun,
      ...snapshot.planets,
      ...snapshot.stars.filter((s) => s.mag <= 1.85 && s.no > 0)
    ];

    const scored = [];
    for (const b of candidates) {
      if (!b || b.id === 'moon') continue;
      // Compute exact geocentric angular separation D
      const cosDVal = Math.max(-1, Math.min(1,
        sinD(moon.dec) * sinD(b.dec) + cosD(moon.dec) * cosD(b.dec) * cosD(moon.ra - b.ra)
      ));
      const distDeg = acosD(cosDVal);
      if (distDeg < 14 || distDeg > 130) continue;

      const above = snapshot.observer ? (b.aboveHorizon !== false) : true;
      const alt = Number.isFinite(b.hcDeg) ? b.hcDeg : 30;

      // Approximate alignment with Moon's motion (ecliptic ~23.4°; bodies near ecliptic give faster dD/dt!)
      let rateEst = 25;
      if (LE) {
        const mNext = LE.getBodyAtJD('moon', snapshot.jdUT + 0.5 / 24, snapshot.deltaT);
        const oNext = LE.getBodyAtJD(b.id, snapshot.jdUT + 0.5 / 24, snapshot.deltaT);
        const dNext = LE.exactAngularDistance(mNext.gha, mNext.dec, oNext.gha, oNext.dec);
        rateEst = Math.abs(dNext - distDeg) * 120;
      }

      const brightBonus = b.kind === 'sun' ? 14 : b.kind === 'planet' ? 10 : Math.max(0, 6 - b.mag * 2);
      const visBonus = above ? (alt >= 8 ? 40 : 20) : -60;
      const rangeBonus = (distDeg >= 25 && distDeg <= 115) ? 10 : 0;
      const score = visBonus + rateEst + brightBonus + rangeBonus;
      scored.push({
        id: b.id,
        name: b.name,
        kind: b.kind,
        glyph: b.glyph || '★',
        distDeg,
        rateMinPerHr: rateEst,
        aboveHorizon: above,
        hcDeg: b.hcDeg,
        score
      });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, maxCount);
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
    altAzToEquatorial,
    computeVerticalArc,
    computeGreatCircleArc,
    computeAutoMoonDistLimb,
    synthesizeAltitudeSight,
    synthesizeLunarDistanceSight,
    rankLunarCandidates,
    computeSkySnapshot
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
