/**
 * lunarDiagrams.js — Interactive SVG scientific visualizations for the Lunar Distance Lab:
 *  1) renderLunarSphere(): Draggable 3D orthographic celestial sphere illustrating the
 *     Apparent vs. Cleared Lunar Triangle (Z – M_a – S_a  vs.  Z – M – S) with toggleable
 *     vertical shift exaggeration so learners SEE Moon parallax lifting UP and refraction
 *     dropping the companion body DOWN while Zenith azimuth ΔZ stays invariant!
 *  2) renderLunarClockAndLimb(): Dual-panel chart showing:
 *     (A) The Celestial Lunar Clock: D(t) across Preceding -> Following Hour, Cleared D
 *         intercepting Computed GMT vs. Watch GMT, and 2nd-difference curvature
 *     (B) Sextant Limb Contact & Low-Altitude Flattening (Table 6 θ angle from vertical).
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const LE = CelNav.LunarEngine;
  const { sinD, cosD, wrap360 } = M;

  /**
   * Interactive 3D Celestial Sphere for Clearing the Lunar Distance.
   */
  function renderLunarSphere(ctx, viewAz = 40, viewEl = 24, exaggerateShift = true) {
    const W = 540, H = 480;
    const cx = W / 2, cy = H / 2 - 4, R = 192;

    const azM = ctx.znMoon;
    const azS = ctx.znOther;
    const ma = Math.max(0.5, Math.min(89, ctx.maDeg));
    const sa = Math.max(0.5, Math.min(89, ctx.saDeg));
    const mTrueRaw = Math.max(0.5, Math.min(89.5, ctx.t2.mTrueDeg));
    const sTrueRaw = Math.max(0.2, Math.min(89.5, ctx.t3.sTrueDeg));

    // Optional 10x exaggeration of vertical shifts (parallax & refraction) for visual clarity!
    const mult = exaggerateShift ? 10 : 1;
    const mVis = Math.max(1, Math.min(89, ma + (mTrueRaw - ma) * mult));
    const sVis = Math.max(0.5, Math.min(89, sa + (sTrueRaw - sa) * mult));

    // Horizontal coordinate vector [East, North, Up]
    const hVec = (altDeg, azDeg) => [
      cosD(altDeg) * sinD(azDeg),
      cosD(altDeg) * cosD(azDeg),
      sinD(altDeg)
    ];

    const Z = [0, 0, 1];
    const MaV = hVec(ma, azM);
    const MV = hVec(mVis, azM);
    const Mfoot = hVec(0, azM);
    const SaV = hVec(sa, azS);
    const SV = hVec(sVis, azS);
    const Sfoot = hVec(0, azS);

    // Elevated pole for subtle celestial equator context
    const phi = ctx.params.drLatDeg;
    const P = [0, cosD(phi), sinD(phi)];

    // Orthographic camera rotation (same smooth convention as Form 104 diagrams.js)
    const ca = cosD(viewAz), saCam = sinD(viewAz);
    const ce = cosD(viewEl), se = sinD(viewEl);
    const proj = (v) => {
      const x1 = v[0] * ca - v[1] * saCam;
      const y1 = v[0] * saCam + v[1] * ca;
      const z1 = v[2];
      const y2 = y1 * ce - z1 * se;
      const z2 = y1 * se + z1 * ce;
      return { x: cx + x1 * R, y: cy - z2 * R, depth: y2 };
    };

    const drawCurve = (pts3D, frontClass, backClass) => {
      let curFront = [], curBack = [];
      const fSegs = [], bSegs = [];
      const flush = () => {
        if (curFront.length > 1) fSegs.push(curFront.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
        if (curBack.length > 1) bSegs.push(curBack.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
        curFront = []; curBack = [];
      };
      for (const v of pts3D) {
        const p = proj(v);
        if (p.depth >= 0) {
          if (curBack.length > 1) { curBack.push(p); flush(); }
          curFront.push(p);
        } else {
          if (curFront.length > 1) { curFront.push(p); flush(); }
          curBack.push(p);
        }
      }
      flush();
      return (
        bSegs.map((pts) => `<polyline points="${pts}" class="${backClass}" />`).join('') +
        fSegs.map((pts) => `<polyline points="${pts}" class="${frontClass}" />`).join('')
      );
    };

    const slerpArc = (a, b, steps = 36) => {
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

    const greatCircle = (n, steps = 90) => {
      const ref = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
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

    const horizonPts = greatCircle([0, 0, 1]);
    const equatorPts = greatCircle(P);
    const horPoly = horizonPts.map((v) => { const p = proj(v); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(' ');

    // Vertical circles Z -> horizon foot of M and S
    const vertM = slerpArc(Z, Mfoot, 32);
    const vertS = slerpArc(Z, Sfoot, 32);
    // Apparent arc Da (Ma -> Sa) & Cleared arc D (M -> S)
    const arcDa = slerpArc(MaV, SaV, 36);
    const arcD = slerpArc(MV, SV, 36);
    // Vertical shift arcs
    const shiftM = slerpArc(MaV, MV, 12);
    const shiftS = slerpArc(SaV, SV, 12);

    // Shaded true Z-M-S spherical triangle
    const arcZM = slerpArc(Z, MV, 22);
    const arcZS = slerpArc(Z, SV, 22);
    const triPoly = [...arcZM, ...arcD.slice(1), ...arcZS.slice().reverse().slice(1)]
      .map((v) => { const p = proj(v); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(' ');

    const pZ = proj(Z);
    const pMa = proj(MaV), pM = proj(MV);
    const pSa = proj(SaV), pS = proj(SV);
    const midDa = proj(arcDa[Math.floor(arcDa.length * 0.48)]);
    const midD = proj(arcD[Math.floor(arcD.length * 0.52)]);

    const cardinals = [
      { lbl: 'N', v: [0, 1, 0] }, { lbl: 'E', v: [1, 0, 0] },
      { lbl: 'S', v: [0, -1, 0] }, { lbl: 'W', v: [-1, 0, 0] }
    ].map((c) => {
      const p = proj(c.v);
      return `<text x="${(p.x * 1.07 - cx * 0.07).toFixed(1)}" y="${(p.y * 1.07 - cy * 0.07 + 3.5).toFixed(1)}" text-anchor="middle" class="sph-card ${p.depth < 0 ? 'sph-back-lbl' : ''}">${c.lbl}</text>`;
    }).join('');

    const otherShort = ctx.otherWatch.label.split(' ')[0];

    return `
      <svg viewBox="0 0 ${W} ${H}" class="pzx-svg" role="img" aria-label="Interactive 3D Lunar Clearing Celestial Sphere">
        <defs>
          <radialGradient id="lsph-grad" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#fffdf8" />
            <stop offset="72%" stop-color="#f0e9d8" />
            <stop offset="100%" stop-color="#dcd2bc" />
          </radialGradient>
        </defs>

        <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#lsph-grad)" stroke="#13293d" stroke-width="1.6" />
        <polygon points="${horPoly}" fill="#2b5d7c" fill-opacity="0.09" />

        ${drawCurve(equatorPts, 'sph-eq-f', 'sph-eq-b')}
        ${drawCurve(horizonPts, 'sph-hor-f', 'sph-hor-b')}

        <!-- Shaded true Z-M-S triangle -->
        <polygon points="${triPoly}" fill="#185e4d" fill-opacity="0.11" stroke="none" />

        <!-- Vertical circles (same azimuth for apparent & true!) -->
        ${drawCurve(vertM, 'lsph-vert-f', 'lsph-vert-b')}
        ${drawCurve(vertS, 'lsph-vert-f', 'lsph-vert-b')}

        <!-- Apparent Distance Da (amber dashed) & Cleared Distance D (teal solid) -->
        ${drawCurve(arcDa, 'lsph-da-f', 'lsph-da-b')}
        ${drawCurve(arcD, 'lsph-d-f', 'lsph-d-b')}

        <!-- Highlighted vertical shift vectors (Moon UP by PA-R, Other DOWN by R-PA) -->
        ${drawCurve(shiftM, 'lsph-shift-m', 'lsph-shift-m')}
        ${drawCurve(shiftS, 'lsph-shift-s', 'lsph-shift-s')}

        ${cardinals}

        <!-- Arc Labels -->
        <text x="${midDa.x.toFixed(1)}" y="${(midDa.y + 15).toFixed(1)}" text-anchor="middle" class="sph-side-lbl lsph-lbl-da">Da = ${M.fmtDM(ctx.daDeg, 1)}</text>
        <text x="${midD.x.toFixed(1)}" y="${(midD.y - 8).toFixed(1)}" text-anchor="middle" class="sph-side-lbl lsph-lbl-d">D = ${M.fmtDM(ctx.dClearedDeg, 1)}</text>

        <!-- Zenith Z -->
        <circle cx="${pZ.x.toFixed(1)}" cy="${pZ.y.toFixed(1)}" r="5" fill="#13293d" stroke="#fff" stroke-width="1.4" />
        <text x="${pZ.x.toFixed(1)}" y="${(pZ.y - 10).toFixed(1)}" text-anchor="middle" class="sph-vtx" fill="#13293d">Z (ΔZ = ${ctx.exactClear.deltaZDeg.toFixed(1)}° invariant)</text>

        <!-- Apparent Ma & True M -->
        <circle cx="${pMa.x.toFixed(1)}" cy="${pMa.y.toFixed(1)}" r="4.5" fill="#fffdf8" stroke="#b27b14" stroke-width="2" />
        <circle cx="${pM.x.toFixed(1)}" cy="${pM.y.toFixed(1)}" r="6" fill="#185e4d" stroke="#fffdf8" stroke-width="1.6" />
        <text x="${(pM.x + (pM.x < cx ? -10 : 10)).toFixed(1)}" y="${(pM.y - 6).toFixed(1)}" text-anchor="${pM.x < cx ? 'end' : 'start'}" class="sph-vtx" fill="#124d3f">☾ M (+${ctx.t2.totalCorrMin.toFixed(1)}′ ↑)</text>
        ${exaggerateShift ? `<text x="${(pMa.x + (pMa.x < cx ? -9 : 9)).toFixed(1)}" y="${(pMa.y + 12).toFixed(1)}" text-anchor="${pMa.x < cx ? 'end' : 'start'}" class="sph-side-lbl lsph-lbl-da">Ma ${ctx.maDeg.toFixed(1)}°</text>` : ''}

        <!-- Apparent Sa & True S -->
        <circle cx="${pSa.x.toFixed(1)}" cy="${pSa.y.toFixed(1)}" r="4.5" fill="#fffdf8" stroke="#b27b14" stroke-width="2" />
        <circle cx="${pS.x.toFixed(1)}" cy="${pS.y.toFixed(1)}" r="5.5" fill="#a93829" stroke="#fffdf8" stroke-width="1.6" />
        <text x="${(pS.x + (pS.x < cx ? -10 : 10)).toFixed(1)}" y="${(pS.y + 14).toFixed(1)}" text-anchor="${pS.x < cx ? 'end' : 'start'}" class="sph-vtx" fill="#8b281c">${otherShort} S (−${ctx.t3.corrMin.toFixed(1)}′ ↓)</text>
        ${exaggerateShift ? `<text x="${(pSa.x + (pSa.x < cx ? -9 : 9)).toFixed(1)}" y="${(pSa.y - 7).toFixed(1)}" text-anchor="${pSa.x < cx ? 'end' : 'start'}" class="sph-side-lbl lsph-lbl-da">Sa ${ctx.saDeg.toFixed(1)}°</text>` : ''}

        <text x="${cx}" y="${H - 10}" text-anchor="middle" class="sph-caption">
          Drag to rotate · ${exaggerateShift ? 'Shifts exaggerated 10× for clarity' : 'True 1× angular scale'} · Clearing shift: ${M.fmtSignedMin((ctx.dClearedDeg - ctx.daDeg) * 60, 1)}
        </text>
      </svg>`;
  }

  /**
   * Dual-panel SVG:
   *  (A) Hourly Lunar Clock D(t) interpolating Cleared D -> Computed GMT vs Watch GMT
   *  (B) Sextant Limb Contact & Low-Altitude Oblique Flattening (Table 6).
   */
  function renderLunarClockAndLimb(ctx) {
    const W = 560, H = 480;
    const { hr1Info, hr2Info, d1Deg, d2Deg, dClearedDeg, jdHr1, dT, params, otherWatch } = ctx;

    // ── PANEL A: Lunar Distance vs GMT Curve (y: 12 .. 252) ──────────────────
    const pL = 68, pR = 528, pT = 38, pB = 212;
    const pW = pR - pL, pH = pB - pT;

    // Sample exact ephemeris curve across [0, 60] minutes
    const samples = [];
    for (let i = 0; i <= 20; i++) {
      const f = i / 20;
      const jd = jdHr1 + f / 24;
      const mP = LE.getBodyAtJD('moon', jd, dT);
      const oP = LE.getBodyAtJD(params.otherBodyId, jd, dT);
      samples.push({ f, d: LE.exactAngularDistance(mP.gha, mP.dec, oP.gha, oP.dec) });
    }
    const allDs = [...samples.map((s) => s.d), d1Deg, d2Deg, dClearedDeg];
    let dMin = Math.min(...allDs), dMax = Math.max(...allDs);
    const span = Math.max(0.15, dMax - dMin);
    dMin -= span * 0.14;
    dMax += span * 0.14;

    const xOfMin = (m) => pL + (Math.max(-5, Math.min(65, m)) / 60) * pW;
    const yOfDeg = (d) => pB - ((d - dMin) / (dMax - dMin)) * pH;

    const curvePts = samples.map((s) => `${xOfMin(s.f * 60).toFixed(1)},${yOfDeg(s.d).toFixed(1)}`).join(' ');
    const x0 = xOfMin(0), x60 = xOfMin(60);
    const yD1 = yOfDeg(d1Deg), yD2 = yOfDeg(d2Deg);
    const yCle = yOfDeg(dClearedDeg);

    const compMin = ctx.elapsedSecStark / 60;
    const watchMin = ((ctx.jdWatch - jdHr1) * 24) * 60;
    const xComp = xOfMin(compMin);
    const xWatch = xOfMin(watchMin);

    // X ticks every 15m
    let xTicks = '';
    for (let m = 0; m <= 60; m += 15) {
      const x = xOfMin(m);
      const lbl = m === 60 ? `${M.pad2(hr2Info.h)}:00` : `${M.pad2(hr1Info.h)}:${M.pad2(m)}`;
      xTicks += `<line x1="${x.toFixed(1)}" y1="${pT}" x2="${x.toFixed(1)}" y2="${pB}" class="ps-grid" />
        <text x="${x.toFixed(1)}" y="${pB + 15}" text-anchor="middle" class="ps-axis-lbl">${lbl}</text>`;
    }

    // Y ticks (4 evenly spaced)
    let yTicks = '';
    for (let i = 0; i <= 3; i++) {
      const val = dMin + ((dMax - dMin) * i) / 3;
      const y = yOfDeg(val);
      yTicks += `<line x1="${pL}" y1="${y.toFixed(1)}" x2="${pR}" y2="${y.toFixed(1)}" class="ps-grid" />
        <text x="${pL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="ps-axis-lbl">${M.fmtDM(val, 0)}</text>`;
    }

    // ── PANEL B: Limb Geometry & Table 6 Oblique Flattening (y: 268 .. 468) ──
    const bTop = 266, bMidY = 368;
    const isSun = otherWatch.kind === 'sun';
    const isNear = params.moonDistLimb === 'near';

    // Left sub-card (x: 18..276): Sextant Limb Contact
    // Right sub-card (x: 288..542): Low-Altitude Refraction Flattening (Table 6)
    const lowBodyIsSun = isSun && ctx.saDeg < ctx.maDeg;
    const t6Active = lowBodyIsSun ? ctx.t6Sun : ctx.t6Moon;
    const lowAltVal = lowBodyIsSun ? ctx.saDeg : ctx.maDeg;
    const thetaDeg = t6Active.angleFromVertDeg;
    const flatRx = 42;
    const flatRy = Math.max(25, flatRx * (1 - Math.min(0.38, t6Active.deltaVertMin * 1.1)));
    const exCx = 415, exCy = 374;
    const rayX = exCx + 60 * sinD(thetaDeg);
    const rayY = exCy - 60 * cosD(thetaDeg);

    const watchErrTxt = `${ctx.watchErrorSecStark >= 0 ? '+' : '−'}${Math.abs(Math.round(ctx.watchErrorSecStark))}s`;

    return `
      <svg viewBox="0 0 ${W} ${H}" class="plotting-sheet-svg" role="img" aria-label="Lunar Clock GMT Interpolation and Limb Geometry">
        <rect x="0" y="0" width="${W}" height="${H}" class="ps-paper" rx="4" />

        <!-- PANEL A HEADER -->
        <text x="${pL}" y="22" class="ps-title">A · THE LUNAR CLOCK — INTERPOLATING CLEARED D TO GMT (${M.pad2(hr1Info.h)}h–${M.pad2(hr2Info.h)}h UTC)</text>
        <rect x="${pL}" y="${pT}" width="${pW}" height="${pH}" fill="#fffdf8" stroke="#85929c" stroke-width="1" />
        ${xTicks}
        ${yTicks}

        <!-- Linear Stark Chord (D#1 -> D#2) & Exact Ephemeris Curve -->
        <line x1="${x0.toFixed(1)}" y1="${yD1.toFixed(1)}" x2="${x60.toFixed(1)}" y2="${yD2.toFixed(1)}" stroke="#b27b14" stroke-width="1.6" stroke-dasharray="5,3" />
        <polyline points="${curvePts}" fill="none" stroke="#102437" stroke-width="2.2" />

        <!-- Cleared D horizontal guide & Computed GMT drop line -->
        <line x1="${pL}" y1="${yCle.toFixed(1)}" x2="${xComp.toFixed(1)}" y2="${yCle.toFixed(1)}" stroke="#185e4d" stroke-width="1.8" stroke-dasharray="4,2" />
        <line x1="${xComp.toFixed(1)}" y1="${yCle.toFixed(1)}" x2="${xComp.toFixed(1)}" y2="${pB}" stroke="#185e4d" stroke-width="2.2" />

        <!-- Watch GMT marker & error bracket -->
        <line x1="${xWatch.toFixed(1)}" y1="${pT}" x2="${xWatch.toFixed(1)}" y2="${pB}" stroke="#a93829" stroke-width="1.6" stroke-dasharray="3,3" />
        ${Math.abs(xComp - xWatch) > 3 ? `
          <rect x="${Math.min(xComp, xWatch).toFixed(1)}" y="${pB - 18}" width="${Math.abs(xComp - xWatch).toFixed(1)}" height="18" fill="#a93829" fill-opacity="0.16" />
          <text x="${((xComp + xWatch) / 2).toFixed(1)}" y="${pB - 5}" text-anchor="middle" class="ps-a-lbl">Δt ${watchErrTxt}</text>
        ` : ''}

        <!-- D#1, D#2, Cleared D points -->
        <circle cx="${x0.toFixed(1)}" cy="${yD1.toFixed(1)}" r="4.5" fill="#102437" stroke="#fff" stroke-width="1.2" />
        <text x="${(x0 + 6).toFixed(1)}" y="${(yD1 + (d2Deg > d1Deg ? 14 : -7)).toFixed(1)}" class="ps-gp-lbl">D#1 ${M.fmtDM(d1Deg, 1)}</text>

        <circle cx="${x60.toFixed(1)}" cy="${yD2.toFixed(1)}" r="4.5" fill="#102437" stroke="#fff" stroke-width="1.2" />
        <text x="${(x60 - 6).toFixed(1)}" y="${(yD2 + (d2Deg > d1Deg ? -8 : 14)).toFixed(1)}" text-anchor="end" class="ps-gp-lbl">D#2 ${M.fmtDM(d2Deg, 1)}</text>

        <circle cx="${xComp.toFixed(1)}" cy="${yCle.toFixed(1)}" r="5.5" fill="#185e4d" stroke="#fff" stroke-width="1.6" />
        <text x="${(pL + 6).toFixed(1)}" y="${(yCle - 6).toFixed(1)}" class="ps-dr-lbl">Cleared D = ${M.fmtDM(dClearedDeg, 1)}</text>

        <text x="${pL}" y="${pB + 32}" class="sph-caption">
          Green: Lunar GMT (${M.pad2(ctx.computedGmtStark.h)}:${M.pad2(ctx.computedGmtStark.m)}:${M.pad2(ctx.computedGmtStark.s)}) · Red: Watch GMT (${M.pad2(params.watchGmtH)}:${M.pad2(params.watchGmtM)}:${M.pad2(Math.round(params.watchGmtS))}) · Rate: ${ctx.rateMinPerHr.toFixed(1)}′/hr
        </text>

        <!-- Divider -->
        <line x1="16" y1="254" x2="${W - 16}" y2="254" stroke="#cfc4ab" stroke-width="1" />

        <!-- PANEL B-LEFT: Sextant Limb Contact -->
        <rect x="16" y="${bTop}" width="260" height="200" fill="#fffdf8" stroke="#c5b89e" rx="4" />
        <text x="26" y="${bTop + 18}" class="ps-title">B · SEXTANT LIMB CONTACT (${isNear ? 'NEAR +' : 'FAR −'})</text>

        <!-- Moon circle + illuminated limb -->
        <circle cx="96" cy="${bMidY}" r="36" fill="#2c3e50" stroke="#102437" stroke-width="1.6" />
        <!-- Illuminated bright limb on right if Near, left if Far -->
        <path d="${isNear ? `M 96,${bMidY - 36} A 36,36 0 0,1 96,${bMidY + 36} A 20,36 0 0,0 96,${bMidY - 36}` : `M 96,${bMidY - 36} A 36,36 0 0,0 96,${bMidY + 36} A 20,36 0 0,1 96,${bMidY - 36}`}" fill="#f7e29c" />
        <circle cx="96" cy="${bMidY}" r="2.2" fill="#fff" />
        <text x="96" y="${bMidY + 50}" text-anchor="middle" class="ps-axis-lbl">Moon (SD ${ctx.t4Used.toFixed(1)}′)</text>

        <!-- Companion body -->
        ${isSun ? `
          <circle cx="210" cy="${bMidY}" r="34" fill="#f7c852" stroke="#9a691b" stroke-width="1.6" />
          <circle cx="210" cy="${bMidY}" r="2.2" fill="#5f3f06" />
          <text x="210" y="${bMidY + 50}" text-anchor="middle" class="ps-axis-lbl">Sun (SD ${ctx.t5Used.toFixed(1)}′)</text>
        ` : `
          <polygon points="214,${bMidY - 9} 216.5,${bMidY - 2.5} 223,${bMidY - 2.5} 217.8,${bMidY + 1.8} 219.8,${bMidY + 8.5} 214,${bMidY + 4.3} 208.2,${bMidY + 8.5} 210.2,${bMidY + 1.8} 205,${bMidY - 2.5} 211.5,${bMidY - 2.5}" fill="#a93829" stroke="#102437" stroke-width="0.9" />
          <text x="214" y="${bMidY + 50}" text-anchor="middle" class="ps-axis-lbl">${otherWatch.label}</text>
        `}

        <!-- Measured Ds bracket vs Center-to-Center Da bracket -->
        <line x1="${isNear ? 132 : 60}" y1="${bMidY - 46}" x2="${isSun ? 176 : 214}" y2="${bMidY - 46}" stroke="#a93829" stroke-width="2" />
        <text x="${isNear ? (isSun ? 154 : 173) : 137}" y="${bMidY - 51}" text-anchor="middle" class="ps-a-lbl">Measured Ds</text>

        <line x1="96" y1="${bMidY + 62}" x2="${isSun ? 210 : 214}" y2="${bMidY + 62}" stroke="#185e4d" stroke-width="2" stroke-dasharray="4,2" />
        <text x="155" y="${bMidY + 76}" text-anchor="middle" class="ps-dr-lbl">Da = Ds ${isNear ? '+' : '−'} ${ctx.netSdRounded.toFixed(1)}′</text>

        <!-- PANEL B-RIGHT: Table 6 Low-Altitude Oblique Flattening -->
        <rect x="288" y="${bTop}" width="256" height="200" fill="#fffdf8" stroke="#c5b89e" rx="4" />
        <text x="298" y="${bTop + 18}" class="ps-title">C · TABLE 6 OBLIQUE CONTRACTION</text>

        <!-- Vertical reference line & horizon -->
        <line x1="${exCx}" y1="${exCy - 66}" x2="${exCx}" y2="${exCy + 56}" stroke="#85929c" stroke-width="1" stroke-dasharray="3,3" />
        <text x="${exCx + 4}" y="${exCy - 56}" class="ps-axis-lbl">Vertical</text>
        <line x1="316" y1="${exCy + 52}" x2="514" y2="${exCy + 52}" stroke="#245370" stroke-width="1.4" />

        <!-- True circular disk (dashed) vs Refracted flattened ellipse -->
        <circle cx="${exCx}" cy="${exCy}" r="${flatRx}" fill="none" stroke="#9a691b" stroke-width="1.2" stroke-dasharray="4,3" />
        <ellipse cx="${exCx}" cy="${exCy}" rx="${flatRx}" ry="${flatRy.toFixed(1)}" fill="#f7e29c" fill-opacity="0.55" stroke="#102437" stroke-width="1.8" />

        <!-- Direction ray toward companion body at angle theta from vertical -->
        <line x1="${exCx}" y1="${exCy}" x2="${rayX.toFixed(1)}" y2="${rayY.toFixed(1)}" stroke="#a93829" stroke-width="2" />
        <circle cx="${rayX.toFixed(1)}" cy="${rayY.toFixed(1)}" r="3.5" fill="#a93829" />
        <text x="${(exCx + 18).toFixed(1)}" y="${(exCy - 22).toFixed(1)}" class="ps-a-lbl">θ=${thetaDeg.toFixed(0)}°</text>

        <text x="416" y="${bTop + 178}" text-anchor="middle" class="sph-caption">
          Low alt ${lowAltVal.toFixed(1)}° · Contraction = −${ctx.t6Used.toFixed(2)}′ (ΔRv·cos²θ)
        </text>
        <text x="416" y="${bTop + 193}" text-anchor="middle" class="ps-axis-lbl" fill="${ctx.t6Used >= 0.05 ? '#a93829' : '#394652'}">
          ${ctx.t6Used >= 0.05 ? 'Active low-altitude correction!' : 'Minimal above 20° altitude'}
        </text>
      </svg>`;
  }

  CelNav.LunarDiagrams = {
    renderLunarSphere,
    renderLunarClockAndLimb
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
