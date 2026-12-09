/**
 * formulaDocs.js — Live-substituted inline Formula & Mini-Table cards placed directly
 * beneath each matching Form 104 section (Boxes 1, 2, 3, and 4–6), visually linked via
 * callout tags (1a, 1b, 1c, 2a, 2b, 3a, 3b, 3c, 4a, 5a, 6a).
 *
 * Simplified to Pub. 229 (Marine Navigation, 0.1′ precision, 0°–90° declination coverage)
 * with a concise note explaining how Pub. 249 relates mathematically.
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const TG = CelNav.TableGen;

  /** Pretty stacked HTML/CSS fraction helper. */
  const frac = (num, den) =>
    `<span class="mfrac"><span class="mnum">${num}</span><span class="mden">${den}</span></span>`;

  /** Wrap a formula card with a matching link badge so hover/click highlights the exact Form 104 cells. */
  function card(linkId, sourceKind, title, subtitle, bodyHtml, extraClass = '') {
    const kindMeta = {
      calc: { icon: '=', lbl: 'Calculation' },
      table: { icon: 'ƒ', lbl: 'Table Formula' },
      copy: { icon: '↳', lbl: 'Carried' }
    }[sourceKind] || { icon: 'ƒ', lbl: 'Formula' };

    return `
      <section class="fcard fcard-${sourceKind} ${extraClass}" data-flink="${linkId}">
        <header class="fcard-head">
          <span class="ftag ftag-${sourceKind}">${linkId}</span>
          <div class="fcard-titles">
            <h4>${title}</h4>
            ${subtitle ? `<div class="fcard-sub">${subtitle}</div>` : ''}
          </div>
          <span class="fcard-kind kind-${sourceKind}">${kindMeta.icon} ${kindMeta.lbl}</span>
        </header>
        <div class="fcard-body">${bodyHtml}</div>
      </section>`;
  }

  /**
   * BOX 1 INLINE FORMULAE:
   *  [1a] Watch Time -> UTC (+ UT1 / TT / ΔT astronomical scales)
   *  [1b] Dip of the Sea Horizon (Table A2, right column) + mini Dip table
   *  [1c] Apparent Altitude Ha = Hs + IC - DIP
   */
  function renderBox1Formulas(ctx) {
    const { state, utc, dip, alm, usedVals } = ctx;

    const c1a = card(
      '1a',
      'calc',
      'Watch Time → UTC (Timekeeping)',
      'Applies to: WT, WE, ZD → UTC & UTC date',
      `
        <p class="f-prose">The <em>Nautical Almanac</em> is indexed by <strong>UTC</strong> (within 0.9 s of UT1). Earth rotates <code>15′</code> of longitude per minute (<code>0.25′/s</code>), so a 4-second clock error shifts your line of position by <strong>1 nm</strong> at the equator.</p>
        <div class="eq-box">
          <div class="eq-main">UTC = WT + WE <span class="eq-note">(+S / −F)</span> + ZD <span class="eq-note">(+W / −E)</span></div>
          <div class="eq-sub">
            = ${M.pad2(state.wtH)}h ${M.pad2(state.wtM)}m ${M.pad2(state.wtS)}s
            ${state.weSign >= 0 ? '+' : '−'} ${state.weM}m ${state.weS}s
            ${state.zdHours >= 0 ? '+' : '−'} ${Math.abs(state.zdHours)}h
            = <strong>${M.pad2(utc.h)}h ${M.pad2(utc.m)}m ${M.pad2(Math.round(utc.s))}s UTC</strong>
            ${utc.dayShift !== 0 ? `<span class="eq-warn">(${utc.dayShift > 0 ? '+1 day' : '−1 day'} → ${utc.utcDateStr})</span>` : `(${utc.utcDateStr})`}
          </div>
        </div>
        <div class="kv-mini">
          <span>JD<sub>UT</sub>: <b>${alm.jdExact.toFixed(5)}</b></span>
          <span>ΔT = TT−UT1: <b>${alm.deltaT.toFixed(1)} s</b></span>
          <span>JD<sub>TT</sub>: <b>${alm.jdeExact.toFixed(5)}</b></span>
        </div>
        <p class="f-note"><strong>Why ΔT matters:</strong> Earth’s spin (GHA ♈︎) uses <em>UT1 ≈ UTC</em>, while orbital mechanics runs in uniform <em>Terrestrial Time (TT = UT1 + ΔT)</em>. Omitting ΔT shifts the Moon’s GHA by ~<code>0.6′</code>.</p>
      `
    );

    const c1b = card(
      '1b',
      'table',
      'DIP of the Sea Horizon',
      'Applies to: HE → DIP (Almanac Table A2)',
      `
        <p class="f-prose">Standing at height <em>h</em> above the sea drops the visible horizon below the true horizontal plane, making raw sextant angles slightly too large — <strong>DIP is always subtracted</strong>. Standard terrestrial refraction (<code>k = R<sub>E</sub>/R<sub>ray</sub> ≈ 0.165</code>) bends rays downward around Earth’s curve, lifting the horizon by ~8.6% compared to bare geometry (<code>1.063′√h<sub>ft</sub></code>).</p>
        <div class="eq-box">
          <div class="eq-main">DIP = √(1 − k)&thinsp;arccos${frac('R<sub>E</sub>', 'R<sub>E</sub> + h')} ≈ <strong>0.97′√h<sub>ft</sub></strong> ≈ <strong>1.76′√h<sub>m</sub></strong></div>
          <div class="eq-sub">
            h = ${dip.hFeet.toFixed(1)} ft (${dip.hMeters.toFixed(2)} m)<br/>
            Bare geom = −${dip.geomArcmin.toFixed(2)}′<br/>
            Refraction lift = +${dip.refractionSavingsArcmin.toFixed(2)}′<br/>
            Optical horizon = ${dip.horizonDistNM.toFixed(1)} nm<br/>
            ⇒ <strong>DIP = −${dip.dipArcmin.toFixed(2)}′</strong> (rounded: <strong>−${dip.dipRounded.toFixed(1)}′</strong>)
          </div>
        </div>
        <details class="tbl-fold">
          <summary>Show generated Table A2 (DIP) around ${Number(state.heVal).toFixed(1)} ${state.heUnit}</summary>
          ${TG.renderDipTable(state.heVal, state.heUnit)}
        </details>
      `
    );

    const c1c = card(
      '1c',
      'calc',
      'Apparent Altitude (H<sub>a</sub>)',
      'Applies to: Hs + IC − DIP → Ha',
      `
        <p class="f-prose">Removes the two <em>instrument &amp; observer</em> offsets before applying atmospheric refraction in Box 3, because refraction depends on the incoming ray angle <strong>H<sub>a</sub></strong> above the true horizontal.</p>
        <div class="eq-box">
          <div class="eq-main">H<sub>a</sub> = H<sub>s</sub> + IC <span class="eq-note">(+off / −on)</span> − DIP</div>
          <div class="eq-sub">
            = ${M.fmtDM(usedVals.hsDeg, 1)}
            ${usedVals.icMin >= 0 ? '+' : '−'} ${Math.abs(usedVals.icMin).toFixed(1)}′
            − ${usedVals.dipMin.toFixed(1)}′
            = <strong>${M.fmtDM(usedVals.haDeg, 1)}</strong>
          </div>
        </div>
        <p class="f-note"><strong>Classic mnemonic:</strong> <em>“If it’s on the arc, take it off (−); if it’s off the arc, put it on (+).”</em></p>
      `
    );

    return `<div class="fband-grid cols-3-b1">${c1a}${c1b}${c1c}</div>`;
  }

  /**
   * BOX 2 INLINE FORMULAE:
   *  [2a] Nautical Almanac Daily Page ephemeris model for the active body (Sun / Moon / Planet / Star)
   *  [2b] Hourly rate columns (v, d, HP) & live mini Daily Page table
   */
  function renderBox2Formulas(ctx) {
    const { utc, alm } = ctx;
    let bodyDetail = '';

    const fmtS = (v, d, u = '') => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}${u}`;
    const fmtOp = (v, d, u = '') => `${v >= 0 ? '+' : '−'} ${Math.abs(v).toFixed(d)}${u}`;

    if (alm.kind === 'sun') {
      const r = alm.rawHr;
      const T2 = r.T * r.T;
      const L0_t1 = 36000.76983 * r.T;
      const L0_t2 = 0.0003032 * T2;
      const M_t1 = 35999.05029 * r.T;
      const M_t2 = -0.0001537 * T2;
      const e_t1 = -0.000042037 * r.T;
      const e_t2 = -0.0000001267 * T2;
      const yRA = M.cosD(r.eps) * M.sinD(r.lambda);
      const xRA = M.cosD(r.lambda);
      const sinDec = M.sinD(r.eps) * M.sinD(r.lambda);

      bodyDetail = `
        <div class="eq-box">
          <div class="eq-label">Active Body: Sun — Keplerian Orbit + Equation of Center (Meeus Ch. 25, ~0.05′)</div>
          <div class="eq-main">T = ${frac('JD<sub>TT</sub> − 2451545.0', '36525')}</div>
          <div class="eq-main">L<sub>0</sub> = (280.46646° + 36000.76983°&thinsp;T + 0.0003032°&thinsp;T²) mod 360°</div>
          <div class="eq-main">M = (357.52911° + 35999.05029°&thinsp;T − 0.0001537°&thinsp;T²) mod 360°</div>
          <div class="eq-main">e = 0.016708634 − 0.000042037&thinsp;T − 0.0000001267&thinsp;T²</div>
          <div class="eq-main">C = (1.914602° − 0.004817°&thinsp;T − 0.000014°&thinsp;T²)&thinsp;sin M + (0.019993° − 0.000101°&thinsp;T)&thinsp;sin 2M + 0.000289°&thinsp;sin 3M</div>
          <div class="eq-main">☉ = (L<sub>0</sub> + C) mod 360°</div>
          <div class="eq-main">ν = (M + C) mod 360°</div>
          <div class="eq-main">R = ${frac('1.000001018&thinsp;(1 − e²)', '1 + e&thinsp;cos ν')}</div>
          <div class="eq-main">λ<sub>app</sub> = (☉ + Δψ − ${frac('20.4898″', 'R')} + Δλ<sub>pert</sub>) mod 360°</div>
          <div class="eq-main">α = atan2(cos ε&thinsp;sin λ<sub>app</sub>, cos λ<sub>app</sub>)</div>
          <div class="eq-main">δ = arcsin(sin ε&thinsp;sin λ<sub>app</sub>)</div>
          <div class="eq-main">GHA<sub>☉</sub> = (GAST − α) mod 360°</div>
          <div class="eq-main">SD = ${frac('15.9939′', 'R')}</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>T</strong> <span class="eq-ann">(Julian centuries since J2000.0, TT)</span> = (${alm.jdeHr.toFixed(5)} − 2451545.0) / 36525 = ${r.T.toFixed(8)}</div>
            <div class="eq-row"><strong>L<sub>0</sub></strong> <span class="eq-ann">(Sun geometric mean longitude)</span> = (280.46646° ${fmtOp(L0_t1, 4, '°')} ${fmtOp(L0_t2, 5, '°')}) mod 360° = ${r.L0.toFixed(4)}°</div>
            <div class="eq-row"><strong>M</strong> <span class="eq-ann">(Sun mean anomaly)</span> = (357.52911° ${fmtOp(M_t1, 4, '°')} ${fmtOp(M_t2, 5, '°')}) mod 360° = ${r.M.toFixed(4)}°</div>
            <div class="eq-row"><strong>e</strong> <span class="eq-ann">(Earth orbital eccentricity)</span> = 0.016708634 ${fmtOp(e_t1, 9)} ${fmtOp(e_t2, 9)} = ${r.e.toFixed(7)}</div>
            <div class="eq-row"><strong>C</strong> <span class="eq-ann">(Equation of the center)</span> = (${fmtS(r.c1, 4, '°')}) ${fmtOp(r.c2, 4, '°')} ${fmtOp(r.c3, 4, '°')} = ${fmtS(r.C, 4, '°')}</div>
            <div class="eq-row"><strong>☉</strong> <span class="eq-ann">(Sun true geometric longitude, L<sub>0</sub> + C)</span> = (${r.L0.toFixed(4)}° ${fmtOp(r.C, 4, '°')}) mod 360° = ${r.trueLong.toFixed(4)}°</div>
            <div class="eq-row"><strong>ν</strong> <span class="eq-ann">(Sun true anomaly, M + C)</span> = (${r.M.toFixed(4)}° ${fmtOp(r.C, 4, '°')}) mod 360° = ${r.trueAnom.toFixed(4)}°</div>
            <div class="eq-row"><strong>R</strong> <span class="eq-ann">(Earth–Sun radius vector)</span> = 1.000001018(1 − ${r.e.toFixed(7)}²) / (1 + ${r.e.toFixed(7)}·cos ${r.trueAnom.toFixed(4)}°) = ${r.R.toFixed(5)} AU</div>
            <div class="eq-row"><strong>Δψ</strong> <span class="eq-ann">(Nutation in longitude, Meeus Ch. 22)</span> = ${fmtS(r.dPsi, 5, '°')} (${fmtS(r.dPsiArcsec, 2, '″')})</div>
            <div class="eq-row"><strong>Δλ<sub>ab</sub></strong> <span class="eq-ann">(Annual aberration, −20.4898″ / R)</span> = −20.4898″ / ${r.R.toFixed(5)} = ${fmtS(r.aberrationDeg, 5, '°')} (${fmtS(r.aberrationDeg * 3600, 2, '″')})</div>
            <div class="eq-row"><strong>Δλ<sub>pert</sub></strong> <span class="eq-ann">(Planetary perturbations: Venus, Jupiter, Moon)</span> = ${fmtS(r.pertDeg, 5, '°')} (${fmtS(r.pertDeg * 3600, 2, '″')})</div>
            <div class="eq-row"><strong>λ<sub>app</sub></strong> <span class="eq-ann">(Sun apparent ecliptic longitude)</span> = (${r.trueLong.toFixed(4)}° ${fmtOp(r.dPsi, 5, '°')} ${fmtOp(r.aberrationDeg, 5, '°')} ${fmtOp(r.pertDeg, 5, '°')}) mod 360° = ${r.lambda.toFixed(4)}°</div>
            <div class="eq-row"><strong>ε</strong> <span class="eq-ann">(True obliquity of the ecliptic, ε<sub>0</sub> + Δε, Meeus Ch. 22)</span> = ${r.eps0.toFixed(5)}° ${fmtOp(r.dEps, 5, '°')} = ${r.eps.toFixed(5)}°</div>
            <div class="eq-row"><strong>α</strong> <span class="eq-ann">(Apparent right ascension)</span> = atan2(cos ${r.eps.toFixed(4)}°·sin ${r.lambda.toFixed(4)}°, cos ${r.lambda.toFixed(4)}°) = atan2(${yRA < 0 ? '−' : ''}${Math.abs(yRA).toFixed(6)}, ${xRA < 0 ? '−' : ''}${Math.abs(xRA).toFixed(6)}) = ${r.ra.toFixed(4)}° (${M.fmtHMS(r.ra)})</div>
            <div class="eq-row"><strong>δ</strong> <span class="eq-ann">(Apparent declination)</span> = arcsin(sin ${r.eps.toFixed(4)}°·sin ${r.lambda.toFixed(4)}°) = arcsin(${sinDec < 0 ? '−' : ''}${Math.abs(sinDec).toFixed(6)}) = ${fmtS(r.dec, 4, '°')} (${M.fmtDM(alm.decHr, 1, 'N', 'S')})</div>
            <div class="eq-row"><strong>GAST (${M.pad2(utc.h)}h)</strong> <span class="eq-ann">(Greenwich Apparent Sidereal Time = GHA ♈&#xFE0E;)</span> = ${alm.stHr.gast.toFixed(4)}° (${M.fmtDM360(alm.stHr.gast, 1)})</div>
            <div class="eq-row eq-row-out">⇒ <strong>GHA hr</strong> <span class="eq-ann">(Greenwich Hour Angle)</span> = (${alm.stHr.gast.toFixed(4)}° − ${r.ra.toFixed(4)}°) mod 360° = ${alm.ghaHr.toFixed(4)}° = <strong>${M.fmtDM360(alm.ghaHr, 1)}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>Dec hr</strong> <span class="eq-ann">(Apparent declination)</span> = ${fmtS(r.dec, 4, '°')} = <strong>${M.fmtDM(alm.decHr, 1, 'N', 'S')}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>SD</strong> <span class="eq-ann">(Orbital semi-diameter)</span> = 15.9939′ / ${r.R.toFixed(5)} = <strong>${alm.sdMin.toFixed(2)}′</strong></div>
          </div>
        </div>`;
    } else if (alm.kind === 'moon') {
      const r = alm.rawHr;
      bodyDetail = `
        <div class="eq-box">
          <div class="eq-label">Active Body: Moon — 120-Term ELP-2000/82 Series (Meeus Ch. 47, ~0.15′)</div>
          <div class="eq-main">λ = L′ + ∑ S<sub>l</sub> sin(c<sub>D</sub>D + c<sub>M</sub>M + c<sub>M′</sub>M′ + c<sub>F</sub>F) + Δψ</div>
          <div class="eq-main">β = ∑ S<sub>b</sub> sin(c<sub>D</sub>D + c<sub>M</sub>M + c<sub>M′</sub>M′ + c<sub>F</sub>F)</div>
          <div class="eq-main">Δ = 385,000.56 km + ∑ S<sub>r</sub> cos(c<sub>D</sub>D + c<sub>M</sub>M + c<sub>M′</sub>M′ + c<sub>F</sub>F)</div>
          <div class="eq-main">GHA<sub>☾</sub> = (GAST − α) mod 360°</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>D</strong> <span class="eq-ann">(Moon mean elongation from Sun)</span> = ${r.D.toFixed(2)}°</div>
            <div class="eq-row"><strong>M</strong> <span class="eq-ann">(Sun mean anomaly)</span> = ${r.M.toFixed(2)}°</div>
            <div class="eq-row"><strong>M′</strong> <span class="eq-ann">(Moon mean anomaly)</span> = ${r.Mp.toFixed(2)}°</div>
            <div class="eq-row"><strong>F</strong> <span class="eq-ann">(Moon argument of latitude)</span> = ${r.F.toFixed(2)}°</div>
            <div class="eq-row"><strong>Δ</strong> <span class="eq-ann">(Earth–Moon center-to-center distance)</span> = <strong>${r.distKm.toFixed(0)} km</strong></div>
            <div class="eq-row"><strong>GAST (${M.pad2(utc.h)}h)</strong> <span class="eq-ann">(Greenwich Apparent Sidereal Time)</span> = ${alm.stHr.gast.toFixed(4)}° (${M.fmtDM360(alm.stHr.gast, 1)})</div>
            <div class="eq-row"><strong>α</strong> <span class="eq-ann">(Apparent right ascension)</span> = ${r.ra.toFixed(4)}° (${M.fmtHMS(r.ra)})</div>
            <div class="eq-row"><strong>δ</strong> <span class="eq-ann">(Apparent declination)</span> = ${fmtS(r.dec, 4, '°')} (${M.fmtDM(alm.decHr, 1, 'N', 'S')})</div>
            <div class="eq-row eq-row-out">⇒ <strong>GHA hr</strong> <span class="eq-ann">(Greenwich Hour Angle)</span> = (${alm.stHr.gast.toFixed(4)}° − ${r.ra.toFixed(4)}°) mod 360° = <strong>${M.fmtDM360(alm.ghaHr, 1)}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>Dec hr</strong> <span class="eq-ann">(Apparent declination)</span> = <strong>${M.fmtDM(alm.decHr, 1, 'N', 'S')}</strong></div>
          </div>
        </div>`;
    } else if (alm.kind === 'planet') {
      const r = alm.rawHr;
      bodyDetail = `
        <div class="eq-box">
          <div class="eq-label">Active Body: ${alm.label} — JPL Standish (1800–2050) + Kepler’s Equation</div>
          <div class="eq-main">M = E − e&thinsp;sin E &nbsp;<span class="eq-note">(Newton–Raphson)</span></div>
          <div class="eq-main"><strong>r</strong><sub>geo</sub> = <strong>r</strong><sub>planet</sub>(t − τ) − <strong>r</strong><sub>Earth</sub>(t)</div>
          <div class="eq-main">τ = Δ / c &nbsp;<span class="eq-note">(light-time delay)</span></div>
          <div class="eq-main">GHA = (GAST − α<sub>app</sub>) mod 360°</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>a</strong> <span class="eq-ann">(Heliocentric semi-major axis)</span> = ${r.helio.a.toFixed(4)} AU</div>
            <div class="eq-row"><strong>e</strong> <span class="eq-ann">(Orbital eccentricity)</span> = ${r.helio.e.toFixed(5)}</div>
            <div class="eq-row"><strong>M</strong> <span class="eq-ann">(Mean anomaly)</span> = ${r.helio.M.toFixed(2)}°</div>
            <div class="eq-row"><strong>E</strong> <span class="eq-ann">(Eccentric anomaly)</span> = ${r.helio.E.toFixed(2)}°</div>
            <div class="eq-row"><strong>Δ</strong> <span class="eq-ann">(Geocentric distance)</span> = <strong>${r.distAU.toFixed(4)} AU</strong></div>
            <div class="eq-row"><strong>τ</strong> <span class="eq-ann">(Light-time delay, Δ / c)</span> = ${(r.tauDays * 1440).toFixed(1)} min</div>
            <div class="eq-row"><strong>Phase</strong> <span class="eq-ann">(Sun–planet–Earth phase angle; Jupiter/Saturn add 5:2 resonance terms)</span> = ${r.phaseAngle.toFixed(1)}°</div>
            <div class="eq-row"><strong>GAST (${M.pad2(utc.h)}h)</strong> <span class="eq-ann">(Greenwich Apparent Sidereal Time)</span> = ${alm.stHr.gast.toFixed(4)}° (${M.fmtDM360(alm.stHr.gast, 1)})</div>
            <div class="eq-row"><strong>α<sub>app</sub></strong> <span class="eq-ann">(Apparent right ascension)</span> = ${r.ra.toFixed(4)}° (${M.fmtHMS(r.ra)})</div>
            <div class="eq-row"><strong>δ<sub>app</sub></strong> <span class="eq-ann">(Apparent declination)</span> = ${fmtS(r.dec, 4, '°')} (${M.fmtDM(alm.decHr, 1, 'N', 'S')})</div>
            <div class="eq-row eq-row-out">⇒ <strong>GHA hr</strong> <span class="eq-ann">(Greenwich Hour Angle)</span> = (${alm.stHr.gast.toFixed(4)}° − ${r.ra.toFixed(4)}°) mod 360° = <strong>${M.fmtDM360(alm.ghaHr, 1)}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>Dec hr</strong> <span class="eq-ann">(Apparent declination)</span> = <strong>${M.fmtDM(alm.decHr, 1, 'N', 'S')}</strong></div>
          </div>
        </div>`;
    } else {
      const r = alm.rawHr;
      bodyDetail = `
        <div class="eq-box">
          <div class="eq-label">Active Body: Star (${alm.label}) — Sidereal Time + Hipparcos Precession</div>
          <div class="eq-main">GMST = 280.460618° + 360.98564737°(JD<sub>UT</sub> − 2451545) + 0.000388°&thinsp;T²</div>
          <div class="eq-main">GHA ♈&#xFE0E; = GAST = GMST + Δψ&thinsp;cos ε</div>
          <div class="eq-main">SHA<sub>★</sub> = (360° − α<sub>app</sub>) mod 360°</div>
          <div class="eq-sub">
            <div class="eq-row"><span class="eq-ann">Tabulating one rotating equinox (♈&#xFE0E;) + fixed SHA<sub>★</sub> shrinks 57 hourly star tables into one.</span></div>
            <div class="eq-row"><strong>Δt</strong> <span class="eq-ann">(Epoch offset from J2000.0; proper motion + nutation + 20.50″ aberration)</span> = +${r.yearsFromJ2000.toFixed(2)} yr</div>
            <div class="eq-row"><strong>ζ</strong> <span class="eq-ann">(IAU 1976 equatorial precession angle)</span> = ${(r.prec.zeta * 60).toFixed(1)}′</div>
            <div class="eq-row"><strong>θ</strong> <span class="eq-ann">(IAU 1976 pole inclination precession angle)</span> = ${(r.prec.theta * 60).toFixed(1)}′</div>
            <div class="eq-row"><strong>α<sub>app</sub></strong> <span class="eq-ann">(Apparent right ascension)</span> = ${r.ra.toFixed(4)}° (${M.fmtHMS(r.ra)})</div>
            <div class="eq-row eq-row-out">⇒ <strong>GHA ♈&#xFE0E; hr</strong> <span class="eq-ann">(Greenwich Hour Angle of Aries)</span> = <strong>${M.fmtDM360(alm.ghaHr, 1)}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>SHA</strong> <span class="eq-ann">(Sidereal Hour Angle, 360° − α<sub>app</sub>)</span> = <strong>${M.fmtDM360(alm.shaDeg, 1)}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>Dec</strong> <span class="eq-ann">(Apparent declination)</span> = ${fmtS(r.dec, 4, '°')} = <strong>${M.fmtDM(alm.decHr, 1, 'N', 'S')}</strong></div>
          </div>
        </div>`;
    }

    const c2a = card(
      '2a',
      'table',
      `Daily Page Ephemeris — Whole Hour (${M.pad2(utc.h)}:00:00 UTC)`,
      'Applies to: GHA hr. & Dec hr (Almanac Daily Page)',
      `
        <p class="f-prose">Every body’s Greenwich Hour Angle is Earth’s instantaneous spin angle relative to the vernal equinox (<strong>GAST = GHA ♈︎</strong>) minus its apparent right ascension <strong>α</strong>. Official printed almanacs precompute these via JPL planetary/lunar integrations.</p>
        ${bodyDetail}
        <details class="tbl-fold">
          <summary>Other body ephemeris models (Sun / Moon / Planets / Stars summary)</summary>
          <ul class="f-list">
            <li><strong>Sun:</strong> Elliptical Kepler orbit (<code>e ≈ 0.0167</code>) + Equation of Center <code>C</code>, nutation <code>Δψ</code>, aberration <code>−20.49″/R</code>, rotated by obliquity <code>ε ≈ 23.44°</code>.</li>
            <li><strong>Moon:</strong> 120-term ELP-2000/82 Fourier series in Delaunay angles <code>(D, M, M′, F)</code>; <code>HP = arcsin(R<sub>E</sub>/Δ)</code> ranges <code>53.9′–61.5′</code>.</li>
            <li><strong>Planets (Venus, Mars, Jupiter, Saturn):</strong> Solve <code>M = E − e sin E</code>, subtract Earth + lunar barycenter wobble, iterate light-time <code>τ = Δ/c</code>, add Jupiter/Saturn 5:2 mutual perturbations.</li>
            <li><strong>Stars (57 Nautical Almanac Selected Stars + Polaris):</strong> Proper motion + IAU precession matrix <code>(ζ, z, θ)</code> + nutation + annual aberration.</li>
          </ul>
        </details>
      `
    );

    const c2b = card(
      '2b',
      'table',
      'Hourly Rates (v, d) &amp; Horizontal Parallax (HP)',
      'Applies to: v, d, and HP columns',
      `
        <div class="eq-box">
          <div class="eq-main">v = (GHA<sub>h+1</sub> − GHA<sub>h</sub>) − Base Rate, &nbsp;&nbsp; d = |Dec<sub>h+1</sub>| − |Dec<sub>h</sub>|</div>
          <div class="eq-main">HP = arcsin${frac('R<sub>E</sub>', 'Δ')} &nbsp;<span class="eq-note">(Moon: 53.9′–61.5′; planets: 8.794″ / Δ<sub>AU</sub>)</span></div>
          <div class="eq-sub">
            Actual ΔGHA = <strong>${M.fmtDM(alm.actualGhaStepDeg, 2)}/hr</strong><br/>
            ${alm.kind === 'sun'
              ? 'v = <strong>omitted</strong> (Sun is always within ±0.25′/hr of 15°)'
              : alm.kind === 'star'
                ? 'v = <strong>0</strong> (constant sidereal rate 15°02.46′/hr)'
                : `<strong>v = ${M.fmtSignedMin(alm.vMin, 1)}</strong> (excess over ${alm.kind === 'moon' ? '14°19.0′' : '15°00.0′'}/hr)`}<br/>
            Dec: ${M.fmtDM(alm.decHr, 1, 'N', 'S')} → ${M.fmtDM(alm.decHrNext, 1, 'N', 'S')}<br/>
            ⇒ <strong>d = ${alm.kind === 'star' ? '0 (constant)' : M.fmtSignedMin(alm.dMin, 1)}</strong>
            ${alm.kind === 'moon' ? `<br/><strong>HP = ${alm.hpMin.toFixed(1)}′</strong> (feeds Box 3 additional alt. corr., tag <code>3c</code>)` : alm.bodyId === 'venus' || alm.bodyId === 'mars' ? `<br/>Planet <strong>HP = ${alm.hpMin.toFixed(2)}′</strong> (feeds Box 3 additional alt. corr.)` : ''}
          </div>
        </div>
        <details class="tbl-fold" open>
          <summary>Live mini-replica: Nautical Almanac Daily Page (${M.formatReadableDate(utc.utcYear, utc.utcMonth, utc.utcDay)})</summary>
          ${TG.renderDailyPageTable(ctx, alm)}
        </details>
      `
    );

    return `<div class="fband-grid cols-2">${c2a}${c2b}</div>`;
  }

  /**
   * BOX 3 INLINE FORMULAE (3 cards aligned directly beneath Left, Middle, Right stacks of Box 3!):
   *  [3a] Left:   Yellow Pages (GHA m.s., v corr. / SHA) + Assumed Longitude (a-Lon -> LHA)
   *  [3b] Middle: Declination d corr. + Pub. 229 Bessel Double Second Difference (DSD) & Curvature Theorem!
   *  [3c] Right:  Altitude Corrections (Bennett Refraction + T/P, Sun SD, Exact Moon Tangent-Ray + −30′ UL)
   */
  function renderBox3Formulas(ctx) {
    const { state, utc, alm, inc, altCorr, ap, sr, usedVals } = ctx;
    const totSec = utc.m * 60 + utc.s;
    const p = sr.pub229;
    const c = altCorr.components;
    const r = altCorr.ref;

    // 3a — Left stack: Yellow pages + a-Lon -> LHA
    const c3a = card(
      '3a',
      'table',
      'Yellow Pages (m, s) &amp; a-Lon → LHA',
      'Applies to: Box 3 Left Column',
      `
        <div class="eq-box">
          <div class="eq-label">1. Linear GHA Increment (${utc.m}m ${utc.s.toFixed(0)}s = ${totSec.toFixed(0)} s)</div>
          <div class="eq-main">ΔGHA = Rate × ${frac('60m + s', '3600')}</div>
          <div class="eq-sub">
            • Sun &amp; Planets: <code>15°00.0′/hr</code><br/>
            • Aries ♈︎ (Stars): <code>15°02.46′/hr</code> = 15° × 366.2422 / 365.2422<br/>
            • Moon: <code>14°19.0′/hr</code> (Earth spin − ~13.2°/day lunar orbit)<br/>
            Active: ${inc.rateDegPerHr.toFixed(5)}° × (${totSec.toFixed(0)}/3600) = <strong>${M.fmtDM(inc.ghaIncDeg, 1)}</strong>
          </div>
          <div class="eq-label">2. Mid-Minute (m + 0.5) Trick for v &amp; d</div>
          <div class="eq-main">corr<sub>v,d</sub> = (v or d) × ${frac('m + 0.5', '60')}</div>
          <div class="eq-sub">
            Evaluates at minute midpoint (${utc.m}.5m) to drop the seconds column (max error &lt; 0.15′).<br/>
            ${alm.kind === 'star'
              ? `Star adds fixed <strong>SHA = ${M.fmtDM360(alm.shaDeg, 1)}</strong> (no v corr).`
              : alm.kind === 'sun'
                ? 'Sun has no v corr (v ≈ 0).'
                : `v corr (midpoint) = <strong>${M.fmtSignedMin(inc.vCorrMidMin, 2)}</strong><br/>v corr (exact) = <strong>${M.fmtSignedMin(inc.vCorrExactMin, 2)}</strong>`}<br/>
            Total GHA = <strong>${M.fmtDM360(usedVals.ghaDeg, 1)}</strong><br/>
            Direct ephemeris GHA = ${M.fmtDM360(alm.ghaExact, 1)}
          </div>
          <div class="eq-label">3. Assumed Longitude (Makes LHA an Integer!)</div>
          <div class="eq-main">LHA = (GHA − a-Lon<sub>W</sub>) or (GHA + a-Lon<sub>E</sub>) mod 360°</div>
          <div class="eq-sub">
            ${ap.aLonHemi === 'W'
              ? `<strong>West rule (“00′ W”):</strong> match GHA min (${M.degToDM360(usedVals.ghaDeg, 1).min.toFixed(1)}′) → subtract → <strong>00.0′</strong>`
              : `<strong>East rule (“60′ E”):</strong> set min = 60′ − ${M.degToDM360(usedVals.ghaDeg, 1).min.toFixed(1)}′ = ${ap.aLonDM.min.toFixed(1)}′ → add → <strong>60.0′</strong>`}<br/>
            a-Lon = <strong>${M.fmtDM(ap.aLonDeg, 1, 'E', 'W')}</strong> (${M.fmtSignedMin(ap.deltaLonMin, 1)} from DR)<br/>
            ⇒ <strong>LHA = ${ap.lhaInt}°</strong>
          </div>
        </div>
        <details class="tbl-fold">
          <summary>Show generated Almanac Yellow Pages (Minute ${utc.m}m)</summary>
          ${TG.renderYellowPagesTable(utc.m, utc.s, alm.kind, alm.vMin, alm.dMin)}
        </details>
      `
    );

    // 3b — Middle stack: Dec d corr + Pub. 229 Bessel DSD Curvature Theorem
    const c3b = card(
      '3b',
      'calc',
      'Dec &amp; Pub. 229 Bessel DSD Curvature',
      'Applies to: Box 3 Middle (Dec & Shaded Pub. 229 Block)',
      `
        <div class="eq-box">
          <div class="eq-label">1. Declination Interpolation</div>
          <div class="eq-sub">
            ${alm.kind === 'star'
              ? `Star declination is constant over an hour: <strong>${M.fmtDM(usedVals.decDeg, 1, 'N', 'S')}</strong>.`
              : `d corr = (${M.fmtSignedMin(alm.dMin, 1)}) × ${state.useMidpoint ? `(${utc.m}+0.5)` : (utc.m + utc.s / 60).toFixed(2)}/60 = <strong>${M.fmtSignedMin(usedVals.dCorrMin, 1)}</strong><br/>⇒ Dec = <strong>${M.fmtDM(usedVals.decDeg, 1, 'N', 'S')}</strong>`}
          </div>
          <div class="eq-label">2. Why “dsd corr.” Has a Permanent + Sign!</div>
          <div class="eq-main">${frac('∂H<sub>c</sub>', '∂δ')} = cos q &nbsp;⇒&nbsp; <strong>${frac('∂²H<sub>c</sub>', '∂δ²')} = −tan(H<sub>c</sub>)&thinsp;sin²(q) ≤ 0</strong></div>
          <p class="f-note" style="margin:3px 0 4px;">For every body <strong>above the horizon</strong> (<code>0° &lt; H<sub>c</sub> &lt; 90°</code>), <code>tan H<sub>c</sub> &gt; 0</code> and <code>sin²q ≥ 0</code> (<em>q</em> = ${sr.exact.qDeg.toFixed(1)}° is the parallactic angle). Thus <em>H<sub>c</sub>(δ)</em> is <strong>always concave downward</strong> — straight chords sag below the true curve, so Bessel’s lift is <strong>always positive (+)</strong>!</p>
          <div class="eq-label">3. Bessel 2nd-Difference Formula (n = Dec min / 60 = ${sr.n.toFixed(4)})</div>
          <div class="eq-main">DSD = d<sub>upper</sub> − d<sub>lower</sub>, &nbsp;&nbsp; <strong>dsd corr. = +${frac('n(1 − n)', '4')}&thinsp;DSD</strong></div>
          <div class="eq-sub">
            Telescoping sum: Δ²H<sub>0</sub> + Δ²H<sub>1</sub> = (d − d<sub>up</sub>) + (d<sub>lo</sub> − d) = −DSD<br/>
            DSD = d<sub>up</sub> (${M.fmtSignedMin(p.dUpper, 1)}) − d<sub>lo</sub> (${M.fmtSignedMin(p.dLower, 1)}) = <strong>${p.dsd.toFixed(1)}′</strong><br/>
            Factor n(1−n)/4 = ${p.besselCoeff.toFixed(4)} (peaks at 1/16 at 30′)<br/>
            ⇒ dsd corr. = <strong>+${p.dsdCorrExact.toFixed(2)}′</strong> (table: <strong>+${p.dsdCorr.toFixed(1)}′</strong>)<br/>
            d. corr. = <strong>${M.fmtSignedMin(p.tensCorr, 1)}</strong> (tens) + <strong>${M.fmtSignedMin(p.unitsCorr, 1)}</strong> (units) + <strong>${p.dsdCorr.toFixed(1)}′</strong> (dsd) = <strong>${M.fmtSignedMin(p.dCorr, 1)}</strong>
          </div>
        </div>
        <div class="kv-mini">
          <span>Linear-only err: <b>${M.fmtSignedMin(p.linearErrorVsExactMin, 2)}</b></span>
          <span>With DSD err: <b>${M.fmtSignedMin(p.errorVsExactMin, 2)}</b></span>
          <span>∂²H/∂δ²: <b>${sr.exact.d2Hc_dDec2_arcminPerDeg2.toFixed(2)}′/°²</b></span>
        </div>
        ${state.presetId === 'high-alt-dsd'
          ? `<p class="f-note"><strong>Notice:</strong> At H<sub>c</sub> ≈ 81.7° (tan H<sub>c</sub> ≈ 6.9) and sin q ≈ 1, linear interpolation falls nearly <strong>1 full nm short</strong> without Bessel’s +0.9′ lift!</p>`
          : `<p class="f-note">Try the <strong>△ High-Alt DSD</strong> preset above to watch <code>DSD</code> jump to <code>14.2′</code> (<code>+0.9′</code>)!</p>`}
      `
    );

    // 3c — Right stack: Altitude Corrections (Ha -> Ho)
    let bodyAltHtml = '';
    if (alm.kind === 'sun') {
      bodyAltHtml = `
        <div class="eq-label">2. Sun Parallax &amp; Semi-Diameter (${alm.limb})</div>
        <div class="eq-main">ΔH<sub>☉</sub> = −R + HP&thinsp;cos H<sub>a</sub> ${c.sdSign > 0 ? '+' : '−'} SD, &nbsp;&nbsp; SD = ${frac('15.994′', 'R<sub>AU</sub>')}</div>
        <div class="eq-sub">
          • Refraction (−R): <strong>${M.fmtSignedMin(c.refraction, 2)}</strong><br/>
          • Parallax (+HP cos H<sub>a</sub>, HP=${c.hpMin.toFixed(3)}′): <strong>+${c.parallax.toFixed(2)}′</strong><br/>
          • SD (${alm.limb}): orbital <strong>${M.fmtSignedMin(c.sdSign * c.exactSD, 2)}</strong> vs seasonal (${c.seasonName.split(' ')[0]}) <strong>${M.fmtSignedMin(c.sdSign * c.seasonalSD, 2)}</strong><br/>
          ⇒ H<sub>o</sub> = ${M.fmtDM(usedVals.haDeg, 1)} ${M.fmtSignedMin(usedVals.totalAltCorrMin, 1)} = <strong>${M.fmtDM(usedVals.hoDeg, 1)}</strong>
        </div>`;
    } else if (alm.kind === 'moon') {
      bodyAltHtml = `
        <div class="eq-label">2. Exact Moon Tangent-Ray Identity (k = 0.27251)</div>
        <div class="eq-main">sin(H<sub>o</sub> − H<sub>1</sub>) = sin(HP)(cos H<sub>1</sub> ${c.sdSign > 0 ? '+' : '−'} k)</div>
        <div class="eq-sub">
          Where <code>H<sub>1</sub> = H<sub>a</sub> − R = ${M.fmtDM(c.h1Deg, 2)}</code>. Captures <strong>parallax, semi-diameter, AND augmentation (+${c.augAmount.toFixed(2)}′)</strong> simultaneously with zero approximation!<br/>
          Two-step check: −R (${c.refraction.toFixed(2)}′) + PA (${c.paCenter.toFixed(2)}′) ${c.sdSign > 0 ? '+' : '−'} SD<sub>aug</sub> (${c.sdAug.toFixed(2)}′) = <strong>${M.fmtSignedMin(c.twoStepSum, 2)}</strong><br/>
          <strong>Why −30′ for Upper Limb?</strong> Almanac splits at HP<sub>0</sub>=54′ (shift ${c.tableShiftOffset.toFixed(1)}′) so every cell stays positive, and pre-adds +30′ to UL:<br/>
          Main (+${altCorr.mainCorrMin.toFixed(1)}′) + HP (+${altCorr.addCorrMin.toFixed(1)}′) ${alm.limb === 'UL' ? '− 30.0′' : ''} = <strong>${M.fmtSignedMin(altCorr.totalCorrMin, 1)}</strong>
        </div>`;
    } else if (alm.kind === 'planet') {
      bodyAltHtml = `
        <div class="eq-label">2. Planet Additional Parallax (${alm.label})</div>
        <div class="eq-main">PA = HP&thinsp;cos H<sub>a</sub>, &nbsp;&nbsp; HP = ${frac('8.794″', 'Δ<sub>AU</sub>')} = ${alm.hpMin.toFixed(2)}′</div>
        <div class="eq-sub">
          • Refraction (−R) = <strong>${M.fmtSignedMin(c.refraction, 2)}</strong><br/>
          • Parallax (+HP cos H<sub>a</sub>) = <strong>+${c.parallax.toFixed(2)}′</strong><br/>
          ⇒ H<sub>o</sub> = <strong>${M.fmtDM(usedVals.hoDeg, 1)}</strong>
        </div>`;
    } else {
      bodyAltHtml = `
        <div class="eq-sub">
          Stars sit effectively at infinity: <strong>parallax = 0</strong>, <strong>semi-diameter = 0</strong> — only refraction applies.<br/>
          ⇒ H<sub>o</sub> = ${M.fmtDM(usedVals.haDeg, 1)} − ${r.r.toFixed(1)}′ = <strong>${M.fmtDM(usedVals.hoDeg, 1)}</strong>
        </div>`;
    }

    const c3c = card(
      '3c',
      'table',
      'Altitude Corrections (H<sub>a</sub> → H<sub>o</sub>)',
      'Applies to: Box 3 Right Column (Tables A2, A4 & Moon)',
      `
        <div class="eq-box">
          <div class="eq-label">1. Bennett’s Refraction + Table A4 Temp/Pressure</div>
          <div class="eq-main">R<sub>0</sub> = cot${'('}H<sub>a</sub> + ${frac('7.31', 'H<sub>a</sub> + 4.4')}${')'}, &nbsp; R = R<sub>0</sub>·${frac('P', '1010')}·${frac('283.15', '273.15 + T')}</div>
          <div class="eq-sub">
            H<sub>a</sub> = ${M.fmtDM(usedVals.haDeg, 1)}<br/>
            R<sub>0</sub> = ${r.r0.toFixed(2)}′<br/>
            T/P factor (${state.tempC}°C, ${state.pressureMb} mb) = ${r.factor.toFixed(4)}<br/>
            ⇒ <strong>R = ${r.r.toFixed(2)}′</strong>
          </div>
          ${bodyAltHtml}
        </div>
        <p class="f-note">At bottom of Box 3: compare <strong>H<sub>o</sub></strong> (tag <b>T</b>) with <strong>H<sub>c</sub></strong> copied from Box 5 (tag <b>A</b>) — the larger value names the intercept!</p>
        <details class="tbl-fold">
          <summary>Show generated Altitude Correction Table around H<sub>a</sub> = ${Math.round(usedVals.haDeg)}°</summary>
          ${TG.renderAltCorrTable(usedVals.haDeg, alm, utc.utcMonth, state.tempC, state.pressureMb)}
        </details>
      `
    );

    return `<div class="fband-grid cols-3-equal">${c3a}${c3b}${c3c}</div>`;
  }

  /**
   * BOXES 4, 5 & 6 INLINE FORMULAE:
   *  [4a] Why Assumed Position? (3D table -> 1D lookup)
   *  [5a] Pub. 229 Spherical Trig (Law of Cosines for Hc, Azimuth Z) + live mini Pub. 229 table + Pub. 249 note
   *  [6a] Marcq St. Hilaire Intercept (a = |Ho - Hc| × 60 nm), T/A rule, Zn conversion, AP vs DR comparison
   */
  function renderBottomFormulas(ctx) {
    const { ap, sr, intercept, drDirect, usedVals } = ctx;
    const phiAbs = Math.abs(sr.aLatDeg);
    const dec0Rel = sr.sameName ? sr.decWholeDeg : -sr.decWholeDeg;
    const tDeg = sr.lhaInt > 180 ? 360 - sr.lhaInt : sr.lhaInt;
    const p0 = sr.exactAtD0;
    const p229 = sr.pub229;

    const hemi = sr.latHemi;
    const gt180 = sr.lhaInt > 180;
    const ruleText = hemi === 'N'
      ? (gt180 ? 'North Lat, LHA > 180° (East) ⇒ Zn = Z' : 'North Lat, LHA < 180° (West) ⇒ Zn = 360° − Z')
      : (gt180 ? 'South Lat, LHA > 180° (East) ⇒ Zn = 180° − Z' : 'South Lat, LHA < 180° (West) ⇒ Zn = 180° + Z');

    const c4a = card(
      '4a',
      'copy',
      'Why Assumed Position?',
      'Applies to: Box 4 Table Entry Arguments',
      `
        <p class="f-prose">A 3-argument table of <code>H<sub>c</sub>(Lat, Dec, LHA)</code> to <code>0.1′</code> precision would need <strong>~20 trillion entries</strong>. Rounding <code>DR Lat</code> to integer <strong>a-Lat</strong> and choosing <strong>a-Lon</strong> for integer <strong>LHA</strong> eliminates 2 of the 3 interpolations — leaving only <code>Dec min</code>!</p>
        <div class="kv-mini vertical">
          <span>LHA (integer): <b>${ap.lhaInt}°</b> (exact at DR: ${M.fmtDM360(ap.lhaAtDR, 1)})</span>
          <span>Dec deg: <b>${sr.decWholeDeg}° ${sr.decHemi}</b> (remainder ${sr.decMin.toFixed(1)}′)</span>
          <span>a-Lat: <b>${phiAbs}° ${ap.aLatHemi}</b> (${M.fmtSignedMin(ap.deltaLatMin, 1)} from DR)</span>
          <span>Hemispheres: <b>${sr.sameName ? 'SAME NAME (+δ)' : 'CONTRARY NAME (−δ)'}</b></span>
        </div>
        <p class="f-note">Does moving from DR to AP distort your Line of Position? Check the <strong>Plotting Sheet</strong> below — both tangent lines overlap because the equal-altitude circle radius is <strong>${((90 - usedVals.hoDeg) * 60).toFixed(0)} nm</strong>!</p>
      `
    );

    const c5a = card(
      '5a',
      'table',
      'Pub. 229 — PZX Spherical Triangle',
      'Applies to: Box 5 (tab Hc, d, Z, d. corr., Hc)',
      `
        <p class="f-prose">All 6 volumes (~2,500 pages) of <strong>Pub. 229</strong> precompute just <strong>two equations</strong> of spherical trigonometry at integer <code>(φ, δ<sub>0</sub>, LHA)</code>:</p>
        <div class="eq-box">
          <div class="eq-label">1. Law of Cosines for Tabulated Altitude (tab H<sub>c</sub>)</div>
          <div class="eq-main">sin H<sub>c</sub> = sin φ&thinsp;sin δ + cos φ&thinsp;cos δ&thinsp;cos(LHA)</div>
          <div class="eq-sub">
            φ = ${phiAbs}°${sr.latHemi}<br/>
            δ<sub>0</sub> = ${dec0Rel >= 0 ? '+' : ''}${dec0Rel}°<br/>
            LHA = ${sr.lhaInt}°<br/>
            sin H<sub>c</sub> = (${M.sinD(phiAbs).toFixed(5)})(${M.sinD(dec0Rel).toFixed(5)}) + (${M.cosD(phiAbs).toFixed(5)})(${M.cosD(dec0Rel).toFixed(5)})(${M.cosD(sr.lhaInt).toFixed(5)}) = <strong>${p0.sinHc.toFixed(6)}</strong><br/>
            ⇒ <strong>tab H<sub>c</sub> = ${M.fmtDM(p0.hcDeg, 1)}</strong> (exact at δ<sub>0</sub>: ${M.fmtDM(p0.hcDeg, 2)})
          </div>
          <div class="eq-label">2. Azimuth Angle Z (0°–180° from elevated pole)</div>
          <div class="eq-main">cos Z = ${frac('sin δ − sin φ&thinsp;sin H<sub>c</sub>', 'cos φ&thinsp;cos H<sub>c</sub>')} &nbsp;&nbsp;<span class="eq-note">(computed via atan2 to avoid 0°/180° roundoff)</span></div>
          <div class="eq-sub">
            Meridian angle t = ${tDeg}°<br/>
            tab Z = ${p0.zDeg.toFixed(1)}°<br/>
            ⇒ <strong>Z = ${p229.zDeg.toFixed(1)}°</strong> (interpolated for ${sr.decMin.toFixed(1)}′)
          </div>
          <div class="eq-label">3. First Difference d &amp; Final H<sub>c</sub></div>
          <div class="eq-main">d = H<sub>c</sub>(δ<sub>0</sub> + 1°) − H<sub>c</sub>(δ<sub>0</sub>) = <strong>${M.fmtSignedMin(p229.d, 1)}</strong>, &nbsp;&nbsp; H<sub>c</sub> = tab H<sub>c</sub> + d.&thinsp;corr.</div>
          <div class="eq-sub">
            H<sub>c</sub> = ${M.fmtDM(usedVals.tabHcDeg, 1)} ${M.fmtSignedMin(usedVals.srDCorr, 1)} = <strong>${M.fmtDM(usedVals.hcDeg, 1)}</strong><br/>
            Exact trig H<sub>c</sub> = ${M.fmtDM(sr.exact.hcDeg, 2)}<br/>
            Residual = <strong>${M.fmtSignedMin((usedVals.hcDeg - sr.exact.hcDeg) * 60, 2)}</strong>
          </div>
        </div>
        <details class="tbl-fold" open>
          <summary>Live mini-replica: Pub. 229 Page (LAT ${phiAbs}°${sr.latHemi} · LHA ${sr.lhaInt}° · ${sr.sameName ? 'SAME' : 'CONTRARY'})</summary>
          ${TG.renderSightReductionTable(sr, 'pub229')}
        </details>
        <p class="f-note"><strong>Why Pub. 229 instead of Pub. 249?</strong> Both precompute these <em>exact same two equations</em> (and pair with the same <em>Nautical Almanac</em>). Pub. 249 (Air, Vols. 2–3) merely rounds to 1′ / 1°, skips <code>DSD</code>, and stops at Dec 29° — Pub. 229 (Marine) gives <strong>10× finer 0.1′ precision</strong> and covers <strong>all declinations 0°–90°</strong>.</p>
      `
    );

    const c6a = card(
      '6a',
      'calc',
      'Intercept (a), Z<sub>n</sub> &amp; LOP',
      'Applies to: Box 6 (Marcq St. Hilaire, 1875)',
      `
        <p class="f-prose">At the instant of your sight, the body is overhead its <strong>Geographic Position (GP)</strong> at <code>(Dec, GHA)</code>. Since <strong>1′ of great-circle arc = 1 nautical mile</strong>, the altitude gap tells you how many miles closer or farther you are from GP:</p>
        <div class="eq-box">
          <div class="eq-main">a = |H<sub>o</sub> − H<sub>c</sub>| × 60 nm</div>
          <div class="eq-sub">
            H<sub>o</sub> = <strong>${M.fmtDM(usedVals.hoDeg, 1)}</strong> (T)<br/>
            H<sub>c</sub> = <strong>${M.fmtDM(usedVals.hcDeg, 1)}</strong> (A)<br/>
            ⇒ <strong>a = ${intercept.aNM.toFixed(1)} nm ${intercept.dirWord.toUpperCase()} (${intercept.dir})</strong><br/>
            <em>${intercept.dir === 'T'
              ? 'H<sub>o</sub> &gt; H<sub>c</sub> ⇒ smaller zenith distance ⇒ closer to GP (Toward).'
              : 'H<sub>c</sub> &gt; H<sub>o</sub> ⇒ larger zenith distance ⇒ farther from GP (Away).'}</em>
          </div>
          <div class="eq-label">Active True Azimuth Rule</div>
          <div class="eq-sub">
            ${ruleText}<br/>
            Z = ${usedVals.zDeg.toFixed(1)}°<br/>
            ⇒ <strong>Z<sub>n</sub> = ${usedVals.znDeg.toFixed(1)}° True</strong>
          </div>
        </div>
        <div class="kv-mini vertical">
          <span>From AP (Form 104): <b>${intercept.aNM.toFixed(1)} nm ${intercept.dir} @ ${usedVals.znDeg.toFixed(1)}°</b></span>
          <span>Direct from DR (no AP): <b>${drDirect.interceptNM.toFixed(1)} nm ${drDirect.interceptDir} @ ${drDirect.zn.toFixed(1)}°</b></span>
        </div>
        <p class="f-note">Plot <strong>AP</strong> (<code>a-Lat, a-Lon</code>), step <code>a</code> nm along <code>Z<sub>n</sub></code> (<code>T</code>) or opposite (<code>A</code>), and draw your <strong>LOP</strong> at 90° — shown live on the Plotting Sheet below!</p>
      `
    );

    return `<div class="fband-grid cols-3-bot">${c4a}${c5a}${c6a}</div>`;
  }

  CelNav.FormulaDocs = {
    renderBox1Formulas,
    renderBox2Formulas,
    renderBox3Formulas,
    renderBottomFormulas
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
