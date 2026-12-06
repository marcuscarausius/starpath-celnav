/**
 * diagrams.js — Interactive SVG visualizations:
 *  1. Universal Mercator Plotting Sheet (AP, DR, Zn bearing line, Intercept a T/A, LOP,
 *     optional Direct-DR LOP comparison, optional exact Circle of Equal Altitude, & Multi-Sight Fix Log!)
 *  2. 3D Orthographic Celestial Sphere & PZX Navigation Triangle (interactive drag-to-rotate!)
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const { sinD, cosD, asinD, atan2D, wrap360 } = M;

  /**
   * Render an interactive SVG Universal Plotting Sheet.
   */
  function renderPlottingSheet(opts) {
    const {
      drLat, drLon,
      apLat, apLon,
      zn, interceptNM, interceptDir, // active sight from AP
      bodyLabel,
      tableMode,
      hoDeg,
      gpLat, gpLon,
      drDirect,         // { zn, interceptNM, interceptDir, hcDeg }
      showDRDirect = true,
      showCircleArc = false,
      savedSights = [], // array of { id, label, apLat, apLon, zn, signedInterceptNM, color }
      fix = null
    } = opts;

    const W = 540, H = 408;
    const padL = 68, padR = 24, padT = 28, padB = 40;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const signedA = interceptDir === 'T' ? interceptNM : -interceptNM;
    const itp = CelNav.SightReduction.moveAlongBearing(apLat, apLon, zn, signedA);

    let drItp = null;
    if (drDirect) {
      const drSigned = drDirect.interceptDir === 'T' ? drDirect.interceptNM : -drDirect.interceptNM;
      drItp = CelNav.SightReduction.moveAlongBearing(drLat, drLon, drDirect.zn, drSigned);
    }

    // Determine bounding box centered around DR, AP, ITP, and any saved sights / fix
    const pts = [
      { lat: drLat, lon: drLon },
      { lat: apLat, lon: apLon },
      { lat: itp.latDeg, lon: itp.lonDeg }
    ];
    if (drItp && showDRDirect) pts.push({ lat: drItp.latDeg, lon: drItp.lonDeg });
    for (const s of savedSights) {
      pts.push({ lat: s.apLat, lon: s.apLon });
      const si = CelNav.SightReduction.moveAlongBearing(s.apLat, s.apLon, s.zn, s.signedInterceptNM);
      pts.push({ lat: si.latDeg, lon: si.lonDeg });
    }
    if (fix) pts.push({ lat: fix.latDeg, lon: fix.lonDeg });

    const midLat = pts.reduce((a, p) => a + p.lat, 0) / pts.length;
    const cosMid = Math.max(0.15, cosD(midLat));
    const midLon = pts.reduce((a, p) => a + p.lon, 0) / pts.length;

    // Convert (lat, lon) -> local nautical miles (east, north) relative to (midLat, midLon)
    const toNM = (lat, lon) => {
      let dLon = lon - midLon;
      if (dLon > 180) dLon -= 360;
      if (dLon < -180) dLon += 360;
      return {
        x: dLon * 60 * cosMid,
        y: (lat - midLat) * 60
      };
    };

    const nmPts = pts.map((p) => toNM(p.lat, p.lon));
    let maxExtent = 32; // minimum half-width in nm for clean nautical scale
    for (const p of nmPts) {
      maxExtent = Math.max(maxExtent, Math.abs(p.x) * 1.45, Math.abs(p.y) * 1.55);
    }
    maxExtent = Math.min(240, maxExtent);

    const scale = Math.min(plotW / (2 * maxExtent), plotH / (2 * maxExtent));
    const cx = padL + plotW / 2;
    const cy = padT + plotH / 2;

    const toXY = (lat, lon) => {
      const p = toNM(lat, lon);
      return { x: cx + p.x * scale, y: cy - p.y * scale };
    };

    // Grid spacing (choose nice minute step: 10', 15', 20', 30', 60')
    const spanLatMin = (plotH / scale);
    const latStepMin = spanLatMin > 240 ? 60 : spanLatMin > 120 ? 30 : spanLatMin > 70 ? 20 : spanLatMin > 40 ? 10 : 5;
    const spanLonMin = (plotW / scale) / cosMid;
    const lonStepMin = spanLonMin > 240 ? 60 : spanLonMin > 120 ? 30 : spanLonMin > 70 ? 20 : spanLonMin > 40 ? 10 : 5;

    const gridLines = [];
    const latMinStart = Math.floor(((midLat * 60) - spanLatMin / 2) / latStepMin) * latStepMin;
    const latMinEnd = (midLat * 60) + spanLatMin / 2;
    for (let lm = latMinStart; lm <= latMinEnd; lm += latStepMin) {
      const lat = lm / 60;
      const y = cy - (lat - midLat) * 60 * scale;
      if (y < padT - 1 || y > padT + plotH + 1) continue;
      const isWholeDeg = Math.abs(lm % 60) < 0.01;
      gridLines.push(`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + plotW}" y2="${y.toFixed(1)}" class="${isWholeDeg ? 'ps-grid-major' : 'ps-grid'}" />`);
      const hemi = lat < 0 ? 'S' : 'N';
      const dm = M.degToDM(lat, 0);
      gridLines.push(`<text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="ps-axis-lbl">${dm.deg}°${M.pad2(dm.min)}′${hemi}</text>`);
    }

    const lonMinStart = Math.floor(((midLon * 60) - spanLonMin / 2) / lonStepMin) * lonStepMin;
    const lonMinEnd = (midLon * 60) + spanLonMin / 2;
    for (let lm = lonMinStart; lm <= lonMinEnd; lm += lonStepMin) {
      const lon = lm / 60;
      const x = cx + (lon - midLon) * 60 * cosMid * scale;
      if (x < padL - 1 || x > padL + plotW + 1) continue;
      const isWholeDeg = Math.abs(lm % 60) < 0.01;
      gridLines.push(`<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + plotH}" class="${isWholeDeg ? 'ps-grid-major' : 'ps-grid'}" />`);
      const normLon = lon > 180 ? lon - 360 : lon < -180 ? lon + 360 : lon;
      const hemi = normLon < 0 ? 'W' : 'E';
      const dm = M.degToDM(normLon, 0);
      gridLines.push(`<text x="${x.toFixed(1)}" y="${padT + plotH + 15}" text-anchor="middle" class="ps-axis-lbl">${dm.deg}°${M.pad2(dm.min)}′${hemi}</text>`);
    }

    // Helper: draw LOP line perpendicular to Zn through point (px, py)
    const lopSegment = (px, py, bearingDeg, halfLenPx) => {
      const perpRad = (bearingDeg + 90) * M.DEG;
      const dx = Math.sin(perpRad) * halfLenPx;
      const dy = -Math.cos(perpRad) * halfLenPx;
      return { x1: px - dx, y1: py - dy, x2: px + dx, y2: py + dy };
    };

    const pDR = toXY(drLat, drLon);
    const pAP = toXY(apLat, apLon);
    const pITP = toXY(itp.latDeg, itp.lonDeg);

    // Direction ray toward GP (dashed guide through AP)
    const znRad = zn * M.DEG;
    const ux = Math.sin(znRad);
    const uy = -Math.cos(znRad);
    const rayBack = { x: pAP.x - ux * 160, y: pAP.y - uy * 160 };
    const rayFwd = { x: pAP.x + ux * 160, y: pAP.y + uy * 160 };

    // Exact Circle of Equal Altitude arc (radius R_nm = (90 - Ho) * 60 nm around GP!)
    let circleSvg = '';
    if (showCircleArc && Number.isFinite(hoDeg) && hoDeg > 0 && hoDeg < 89.9 && Number.isFinite(gpLat) && Number.isFinite(gpLon)) {
      const coAltDeg = 90 - hoDeg;
      // Sample spherical circle of equal altitude near the observer's azimuth from GP
      // Back azimuth from GP to ITP
      const dLon = (itp.lonDeg - gpLon) * M.DEG;
      const phi1 = gpLat * M.DEG;
      const phi2 = itp.latDeg * M.DEG;
      const bearGPtoITP = Math.atan2(
        Math.sin(dLon) * Math.cos(phi2),
        Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon)
      );
      const halfSpanRad = Math.min(Math.PI, (maxExtent * 1.8) / Math.max(10, coAltDeg * 60));
      const cPts = [];
      const delta = coAltDeg * M.DEG;
      const sinD1 = Math.sin(phi1), cosD1 = Math.cos(phi1);
      const sinDel = Math.sin(delta), cosDel = Math.cos(delta);
      const steps = 60;
      for (let i = 0; i <= steps; i++) {
        const theta = bearGPtoITP - halfSpanRad + (2 * halfSpanRad * i) / steps;
        const latR = Math.asin(Math.max(-1, Math.min(1, sinD1 * cosDel + cosD1 * sinDel * Math.cos(theta))));
        const lonR = gpLon * M.DEG + Math.atan2(
          Math.sin(theta) * sinDel * cosD1,
          cosDel - sinD1 * Math.sin(latR)
        );
        const pt = toXY(latR * M.RAD, M.wrap180(lonR * M.RAD));
        cPts.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
      }
      circleSvg = `<polyline points="${cPts.join(' ')}" class="ps-equal-alt-arc" />`;
    }

    // Saved LOPs (for multi-sight Fix)
    const savedSvg = savedSights.map((s, idx) => {
      const sAP = toXY(s.apLat, s.apLon);
      const sItpGeo = CelNav.SightReduction.moveAlongBearing(s.apLat, s.apLon, s.zn, s.signedInterceptNM);
      const sITP = toXY(sItpGeo.latDeg, sItpGeo.lonDeg);
      const seg = lopSegment(sITP.x, sITP.y, s.zn, 380);
      const col = s.color || ['#1e6f5c', '#7c4d2b', '#4d3b7c', '#2b5d7c'][idx % 4];
      const lblX = sITP.x + Math.sin((s.zn + 90) * M.DEG) * 58;
      const lblY = sITP.y - Math.cos((s.zn + 90) * M.DEG) * 58;
      return `
        <line x1="${sAP.x.toFixed(1)}" y1="${sAP.y.toFixed(1)}" x2="${sITP.x.toFixed(1)}" y2="${sITP.y.toFixed(1)}" stroke="${col}" stroke-width="1.2" stroke-dasharray="3,3" opacity="0.65" />
        <line x1="${seg.x1.toFixed(1)}" y1="${seg.y1.toFixed(1)}" x2="${seg.x2.toFixed(1)}" y2="${seg.y2.toFixed(1)}" stroke="${col}" stroke-width="2" opacity="0.9" />
        <circle cx="${sAP.x.toFixed(1)}" cy="${sAP.y.toFixed(1)}" r="2.8" fill="none" stroke="${col}" stroke-width="1.4" />
        <text x="${lblX.toFixed(1)}" y="${(lblY - 4).toFixed(1)}" fill="${col}" class="ps-lop-saved-lbl">${s.label}</text>`;
    }).join('');

    // Active LOP from AP
    const apSeg = lopSegment(pITP.x, pITP.y, zn, 420);

    // Optional Direct-DR LOP
    let drDirectSvg = '';
    if (showDRDirect && drItp && drDirect) {
      const pDrITP = toXY(drItp.latDeg, drItp.lonDeg);
      const drSeg = lopSegment(pDrITP.x, pDrITP.y, drDirect.zn, 420);
      drDirectSvg = `
        <line x1="${pDR.x.toFixed(1)}" y1="${pDR.y.toFixed(1)}" x2="${pDrITP.x.toFixed(1)}" y2="${pDrITP.y.toFixed(1)}" class="ps-dr-intercept" />
        <line x1="${drSeg.x1.toFixed(1)}" y1="${drSeg.y1.toFixed(1)}" x2="${drSeg.x2.toFixed(1)}" y2="${drSeg.y2.toFixed(1)}" class="ps-dr-lop" />
        <circle cx="${pDrITP.x.toFixed(1)}" cy="${pDrITP.y.toFixed(1)}" r="3" class="ps-dr-itp" />`;
    }

    // Right-angle square marker at ITP
    const sq = 7;
    const dirSign = signedA >= 0 ? -1 : 1;
    const pxU = Math.sin((zn + 90) * M.DEG);
    const pyU = -Math.cos((zn + 90) * M.DEG);
    const sqPath = `M ${(pITP.x + dirSign * ux * sq).toFixed(1)} ${(pITP.y + dirSign * uy * sq).toFixed(1)} L ${(pITP.x + dirSign * ux * sq + pxU * sq).toFixed(1)} ${(pITP.y + dirSign * uy * sq + pyU * sq).toFixed(1)} L ${(pITP.x + pxU * sq).toFixed(1)} ${(pITP.y + pyU * sq).toFixed(1)}`;

    // Fix marker (if >=2 saved sights)
    let fixSvg = '';
    if (fix) {
      const pFix = toXY(fix.latDeg, fix.lonDeg);
      fixSvg = `
        <circle cx="${pFix.x.toFixed(1)}" cy="${pFix.y.toFixed(1)}" r="7" class="ps-fix-ring" />
        <circle cx="${pFix.x.toFixed(1)}" cy="${pFix.y.toFixed(1)}" r="2.2" class="ps-fix-dot" />
        <text x="${(pFix.x + 11).toFixed(1)}" y="${(pFix.y + 4).toFixed(1)}" class="ps-fix-lbl">FIX</text>`;
    }

    // Scale bar in nautical miles (bottom left inside chart)
    const niceBarNM = maxExtent > 120 ? 50 : maxExtent > 60 ? 20 : maxExtent > 30 ? 10 : 5;
    const barPx = niceBarNM * scale;

    // Small compass rose indicator (top right inside chart)
    const crX = padL + plotW - 28;
    const crY = padT + 28;

    // Intercept midpoint label
    const midIX = (pAP.x + pITP.x) / 2;
    const midIY = (pAP.y + pITP.y) / 2;
    const aText = `${interceptNM.toFixed(1)} nm ${interceptDir}`;

    // GP arrow indicator at edge of ray
    const gpX = pAP.x + ux * Math.min(72, Math.max(40, Math.abs(signedA) * scale + 28));
    const gpY = pAP.y + uy * Math.min(72, Math.max(40, Math.abs(signedA) * scale + 28));

    return `
      <svg viewBox="0 0 ${W} ${H}" class="plotting-sheet-svg" role="img" aria-label="Mercator plotting sheet showing Assumed Position, DR position, Azimuth Zn, Intercept, and Line of Position">
        <defs>
          <clipPath id="ps-clip">
            <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" />
          </clipPath>
          <marker id="arr-coral" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#b84434" />
          </marker>
          <marker id="arr-navy" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#2b5d7c" />
          </marker>
        </defs>

        <!-- Paper frame -->
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" class="ps-paper" />
        ${gridLines.join('')}
        <text x="${padL + plotW / 2}" y="16" text-anchor="middle" class="ps-title">UNIVERSAL MERCATOR PLOTTING SHEET · MID-LAT ${Math.abs(midLat).toFixed(1)}°${midLat < 0 ? 'S' : 'N'} (cos φ = ${cosMid.toFixed(3)})</text>

        <g clip-path="url(#ps-clip)">
          <!-- Azimuth bearing line (dashed) -->
          <line x1="${rayBack.x.toFixed(1)}" y1="${rayBack.y.toFixed(1)}" x2="${rayFwd.x.toFixed(1)}" y2="${rayFwd.y.toFixed(1)}" class="ps-bearing-ray" />
          <line x1="${pAP.x.toFixed(1)}" y1="${pAP.y.toFixed(1)}" x2="${gpX.toFixed(1)}" y2="${gpY.toFixed(1)}" stroke="#2b5d7c" stroke-width="1.1" stroke-dasharray="2,3" marker-end="url(#arr-navy)" opacity="0.7" />
          <text x="${(gpX + ux * 10).toFixed(1)}" y="${(gpY + uy * 10 + 3).toFixed(1)}" text-anchor="middle" class="ps-gp-lbl">→ Zn ${zn.toFixed(1)}°</text>

          <!-- Exact Circle of Equal Altitude -->
          ${circleSvg}

          <!-- Saved Fix LOPs -->
          ${savedSvg}

          <!-- Direct DR LOP comparison -->
          ${drDirectSvg}

          <!-- Active Intercept vector AP -> ITP -->
          ${Math.hypot(pITP.x - pAP.x, pITP.y - pAP.y) > 4
            ? `<line x1="${pAP.x.toFixed(1)}" y1="${pAP.y.toFixed(1)}" x2="${pITP.x.toFixed(1)}" y2="${pITP.y.toFixed(1)}" class="ps-intercept-vec" marker-end="url(#arr-coral)" />`
            : ''}
          <path d="${sqPath}" class="ps-right-angle" />

          <!-- Active LOP perpendicular to Zn -->
          <line x1="${apSeg.x1.toFixed(1)}" y1="${apSeg.y1.toFixed(1)}" x2="${apSeg.x2.toFixed(1)}" y2="${apSeg.y2.toFixed(1)}" class="ps-lop-active" />

          <!-- Intercept label pill -->
          <g transform="translate(${(midIX + pxU * 16).toFixed(1)}, ${(midIY + pyU * 16).toFixed(1)})">
            <rect x="-38" y="-11" width="76" height="19" rx="3" fill="#faf7f0" stroke="#a93829" stroke-width="0.9" opacity="0.95" />
            <text x="0" y="3.5" text-anchor="middle" class="ps-a-lbl">${aText}</text>
          </g>

          <!-- DR symbol (standard nautical semicircle / triangle + dot) -->
          <path d="M ${(pDR.x - 6).toFixed(1)} ${(pDR.y + 4).toFixed(1)} A 6 6 0 1 1 ${(pDR.x + 6).toFixed(1)} ${(pDR.y + 4).toFixed(1)}" class="ps-dr-sym" />
          <circle cx="${pDR.x.toFixed(1)}" cy="${pDR.y.toFixed(1)}" r="2" fill="#1e6f5c" />
          <text x="${(pDR.x + 9).toFixed(1)}" y="${(pDR.y - 5).toFixed(1)}" class="ps-dr-lbl">DR</text>

          <!-- AP symbol (square in circle / cross) -->
          <rect x="${(pAP.x - 4).toFixed(1)}" y="${(pAP.y - 4).toFixed(1)}" width="8" height="8" class="ps-ap-sym" />
          <text x="${(pAP.x - 8).toFixed(1)}" y="${(pAP.y - 8).toFixed(1)}" text-anchor="end" class="ps-ap-lbl">AP</text>

          <!-- ITP dot -->
          <circle cx="${pITP.x.toFixed(1)}" cy="${pITP.y.toFixed(1)}" r="3.2" fill="#b84434" />

          <!-- Multi-sight Fix -->
          ${fixSvg}

          <!-- Compass north indicator -->
          <g transform="translate(${crX}, ${crY})" opacity="0.85">
            <circle cx="0" cy="0" r="16" fill="#faf7f0" stroke="#13293d" stroke-width="0.9" />
            <polygon points="0,-13 3.5,-2 0,-4.5 -3.5,-2" fill="#b84434" />
            <polygon points="0,13 3.5,2 0,4.5 -3.5,2" fill="#13293d" />
            <text x="0" y="-18.5" text-anchor="middle" font-size="10.5" font-weight="700" fill="#102437">N</text>
          </g>

          <!-- Scale bar -->
          <g transform="translate(${padL + 12}, ${padT + plotH - 18})">
            <rect x="-4" y="-11" width="${(barPx + 8).toFixed(1)}" height="21" rx="2" fill="#faf7f0" opacity="0.88" />
            <line x1="0" y1="3" x2="${barPx.toFixed(1)}" y2="3" stroke="#13293d" stroke-width="2" />
            <line x1="0" y1="-1" x2="0" y2="7" stroke="#13293d" stroke-width="1.5" />
            <line x1="${barPx.toFixed(1)}" y1="-1" x2="${barPx.toFixed(1)}" y2="7" stroke="#13293d" stroke-width="1.5" />
            <text x="${(barPx / 2).toFixed(1)}" y="-2" text-anchor="middle" font-size="10.5" font-weight="700" fill="#102437">${niceBarNM} nm (= ${niceBarNM}′)</text>
          </g>
        </g>

        <!-- Crisp outer border -->
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#13293d" stroke-width="1.5" />
      </svg>`;
  }

  /**
   * Render an interactive 3D Orthographic SVG Celestial Sphere showing the PZX navigation triangle:
   *  - Horizon plane (observer Zenith Z at top)
   *  - Elevated Pole P (tilt = 90° - |Lat|)
   *  - Celestial Equator (perpendicular to P)
   *  - Celestial Body X at (LHA, Dec)
   *  - The 3 great-circle arcs of the PZX triangle:
   *      * PZ = colatitude (90° - φ)
   *      * PX = polar distance (90° - δ)
   *      * ZX = zenith distance (90° - Hc)
   *  - View can be rotated via (viewAz, viewEl) in degrees!
   */
  function renderPZXSphere(opts) {
    const {
      latDeg,
      decDeg,
      lhaDeg,
      hcDeg,
      zDeg,
      znDeg,
      bodyLabel = 'Body X',
      viewAz = 38,
      viewEl = 22
    } = opts;

    const W = 440, H = 370;
    const cx = W / 2, cy = H / 2 - 4;
    const R = 148;

    const isSouth = latDeg < 0;
    const phiAbs = Math.abs(latDeg);
    const decRel = isSouth ? -decDeg : decDeg;

    // Local horizon 3D coordinates: +Z = Zenith, +Y = North (or Elevated Pole direction), +X = East (if N lat) / West (if S lat)
    // Wait: let's keep true compass fixed! +Z = Zenith, +Y = North, +X = East.
    // Then for North Lat: elevated pole Pn = (0, cos φ, sin φ).
    // For South Lat: elevated pole Ps = (0, -cos φ, sin φ).
    const poleY = isSouth ? -cosD(phiAbs) : cosD(phiAbs);
    const poleZ = sinD(phiAbs);
    const P = [0, poleY, poleZ];
    const Z = [0, 0, 1];

    // Body X from (Hc, Zn): +X = East = cos(Hc)*sin(Zn), +Y = North = cos(Hc)*cos(Zn), +Z = sin(Hc)
    const X = [
      cosD(hcDeg) * sinD(znDeg),
      cosD(hcDeg) * cosD(znDeg),
      sinD(hcDeg)
    ];

    // Orthonormal camera basis looking from direction (viewAz, viewEl)
    // Camera vector C points toward viewer
    const camX = cosD(viewEl) * sinD(viewAz);
    const camY = cosD(viewEl) * cosD(viewAz);
    const camZ = sinD(viewEl);
    // Screen right = normalize(worldUp × C) where worldUp = (0,0,1)
    let rX = camY, rY = -camX, rZ = 0;
    const rLen = Math.hypot(rX, rY) || 1;
    rX /= rLen; rY /= rLen;
    // Actually standard right-handed view: screenRight points right when looking FROM C toward origin:
    // forward = -C, right = forward × up = (-C) × (0,0,1) = (-camY, camX, 0)
    rX = -camY / rLen; rY = camX / rLen; rZ = 0;
    // screenUp = C × right
    const uX = camY * rZ - camZ * rY;
    const uY = camZ * rX - camX * rZ;
    const uZ = camX * rY - camY * rX;

    const proj = (v) => {
      const sx = v[0] * rX + v[1] * rY + v[2] * rZ;
      const sy = v[0] * uX + v[1] * uY + v[2] * uZ;
      const depth = v[0] * camX + v[1] * camY + v[2] * camZ; // >0 front hemisphere
      return { x: cx + sx * R, y: cy - sy * R, depth };
    };

    /** Build SVG paths split into front (solid) and back (dashed) segments for a sampled 3D curve. */
    const drawCurve = (points3D, frontClass, backClass) => {
      const frontSegs = [];
      const backSegs = [];
      let curFront = [];
      let curBack = [];
      for (const p3 of points3D) {
        const p = proj(p3);
        if (p.depth >= -0.02) {
          curFront.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
          if (curBack.length > 1) backSegs.push(curBack.join(' '));
          curBack = [];
        } else {
          curBack.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
          if (curFront.length > 1) frontSegs.push(curFront.join(' '));
          curFront = [];
        }
      }
      if (curFront.length > 1) frontSegs.push(curFront.join(' '));
      if (curBack.length > 1) backSegs.push(curBack.join(' '));
      return (
        backSegs.map((pts) => `<polyline points="${pts}" class="${backClass}" />`).join('') +
        frontSegs.map((pts) => `<polyline points="${pts}" class="${frontClass}" />`).join('')
      );
    };

    /** Spherical linear interpolation (great-circle arc) between unit vectors a and b. */
    const slerpArc = (a, b, steps = 40) => {
      const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
      const omega = Math.acos(dot);
      if (omega < 1e-4) return [a, b];
      const sinO = Math.sin(omega);
      const out = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const w1 = Math.sin((1 - t) * omega) / sinO;
        const w2 = Math.sin(t * omega) / sinO;
        out.push([w1 * a[0] + w2 * b[0], w1 * a[1] + w2 * b[1], w1 * a[2] + w2 * b[2]]);
      }
      return out;
    };

    /** Full great circle orthogonal to unit normal n. */
    const greatCircle = (n, steps = 96) => {
      const ref = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
      // e1 = normalize(n × ref)
      let e1 = [n[1] * ref[2] - n[2] * ref[1], n[2] * ref[0] - n[0] * ref[2], n[0] * ref[1] - n[1] * ref[0]];
      const l1 = Math.hypot(e1[0], e1[1], e1[2]);
      e1 = [e1[0] / l1, e1[1] / l1, e1[2] / l1];
      const e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const th = (2 * Math.PI * i) / steps;
        const c = Math.cos(th), s = Math.sin(th);
        pts.push([c * e1[0] + s * e2[0], c * e1[1] + s * e2[1], c * e1[2] + s * e2[2]]);
      }
      return pts;
    };

    // Horizon (normal = Z)
    const horizonPts = greatCircle([0, 0, 1]);
    // Celestial Equator (normal = P)
    const equatorPts = greatCircle(P);
    // Observer Meridian (normal = East [1,0,0])
    const meridianPts = greatCircle([1, 0, 0]);

    // Foot of body X on horizon (altitude arc)
    const footLen = Math.hypot(X[0], X[1]);
    const Xfoot = footLen > 1e-4 ? [X[0] / footLen, X[1] / footLen, 0] : [0, 1, 0];

    // PZX triangle shaded fill (projected polygon along the 3 arcs)
    const arcPZ = slerpArc(P, Z, 28);
    const arcZX = slerpArc(Z, X, 28);
    const arcXP = slerpArc(X, P, 28);
    const triPoly = [...arcPZ, ...arcZX.slice(1), ...arcXP.slice(1)]
      .map((v) => { const p = proj(v); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; })
      .join(' ');

    // Midpoints for arc labels
    const midPZ = proj(arcPZ[Math.floor(arcPZ.length / 2)]);
    const midZX = proj(arcZX[Math.floor(arcZX.length / 2)]);
    const midXP = proj(arcXP[Math.floor(arcXP.length / 2)]);
    const arcAlt = slerpArc(Xfoot, X, 18);
    const midAlt = proj(arcAlt[Math.floor(arcAlt.length / 2)]);

    const pP = proj(P);
    const pZ = proj(Z);
    const pX = proj(X);
    const pXf = proj(Xfoot);

    // Cardinal horizon points
    const cardinals = [
      { lbl: 'N', v: [0, 1, 0] },
      { lbl: 'E', v: [1, 0, 0] },
      { lbl: 'S', v: [0, -1, 0] },
      { lbl: 'W', v: [-1, 0, 0] }
    ].map((c) => {
      const p = proj(c.v);
      return `<text x="${(p.x * 1.07 - cx * 0.07).toFixed(1)}" y="${(p.y * 1.07 - cy * 0.07 + 3.5).toFixed(1)}" text-anchor="middle" class="sph-card ${p.depth < 0 ? 'sph-back-lbl' : ''}">${c.lbl}</text>`;
    }).join('');

    // Horizon plane subtle translucent ellipse fill
    const horPoly = horizonPts.map((v) => { const p = proj(v); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(' ');

    const coLat = (90 - phiAbs).toFixed(1);
    const polarDist = (90 - decRel).toFixed(1);
    const zenDist = (90 - hcDeg).toFixed(1);
    const tDeg = lhaDeg > 180 ? 360 - lhaDeg : lhaDeg;

    return `
      <svg viewBox="0 0 ${W} ${H}" class="pzx-svg" role="img" aria-label="Interactive 3D PZX Celestial Sphere diagram">
        <defs>
          <radialGradient id="sphere-grad" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#fffdf8" />
            <stop offset="72%" stop-color="#f0e9d8" />
            <stop offset="100%" stop-color="#dcd2bc" />
          </radialGradient>
        </defs>

        <!-- Outer sphere limb -->
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#sphere-grad)" stroke="#13293d" stroke-width="1.6" />

        <!-- Horizon plane tint -->
        <polygon points="${horPoly}" fill="#2b5d7c" fill-opacity="0.09" />

        <!-- Reference great circles -->
        ${drawCurve(meridianPts, 'sph-meridian-f', 'sph-meridian-b')}
        ${drawCurve(equatorPts, 'sph-eq-f', 'sph-eq-b')}
        ${drawCurve(horizonPts, 'sph-hor-f', 'sph-hor-b')}

        <!-- Polar axis line P -> P' -->
        <line x1="${proj(P).x.toFixed(1)}" y1="${proj(P).y.toFixed(1)}" x2="${proj([-P[0], -P[1], -P[2]]).x.toFixed(1)}" y2="${proj([-P[0], -P[1], -P[2]]).y.toFixed(1)}" stroke="#2b5d7c" stroke-width="0.9" stroke-dasharray="3,4" opacity="0.5" />

        <!-- Shaded PZX Triangle -->
        <polygon points="${triPoly}" fill="#b07d2b" fill-opacity="0.18" stroke="none" />

        <!-- Altitude arc (Horizon -> X) -->
        ${hcDeg >= 0 ? drawCurve(arcAlt, 'sph-alt-f', 'sph-alt-b') : ''}

        <!-- Three sides of the PZX triangle -->
        ${drawCurve(arcPZ, 'sph-pz-f', 'sph-pz-b')}
        ${drawCurve(arcXP, 'sph-px-f', 'sph-px-b')}
        ${drawCurve(arcZX, 'sph-zx-f', 'sph-zx-b')}

        <!-- Cardinal points -->
        ${cardinals}

        <!-- Side labels -->
        <text x="${(midPZ.x - 10).toFixed(1)}" y="${(midPZ.y - 4).toFixed(1)}" text-anchor="end" class="sph-side-lbl sph-c-pz">90°−φ = ${coLat}°</text>
        <text x="${(midXP.x + 8).toFixed(1)}" y="${(midXP.y - 4).toFixed(1)}" class="sph-side-lbl sph-c-px">90°−δ = ${polarDist}°</text>
        <text x="${(midZX.x + (midZX.x < cx ? -8 : 8)).toFixed(1)}" y="${(midZX.y + 12).toFixed(1)}" text-anchor="${midZX.x < cx ? 'end' : 'start'}" class="sph-side-lbl sph-c-zx">90°−Hc = ${zenDist}°</text>
        ${hcDeg > 8 ? `<text x="${(midAlt.x + 8).toFixed(1)}" y="${(midAlt.y + 4).toFixed(1)}" class="sph-alt-lbl">Hc ${hcDeg.toFixed(1)}°</text>` : ''}

        <!-- Horizon foot dot -->
        <circle cx="${pXf.x.toFixed(1)}" cy="${pXf.y.toFixed(1)}" r="2.8" fill="#1e6f5c" opacity="${pXf.depth < 0 ? 0.45 : 1}" />

        <!-- Vertices: P, Z, X -->
        <circle cx="${pP.x.toFixed(1)}" cy="${pP.y.toFixed(1)}" r="5" fill="#2b5d7c" stroke="#fff" stroke-width="1.4" opacity="${pP.depth < 0 ? 0.5 : 1}" />
        <text x="${(pP.x + (pP.x < cx ? -10 : 10)).toFixed(1)}" y="${(pP.y - 8).toFixed(1)}" text-anchor="${pP.x < cx ? 'end' : 'start'}" class="sph-vtx" fill="#1b435d">P${isSouth ? 's' : 'n'} (t=${tDeg.toFixed(0)}°)</text>

        <circle cx="${pZ.x.toFixed(1)}" cy="${pZ.y.toFixed(1)}" r="5" fill="#13293d" stroke="#fff" stroke-width="1.4" />
        <text x="${pZ.x.toFixed(1)}" y="${(pZ.y - 10).toFixed(1)}" text-anchor="middle" class="sph-vtx" fill="#13293d">Z (angle Z=${zDeg.toFixed(1)}°)</text>

        <circle cx="${pX.x.toFixed(1)}" cy="${pX.y.toFixed(1)}" r="6" fill="#b84434" stroke="#fffdf8" stroke-width="1.8" opacity="${pX.depth < 0 ? 0.55 : 1}" />
        <text x="${(pX.x + (pX.x < cx ? -10 : 10)).toFixed(1)}" y="${(pX.y + (tDeg < 22 ? 15 : -7)).toFixed(1)}" text-anchor="${pX.x < cx ? 'end' : 'start'}" class="sph-vtx" fill="#922f22">X · ${bodyLabel.split(' (')[0]}</text>

        <!-- Center (Earth) -->
        <circle cx="${cx}" cy="${cy}" r="2.2" fill="#13293d" opacity="0.45" />

        <!-- Bottom legend strip -->
        <text x="${cx}" y="${H - 12}" text-anchor="middle" class="sph-caption">
          Drag sphere to rotate · Horizon (blue) · Equator (gold dashed) · ${hcDeg < 0 ? 'Body BELOW horizon!' : `Zn = ${znDeg.toFixed(1)}°`}
        </text>
      </svg>`;
  }

  CelNav.Diagrams = {
    renderPlottingSheet,
    renderPZXSphere
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
