/**
 * tableGen.js — Dynamically generates authentic mini-replica HTML tables showing
 * what the printed Nautical Almanac, Pub. 249, and Pub. 229 pages look like around
 * the user's active sight, highlighting the exact row/column being read.
 *
 * Every entry in these tables is precomputed LIVE from the exact mathematical formulae
 * in ephemeris.js, corrections.js, and sightReduction.js!
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const Eph = CelNav.Ephemeris;
  const Cor = CelNav.Corrections;
  const SR = CelNav.SightReduction;

  /** Mini Dip Table (Nautical Almanac Table A2, right side). */
  function renderDipTable(hVal, unit = 'ft') {
    const h = Math.max(0, Number(hVal) || 0);
    const step = unit === 'ft' ? 2 : 0.6;
    const base = Math.max(0, Math.floor((h - 4 * step) / step) * step);
    const rows = [];
    for (let i = 0; i <= 8; i++) {
      const low = M.roundTo(base + i * step, 1);
      const mid = low + step / 2;
      const dip = Cor.computeDip(low, unit);
      const isActive = h >= low && h < low + step;
      rows.push(`
        <tr class="${isActive ? 'na-active' : ''}">
          <td>${low.toFixed(1)} ${unit}</td>
          <td class="num">−${dip.dipArcmin.toFixed(1)}′</td>
          <td class="num muted">−${dip.geomArcmin.toFixed(1)}′</td>
          <td class="num muted">${dip.horizonDistNM.toFixed(1)} nm</td>
        </tr>`);
    }
    return `
      <div class="mini-table-wrap">
        <div class="mini-table-cap">Nautical Almanac — Table A2 (DIP) · Generated via <code>0.97′√ft</code></div>
        <table class="mini-table">
          <thead><tr><th>Height (${unit})</th><th>DIP (NA)</th><th>Geom. only</th><th>Horizon</th></tr></thead>
          <tbody>${rows.join('')}</tbody>
        </table>
      </div>`;
  }

  /** Mini Nautical Almanac Daily Page excerpt around the whole UTC hour. */
  function renderDailyPageTable(state, alm) {
    const { utcYear, utcMonth, utcDay, h: utcH } = state.utc;
    const isStar = alm.kind === 'star';
    const isMoon = alm.kind === 'moon';
    const isPlanet = alm.kind === 'planet';
    const startH = Math.max(0, Math.min(18, utcH - 2));
    const rows = [];
    for (let hr = startH; hr <= startH + 5 && hr <= 23; hr++) {
      const d = Eph.getAlmanacData(alm.bodyId, utcYear, utcMonth, utcDay, hr, 0, 0);
      const active = hr === utcH;
      const ghaStr = M.fmtDM360(d.ghaHr, 1, 3);
      const decStr = M.fmtDM(d.decHr, 1, 'N', 'S', 2);
      if (isStar) {
        rows.push(`
          <tr class="${active ? 'na-active' : ''}">
            <td class="num">${M.pad2(hr)}h</td>
            <td class="num">${ghaStr}</td>
            <td class="num muted">${M.fmtDM360(d.shaDeg, 1, 3)}</td>
            <td class="num muted">${decStr}</td>
          </tr>`);
      } else if (isMoon) {
        rows.push(`
          <tr class="${active ? 'na-active' : ''}">
            <td class="num">${M.pad2(hr)}h</td>
            <td class="num">${ghaStr}</td>
            <td class="num">${d.vMin.toFixed(1)}′</td>
            <td class="num">${decStr}</td>
            <td class="num">${M.fmtSignedMin(d.dMin, 1)}</td>
            <td class="num">${d.hpMin.toFixed(1)}′</td>
          </tr>`);
      } else if (isPlanet) {
        rows.push(`
          <tr class="${active ? 'na-active' : ''}">
            <td class="num">${M.pad2(hr)}h</td>
            <td class="num">${ghaStr}</td>
            <td class="num">${decStr}</td>
          </tr>`);
      } else {
        rows.push(`
          <tr class="${active ? 'na-active' : ''}">
            <td class="num">${M.pad2(hr)}h</td>
            <td class="num">${ghaStr}</td>
            <td class="num">${decStr}</td>
          </tr>`);
      }
    }

    let head = '';
    let foot = '';
    if (isStar) {
      head = '<tr><th>UTC</th><th>GHA ♈&#xFE0E; (Aries)</th><th>SHA ★</th><th>Dec ★</th></tr>';
      foot = `<tfoot><tr><td colspan="4">Star SHA &amp; Dec are nearly constant over a 3-day Almanac page.</td></tr></tfoot>`;
    } else if (isMoon) {
      head = '<tr><th>UTC</th><th>GHA</th><th>v</th><th>Dec</th><th>d</th><th>HP</th></tr>';
    } else if (isPlanet) {
      head = `<tr><th>UTC</th><th>GHA (${alm.label})</th><th>Dec</th></tr>`;
      foot = `<tfoot><tr><td colspan="3">v = ${M.fmtSignedMin(alm.vMin, 1)} &nbsp;|&nbsp; d = ${M.fmtSignedMin(alm.dMin, 1)} &nbsp;|&nbsp; HP = ${alm.hpMin.toFixed(2)}′</td></tr></tfoot>`;
    } else {
      head = '<tr><th>UTC</th><th>GHA (Sun)</th><th>Dec (Sun)</th></tr>';
      foot = `<tfoot><tr><td colspan="3">SD = ${alm.sdMin.toFixed(1)}′ &nbsp;|&nbsp; d = ${M.fmtSignedMin(alm.dMin, 1)} (bottom of column)</td></tr></tfoot>`;
    }

    return `
      <div class="mini-table-wrap">
        <div class="mini-table-cap">Nautical Almanac — Daily Page (${M.formatReadableDate(utcYear, utcMonth, utcDay)})</div>
        <table class="mini-table">
          <thead>${head}</thead>
          <tbody>${rows.join('')}</tbody>
          ${foot}
        </table>
      </div>`;
  }

  /** Mini Yellow Pages (Increments & Corrections) for UTC minute m around second s. */
  function renderYellowPagesTable(m, s, kind, vMin, dMin) {
    const sInt = Math.round(s);
    const startS = Math.max(0, Math.min(52, sInt - 3));
    const leftRows = [];
    for (let sec = startS; sec <= startS + 6 && sec <= 59; sec++) {
      const incSun = Cor.computeIncrements('sun', m, sec).ghaIncDeg;
      const incAries = Cor.computeIncrements('star', m, sec).ghaIncDeg;
      const incMoon = Cor.computeIncrements('moon', m, sec).ghaIncDeg;
      const active = sec === sInt;
      leftRows.push(`
        <tr class="${active ? 'na-active' : ''}">
          <td class="num">${M.pad2(sec)}s</td>
          <td class="num ${kind === 'sun' || kind === 'planet' ? 'col-hl' : ''}">${M.fmtDM(incSun, 1)}</td>
          <td class="num ${kind === 'star' ? 'col-hl' : ''}">${M.fmtDM(incAries, 1)}</td>
          <td class="num ${kind === 'moon' ? 'col-hl' : ''}">${M.fmtDM(incMoon, 1)}</td>
        </tr>`);
    }

    // Right-side v or d corr sub-table using (m + 0.5)/60
    const targetRate = Math.abs(vMin || dMin || 1.0);
    const baseR = Math.max(0, Math.floor(targetRate * 10 - 3) / 10);
    const vdRows = [];
    for (let i = 0; i < 7; i++) {
      const r = M.roundTo(baseR + i * 0.1, 1);
      const corrMid = M.roundTo(r * (m + 0.5) / 60, 1);
      const corrEx = r * (m + s / 60) / 60;
      const isV = (kind === 'moon' || kind === 'planet') && Math.abs(r - Math.abs(vMin)) < 0.051;
      const isD = kind !== 'star' && Math.abs(r - Math.abs(dMin)) < 0.051;
      vdRows.push(`
        <tr class="${isV || isD ? 'na-active' : ''}">
          <td class="num">${r.toFixed(1)}′</td>
          <td class="num">${corrMid.toFixed(1)}′</td>
          <td class="num muted">${corrEx.toFixed(2)}′</td>
        </tr>`);
    }

    return `
      <div class="mini-table-wrap yellow-page">
        <div class="mini-table-cap">Almanac Yellow Pages — Minute <strong>${m}m</strong> (Increments &amp; v/d Corrections)</div>
        <div class="mini-table-split">
          <table class="mini-table">
            <thead><tr><th>s</th><th>Sun/Pl.</th><th>Aries ♈&#xFE0E;</th><th>Moon</th></tr></thead>
            <tbody>${leftRows.join('')}</tbody>
          </table>
          <table class="mini-table">
            <thead><tr><th>v / d</th><th>corr*</th><th>exact</th></tr></thead>
            <tbody>${vdRows.join('')}</tbody>
          </table>
        </div>
        <div class="mini-table-note">*Yellow pages tabulate <code>corr = (v or d) × (${m} + 0.5) / 60</code> (midpoint of the minute).</div>
      </div>`;
  }

  /** Mini Altitude Correction Table around Ha. */
  function renderAltCorrTable(haDeg, alm, utcMonth, tempC, pressureMb) {
    const step = haDeg < 10 ? 1 : haDeg < 30 ? 2 : 5;
    const base = Math.max(1, Math.min(89 - 6 * step, Math.floor((haDeg - 3 * step) / step) * step));
    const rows = [];
    const isOctMar = utcMonth >= 10 || utcMonth <= 3;

    for (let i = 0; i < 7; i++) {
      const h = base + i * step;
      const active = haDeg >= h - step / 2 && haDeg < h + step / 2;
      if (alm.kind === 'sun') {
        const ll = Cor.computeAltitudeCorrections({ kind: 'sun', limb: 'LL', haDeg: h, utcMonth, tempC, pressureMb, useSeasonalSunSD: true });
        const ul = Cor.computeAltitudeCorrections({ kind: 'sun', limb: 'UL', haDeg: h, utcMonth, tempC, pressureMb, useSeasonalSunSD: true });
        const llEx = Cor.computeAltitudeCorrections({ kind: 'sun', limb: 'LL', haDeg: h, utcMonth, sdMin: alm.sdMin, hpMin: alm.hpMin, tempC, pressureMb, useSeasonalSunSD: false });
        rows.push(`
          <tr class="${active ? 'na-active' : ''}">
            <td class="num">${h}° 00′</td>
            <td class="num">${M.fmtSignedMin(ll.mainCorrMin, 1)}</td>
            <td class="num">${M.fmtSignedMin(ul.mainCorrMin, 1)}</td>
            <td class="num muted">${M.fmtSignedMin(-ll.ref.r, 1)}</td>
            <td class="num muted">${M.fmtSignedMin(llEx.mainCorrMin, 1)}</td>
          </tr>`);
      } else if (alm.kind === 'moon') {
        const ml = Cor.computeAltitudeCorrections({ kind: 'moon', limb: 'LL', haDeg: h, hpMin: alm.hpMin, tempC, pressureMb });
        const mu = Cor.computeAltitudeCorrections({ kind: 'moon', limb: 'UL', haDeg: h, hpMin: alm.hpMin, tempC, pressureMb });
        rows.push(`
          <tr class="${active ? 'na-active' : ''}">
            <td class="num">${h}°</td>
            <td class="num">+${ml.mainCorrMin.toFixed(1)}′</td>
            <td class="num">+${ml.addCorrMin.toFixed(1)}′</td>
            <td class="num">+${mu.addCorrMin.toFixed(1)}′</td>
            <td class="num muted">${M.fmtSignedMin(alm.limb === 'UL' ? mu.totalCorrMin : ml.totalCorrMin, 1)}</td>
          </tr>`);
      } else {
        const ref = Cor.computeRefraction(h, tempC, pressureMb);
        const pa = alm.hpMin * M.cosD(h);
        rows.push(`
          <tr class="${active ? 'na-active' : ''}">
            <td class="num">${h}° 00′</td>
            <td class="num">−${ref.r0.toFixed(1)}′</td>
            <td class="num">${ref.factor !== 1 ? `−${ref.r.toFixed(1)}′` : '—'}</td>
            <td class="num muted">${alm.kind === 'planet' ? `+${pa.toFixed(2)}′` : '0.0′'}</td>
          </tr>`);
      }
    }

    if (alm.kind === 'sun') {
      return `
        <div class="mini-table-wrap">
          <div class="mini-table-cap">Almanac Table A2 — Sun (${isOctMar ? 'Oct–Mar' : 'Apr–Sep'} seasonal SD vs exact SD ${alm.sdMin.toFixed(2)}′)</div>
          <table class="mini-table">
            <thead><tr><th>App. Alt</th><th>LL (tbl)</th><th>UL (tbl)</th><th>−R only</th><th>LL (exact)</th></tr></thead>
            <tbody>${rows.join('')}</tbody>
          </table>
        </div>`;
    }
    if (alm.kind === 'moon') {
      return `
        <div class="mini-table-wrap">
          <div class="mini-table-cap">Almanac Moon Alt. Corr. Table at HP = ${alm.hpMin.toFixed(1)}′ (UL still subtracts 30′)</div>
          <table class="mini-table">
            <thead><tr><th>Ha</th><th>Main</th><th>HP (L)</th><th>HP (U)</th><th>Net (${alm.limb})</th></tr></thead>
            <tbody>${rows.join('')}</tbody>
          </table>
        </div>`;
    }
    return `
      <div class="mini-table-wrap">
        <div class="mini-table-cap">Almanac Table A2 — Stars &amp; Planets (Refraction via Bennett's Formula)</div>
        <table class="mini-table">
          <thead><tr><th>App. Alt</th><th>Std −R₀</th><th>At T/P</th><th>Parallax</th></tr></thead>
          <tbody>${rows.join('')}</tbody>
        </table>
      </div>`;
  }

  /** Mini Sight Reduction Table excerpt for Pub. 249 OR Pub. 229 showing adjacent declination rows! */
  function renderSightReductionTable(sr, mode = 'pub229') {
    const is229 = mode === 'pub229';
    const dSign = sr.decHemi === 'S' ? -1 : 1;
    const d0 = sr.decWholeDeg;
    const startD = Math.max(0, d0 - 2);
    const endD = Math.min(88, d0 + 3);
    const rows = [];

    for (let d = startD; d <= endD; d++) {
      const p = SR.solvePZX(sr.aLatDeg, dSign * d, sr.lhaInt, sr.latHemi);
      const pNext = SR.solvePZX(sr.aLatDeg, dSign * (d + 1), sr.lhaInt, sr.latHemi);
      const diffMin = (pNext.hcDeg - p.hcDeg) * 60;
      const isActive = d === d0;
      const isUpper = is229 && d === d0 - 1;
      const isLower = is229 && d === d0 + 1;
      const cls = isActive ? 'na-active' : (isUpper || isLower) ? 'na-neighbor' : '';
      const tag = isActive ? ' ◀' : isUpper ? ' (d up)' : isLower ? ' (d lo)' : '';
      if (is229) {
        rows.push(`
          <tr class="${cls}">
            <td class="num">${d}°${sr.decHemi}${tag}</td>
            <td class="num">${M.fmtDM(p.hcDeg, 1)}</td>
            <td class="num">${M.fmtSignedMin(diffMin, 1)}</td>
            <td class="num">${p.zDeg.toFixed(1)}°</td>
          </tr>`);
      } else {
        rows.push(`
          <tr class="${cls}">
            <td class="num">${d}°${sr.decHemi}${tag}</td>
            <td class="num">${M.fmtDM(p.hcDeg, 0)}</td>
            <td class="num">${M.fmtSignedMin(Math.round(diffMin), 0)}</td>
            <td class="num">${Math.round(p.zDeg)}°</td>
          </tr>`);
      }
    }

    // Handle equator crossing note when d0 === 0 in Pub 229
    const eqRow = (is229 && d0 === 0)
      ? `<tr class="na-neighbor"><td class="num">1°${dSign > 0 ? 'S' : 'N'} (d up)</td><td class="num">${M.fmtDM(SR.solvePZX(sr.aLatDeg, -dSign, sr.lhaInt, sr.latHemi).hcDeg, 1)}</td><td class="num">${M.fmtSignedMin(sr.pub229.dUpper, 1)}</td><td class="num">—</td></tr>`
      : '';

    return `
      <div class="mini-table-wrap ${is229 ? 'pub229-tint' : ''}">
        <div class="mini-table-cap">
          ${is229 ? 'Pub. 229 (Marine, 0.1′)' : 'Pub. 249 (Air, 1′)'} ·
          LAT <strong>${Math.abs(sr.aLatDeg)}°${sr.latHemi}</strong> ·
          LHA <strong>${sr.lhaInt}°</strong> ·
          <strong>${sr.sameName ? 'SAME NAME' : 'CONTRARY NAME'}</strong>
        </div>
        <table class="mini-table">
          <thead><tr><th>Dec</th><th>Hc (tab)</th><th>d</th><th>Z</th></tr></thead>
          <tbody>${eqRow}${rows.join('')}</tbody>
        </table>
        ${is229 ? `<div class="mini-table-note">Highlighted neighbors give <code>d upper = ${M.fmtSignedMin(sr.pub229.dUpper, 1)}</code> and <code>d lower = ${M.fmtSignedMin(sr.pub229.dLower, 1)}</code> → <code>DSD = ${sr.pub229.dsd.toFixed(1)}′</code>.</div>` : ''}
      </div>`;
  }

  CelNav.TableGen = {
    renderDipTable,
    renderDailyPageTable,
    renderYellowPagesTable,
    renderAltCorrTable,
    renderSightReductionTable
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
