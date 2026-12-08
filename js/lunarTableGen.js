/**
 * lunarTableGen.js — Generates live, authentic mini-replica HTML tables for every
 * Bruce Stark table (Tables 1–8, WWP, WWRef, Table K, Gaussians, log Dec., and Almanac Daily Page)
 * centered around the active lunar sight's parameters.
 *
 * Uses the exact `.mini-table-wrap` / `.mini-table` CSS conventions from styles.css.
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const Cor = CelNav.Corrections;
  const LE = CelNav.LunarEngine;

  /** Mini Table 1: Dip ± Semidiameter around active Height of Eye (Option 1). */
  function renderTable1Mini(ctx) {
    const { params, hpMoonUsed, otherWatch } = ctx;
    const isFt = params.heUnit === 'ft';
    const base = Math.max(0, Math.round(params.heVal));
    const step = isFt ? 3 : 1;
    const heights = [];
    for (let i = -2; i <= 2; i++) {
      const h = Math.max(0, base + i * step);
      if (!heights.includes(h)) heights.push(h);
    }
    const sdSun = otherWatch.kind === 'sun' ? otherWatch.sd : 16.0;
    const sdMoon = LE.computeMoonAugSD(Math.max(5, ctx.maDeg), hpMoonUsed, params.tempC, params.pressureMb).sdAug;

    let rows = '';
    for (const h of heights) {
      const dip = Cor.computeDip(h, params.heUnit).dipArcmin;
      const isAct = Math.abs(h - params.heVal) <= step * 0.51;
      rows += `
        <tr class="${isAct ? 'na-active' : ''}">
          <td class="num">${h} ${params.heUnit}</td>
          <td class="num">${M.fmtSignedMin(-dip, 1)}</td>
          <td class="num">${M.fmtSignedMin(-dip + sdSun, 1)}</td>
          <td class="num">${M.fmtSignedMin(-dip - sdSun, 1)}</td>
          <td class="num">${M.fmtSignedMin(-dip + sdMoon, 1)}</td>
          <td class="num">${M.fmtSignedMin(-dip - sdMoon, 1)}</td>
        </tr>`;
    }
    return `
      <div class="mini-table-wrap">
        <div class="mini-table-cap">Stark Table 1 (Generated) — Dip ± Semidiameter (Hs + IC + Table 1 → Apparent Center)</div>
        <table class="mini-table">
          <thead>
            <tr>
              <th>Height (${params.heUnit})</th>
              <th>Star / Planet</th>
              <th>Sun LL (+${sdSun.toFixed(1)}′)</th>
              <th>Sun UL (−${sdSun.toFixed(1)}′)</th>
              <th>Moon LL (+${sdMoon.toFixed(1)}′)</th>
              <th>Moon UL (−${sdMoon.toFixed(1)}′)</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="mini-table-note">Table 1 combines <code>−Dip</code> with the limb semidiameter (<code>±SD</code>) so one addition turns corrected <code>Hs</code> into center altitude <code>Sa</code> or <code>Ma</code>. Active IC (<code>${M.fmtSignedMin(params.icMin, 1)}</code>) is included directly on the form.</div>
      </div>`;
  }

  /** Mini WWP & WWRef ("Wrong Way" Parallax & Refraction) tables for Option 2 (Computed Hc). */
  function renderWrongWayMini(ctx) {
    const { pzxMoon, pzxOther, hpMoonUsed, params } = ctx;
    const hcM0 = Math.max(5, Math.min(82, Math.round(pzxMoon.hcDeg)));
    const hpBase = Math.max(54, Math.min(60, Math.floor(hpMoonUsed)));
    const hpCols = [hpBase - 1, hpBase, hpBase + 1].filter((v) => v >= 53 && v <= 62);

    let wwpRows = '';
    for (let h = Math.max(3, hcM0 - 2); h <= Math.min(86, hcM0 + 2); h++) {
      const isAct = h === hcM0;
      const cells = hpCols.map((hp) => {
        const w = LE.computeWrongWay({ kind: 'moon', hcDeg: h, hpMin: hp, tempC: params.tempC, pressureMb: params.pressureMb });
        const cls = hp === hpBase ? 'num col-hl' : 'num';
        return `<td class="${cls}">${w.wwpMin.toFixed(1)}′</td>`;
      }).join('');
      wwpRows += `<tr class="${isAct ? 'na-active' : ''}"><td class="num">${h}°</td>${cells}</tr>`;
    }

    const refAlts = [
      Math.max(3, Math.round(pzxMoon.hcDeg - 1)),
      Math.max(3, Math.round(pzxMoon.hcDeg)),
      Math.max(3, Math.round(pzxOther.hcDeg)),
      Math.max(3, Math.round(pzxOther.hcDeg + 1))
    ];
    const uniqRef = [...new Set(refAlts)].sort((a, b) => a - b);
    let wwrefRows = '';
    for (const h of uniqRef) {
      const wm = LE.computeWrongWay({ kind: 'moon', hcDeg: h, hpMin: 0, tempC: params.tempC, pressureMb: params.pressureMb });
      const isAct = h === Math.round(pzxMoon.hcDeg) || h === Math.round(pzxOther.hcDeg);
      wwrefRows += `
        <tr class="${isAct ? 'na-active' : ''}">
          <td class="num">${h}°</td>
          <td class="num">+${wm.wwrefMin.toFixed(1)}′</td>
        </tr>`;
    }

    return `
      <div class="mini-table-wrap">
        <div class="mini-table-cap">Stark W.W.P. &amp; W.W.Ref ("Wrong Way") Tables — True Hc → Apparent Center (Ma, Sa)</div>
        <div class="mini-table-split">
          <table class="mini-table">
            <thead>
              <tr><th>Moon Hc</th>${hpCols.map((hp) => `<th>HP ${hp}′</th>`).join('')}</tr>
            </thead>
            <tbody>${wwpRows}</tbody>
          </table>
          <table class="mini-table">
            <thead><tr><th>Alt (H<sub>1</sub>)</th><th>WWRef (+)</th></tr></thead>
            <tbody>${wwrefRows}</tbody>
          </table>
        </div>
        <div class="mini-table-note">Solves <code>H<sub>1</sub> + PA(H<sub>1</sub>) = Hc</code> iteratively for <code>WWP (−)</code>, then <code>H<sub>app</sub> − R(H<sub>app</sub>) = H<sub>1</sub></code> for <code>WWRef (+)</code>. Exact inverse of Tables 2 &amp; 3!</div>
      </div>`;
  }

  /** Mini Table 2 (Moon Refraction & Parallax + Q2) with integer HP grid + HP tenths sidebar! */
  function renderTable2Mini(ctx) {
    const { maDeg, hpMoonUsed, t2, params } = ctx;
    const altCenter = Math.max(4, Math.min(86, Math.round(maDeg)));
    const hpBase = t2.hpBase;
    const hpCols = [hpBase - 1, hpBase, hpBase + 1].filter((v) => v >= 53 && v <= 62);

    let mainRows = '';
    for (let a = Math.max(3, altCenter - 2); a <= Math.min(88, altCenter + 2); a++) {
      const isAct = a === altCenter;
      const cells = hpCols.map((hp) => {
        const res = LE.computeTable2(a, hp, params.tempC, params.pressureMb);
        const cls = hp === hpBase ? 'num col-hl' : 'num';
        return `<td class="${cls}">${res.mainCorrMin.toFixed(2)}′ · ${LE.fmtQStark(res.mainQ)}</td>`;
      }).join('');
      mainRows += `<tr class="${isAct ? 'na-active' : ''}"><td class="num">${a}°</td>${cells}</tr>`;
    }

    // Sidebar table for HP tenths .0 .. .9 at current Ma
    let sideRows = '';
    const activeTenth = Math.round(t2.hpRem * 10);
    for (let t = 0; t <= 9; t++) {
      const rFull = LE.computeTable2(maDeg, hpBase + t / 10, params.tempC, params.pressureMb);
      const isAct = t === activeTenth;
      sideRows += `
        <tr class="${isAct ? 'na-active' : ''}">
          <td class="num">.${t}′</td>
          <td class="num">+${rFull.remCorrMin.toFixed(2)}′</td>
          <td class="num">+${LE.fmtQStark(rFull.remQ)}</td>
        </tr>`;
    }

    return `
      <div class="mini-table-wrap">
        <div class="mini-table-cap">Stark Table 2 (Generated) — Moon Corr (PA − R) &amp; Shifted Q<sub>2</sub> (units of 10<sup>−5</sup>, 6th digit after comma)</div>
        <div class="mini-table-split">
          <table class="mini-table">
            <thead>
              <tr><th>Ma</th>${hpCols.map((hp) => `<th>HP ${hp}′ (c<sub>M</sub> · Q<sub>2</sub>)</th>`).join('')}</tr>
            </thead>
            <tbody>${mainRows}</tbody>
          </table>
          <table class="mini-table">
            <thead><tr><th>HP +.x</th><th>Δc<sub>M</sub></th><th>ΔQ<sub>2</sub></th></tr></thead>
            <tbody>${sideRows}</tbody>
          </table>
        </div>
        <div class="mini-table-note">Table 2 subtracts Stark’s constant <code>12,7</code> (<code>0.000127</code>) from <code>−log<sub>10</sub>(cos M / cos Ma)</code>; Table 3 adds <code>+12,7</code> so all entries stay positive and add cleanly!</div>
      </div>`;
  }

  /** Mini Table 3 (Other Body Refraction & Parallax + Q3). */
  function renderTable3Mini(ctx) {
    const { saDeg, otherWatch, pOtherUsed, params } = ctx;
    const altCenter = Math.max(4, Math.min(86, Math.round(saDeg)));
    let rows = '';
    for (let a = Math.max(3, altCenter - 2); a <= Math.min(88, altCenter + 2); a++) {
      const rStar = LE.computeTable3(a, 'star', 0, params.tempC, params.pressureMb);
      const rSun = LE.computeTable3(a, 'sun', 0.1466, params.tempC, params.pressureMb);
      const rPl = LE.computeTable3(a, 'planet', Math.max(0.25, pOtherUsed), params.tempC, params.pressureMb);
      const isAct = a === altCenter;
      rows += `
        <tr class="${isAct ? 'na-active' : ''}">
          <td class="num">${a}°</td>
          <td class="${otherWatch.kind === 'star' || (otherWatch.kind === 'planet' && !ctx.isVenusOrMars) ? 'num col-hl' : 'num'}">${rStar.corrMin.toFixed(2)}′ · ${LE.fmtQStark(rStar.q3)}</td>
          <td class="${otherWatch.kind === 'sun' ? 'num col-hl' : 'num'}">${rSun.corrMin.toFixed(2)}′ · ${LE.fmtQStark(rSun.q3)}</td>
          <td class="${ctx.isVenusOrMars ? 'num col-hl' : 'num'}">${rPl.corrMin.toFixed(2)}′ · ${LE.fmtQStark(rPl.q3)}</td>
        </tr>`;
    }
    return `
      <div class="mini-table-wrap">
        <div class="mini-table-cap">Stark Table 3 (Generated) — Other Body Corr (R − PA) &amp; Shifted Q<sub>3</sub> (+12,7 offset)</div>
        <table class="mini-table">
          <thead>
            <tr>
              <th>Sa</th>
              <th>Stars / Jup / Sat</th>
              <th>Sun (HP 0.15′)</th>
              <th>Venus/Mars (p=${Math.max(0.25, pOtherUsed).toFixed(2)}′)</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="mini-table-note">Because <code>R(s) ≈ R<sub>0</sub> cot(s)</code>, <code>−log<sub>10</sub>(cos S / cos s) ≈ −0.000123</code> is nearly constant across altitudes; adding <code>+12,7</code> keeps every Table 3 <code>Q<sub>3</sub></code> tiny and positive (<code>0,0</code> to <code>12,7</code>).</div>
      </div>`;
  }

  /** Mini Tables 4, 5 & 6 (Moon Aug SD, Sun SD, Low-Altitude Oblique Contraction). */
  function renderTables456Mini(ctx) {
    const { maDeg, hpMoonUsed, params, t6Moon, t6Sun } = ctx;
    const alts = [5, 15, 30, 50, 75];
    const hpBase = Math.max(54, Math.min(60, Math.floor(hpMoonUsed)));
    const hps = [hpBase, hpBase + 0.5, hpBase + 1.0];

    let t4Rows = '';
    for (const a of alts) {
      const isAct = Math.abs(a - maDeg) === Math.min(...alts.map((x) => Math.abs(x - maDeg)));
      t4Rows += `<tr class="${isAct ? 'na-active' : ''}"><td class="num">${a}°</td>${
        hps.map((hp) => `<td class="num">${LE.computeMoonAugSD(a, hp, params.tempC, params.pressureMb).sdAug.toFixed(2)}′</td>`).join('')
      }</tr>`;
    }

    // Table 6 grid: low altitudes vs angle from vertical theta (0°, 30°, 45°, 60°, 75°)
    const lowAlts = [4, 6, 8, 12, 18, 25];
    const thetas = [0, 30, 45, 60, 75];
    const activeLowAlt = ctx.otherWatch.kind === 'sun' && ctx.saDeg < ctx.maDeg ? ctx.saDeg : ctx.maDeg;
    const activeTheta = ctx.otherWatch.kind === 'sun' && ctx.saDeg < ctx.maDeg ? t6Sun.angleFromVertDeg : t6Moon.angleFromVertDeg;
    const nearestAlt = lowAlts.reduce((best, x) => (Math.abs(x - activeLowAlt) < Math.abs(best - activeLowAlt) ? x : best), lowAlts[0]);

    let t6Rows = '';
    for (const h of lowAlts) {
      const rB = Cor.computeRefraction(Math.max(0.5, h - 16 / 60), params.tempC, params.pressureMb).r;
      const rA = Cor.computeRefraction(h + 16 / 60, params.tempC, params.pressureMb).r;
      const dv = (rB - rA) / 2;
      const isAct = h === nearestAlt && activeLowAlt < 35;
      t6Rows += `<tr class="${isAct ? 'na-active' : ''}"><td class="num">${h}°</td>${
        thetas.map((th) => {
          const val = dv * M.cosD(th) * M.cosD(th);
          return `<td class="num">${val.toFixed(2)}′</td>`;
        }).join('')
      }</tr>`;
    }

    return `
      <div class="mini-table-wrap">
        <div class="mini-table-cap">Stark Table 4 (Moon Aug SD) &amp; Table 6 (Low-Altitude Oblique Contraction, ΔR<sub>v</sub>·cos²θ)</div>
        <div class="mini-table-split">
          <table class="mini-table">
            <thead>
              <tr><th>Table 4 Ma</th>${hps.map((hp) => `<th>HP ${hp.toFixed(1)}′</th>`).join('')}</tr>
            </thead>
            <tbody>${t4Rows}</tbody>
          </table>
          <table class="mini-table">
            <thead>
              <tr><th>Tbl 6 Alt</th>${thetas.map((th) => `<th>θ=${th}°</th>`).join('')}</tr>
            </thead>
            <tbody>${t6Rows}</tbody>
          </table>
        </div>
        <div class="mini-table-note">Table 5 (Sun SD) depends solely on Earth–Sun orbital distance <code>R</code> (today: <code>${ctx.otherWatch.kind === 'sun' ? ctx.t5SunSD.toFixed(2) + '′' : 'N/A (non-Sun)'}</code>). Table 6 is subtracted whenever Moon or Sun is low (active low alt ≈ <code>${activeLowAlt.toFixed(1)}°</code>, θ ≈ <code>${activeTheta.toFixed(0)}°</code>).</div>
      </div>`;
  }

  /** Mini Table K around a given angle (degrees): displays degree page, minute rows, and .0–.9 tenths columns. */
  function renderTableKMini(angleDeg, label = 'Cleared Distance D') {
    const dm = M.degToDM(Math.max(0.1, Math.min(179.9, angleDeg)), 1);
    const deg = dm.deg;
    const minInt = Math.floor(dm.min);
    const tenthAct = Math.round((dm.min - minInt) * 10);
    const showTenths = [];
    for (let t = Math.max(0, tenthAct - 2); t <= Math.min(9, tenthAct + 2); t++) showTenths.push(t);
    while (showTenths.length < 5 && showTenths[0] > 0) showTenths.unshift(showTenths[0] - 1);
    while (showTenths.length < 5 && showTenths[showTenths.length - 1] < 9) showTenths.push(showTenths[showTenths.length - 1] + 1);

    let rows = '';
    for (let m = Math.max(0, minInt - 2); m <= Math.min(59, minInt + 2); m++) {
      const isRow = m === minInt;
      const cells = showTenths.map((t) => {
        const val = LE.tableK(deg + (m + t / 10) / 60);
        const isCell = isRow && t === tenthAct;
        return `<td class="num ${isCell ? 'col-hl' : ''}">${LE.fmtK(val, true)}</td>`;
      }).join('');
      rows += `<tr class="${isRow ? 'na-active' : ''}"><td class="num">${M.pad2(m)}′</td>${cells}</tr>`;
    }
    return `
      <div class="mini-table-wrap pub229-tint">
        <div class="mini-table-cap">Stark Table K (Generated) — Page ${deg}° · K(θ) = −log<sub>10</sub>(hav θ) around ${label} (${M.fmtDM(angleDeg, 1)})</div>
        <table class="mini-table">
          <thead>
            <tr><th>${deg}° +</th>${showTenths.map((t) => `<th>.${t}′</th>`).join('')}</tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="mini-table-note">Enter margins with degrees &amp; minutes to read <code>K</code> (forward), or locate <code>K</code> in the table body and read out the margins for <code>D</code> (inverse).</div>
      </div>`;
  }

  /** Mini Gaussians Table (Stark inside-out layout: 3-digit G header + 2-digit G side -> ΔK body). */
  function renderGaussianMini(dK, label = 'Clearing D') {
    const gCenter = LE.tableGaussian(dK);
    const gInt = Math.round(gCenter * 100000); // 0..30103
    const col3 = Math.floor(gInt / 100);       // 3 digits at top (0.XXX)
    const row2 = gInt % 100;                   // 2 digits on side (XX)

    const cols = [];
    for (let c = Math.max(0, col3 - 1); c <= Math.min(301, col3 + 1); c++) cols.push(c);
    const sideSteps = [];
    for (let r = Math.max(0, row2 - 2); r <= Math.min(99, row2 + 2); r++) sideSteps.push(r);

    // Inverse of G(dK) = log10(1 + 10^-dK) => dK = -log10(10^G - 1)
    const invGauss = (g) => {
      if (g <= 1e-7) return 7.0;
      const denom = Math.pow(10, g) - 1;
      return denom > 1e-12 ? -Math.log10(denom) : 9.99999;
    };

    let rows = '';
    for (const r of sideSteps) {
      const isRow = r === row2;
      const cells = cols.map((c) => {
        const g = (c * 100 + r) / 100000;
        const bodyDK = g <= 0.30103 ? invGauss(g) : NaN;
        const isCell = isRow && c === col3;
        return `<td class="num ${isCell ? 'col-hl' : ''}">${Number.isFinite(bodyDK) && bodyDK < 9 ? LE.fmtK(bodyDK, true) : '—'}</td>`;
      }).join('');
      rows += `<tr class="${isRow ? 'na-active' : ''}"><td class="num">${M.pad2(r)}</td>${cells}</tr>`;
    }

    return `
      <div class="mini-table-wrap pub229-tint">
        <div class="mini-table-cap">Stark Gaussians Table (Inside-Out) — Locate ΔK = ${LE.fmtK(dK)} in body → read G = 0.${String(col3).padStart(3, '0')}${M.pad2(row2)} (${label})</div>
        <table class="mini-table">
          <thead>
            <tr><th>2-dig</th>${cols.map((c) => `<th>0.${String(c).padStart(3, '0')}__</th>`).join('')}</tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="mini-table-note">Bruce Stark’s clever “inside-out” critical table puts <code>ΔK = −log<sub>10</sub>(10<sup>G</sup> − 1)</code> inside the body so you never interpolate: find the nearest <code>ΔK</code> and combine the 3-digit column header + 2-digit row label into the 5-digit Gaussian <code>G</code>!</div>
      </div>`;
  }

  /** Mini log Dec. Table (-log10 cos delta) around the two active declinations. */
  function renderLogDecMini(dec1Deg, dec2Deg) {
    const pts = [];
    const addAround = (d) => {
      const absD = Math.abs(d);
      const base = Math.max(0, Math.min(84, Math.floor(absD)));
      for (let off = -1; off <= 1; off++) {
        const v = Math.max(0, Math.min(85, base + off));
        if (!pts.includes(v)) pts.push(v);
      }
    };
    addAround(dec1Deg);
    addAround(dec2Deg);
    pts.sort((a, b) => a - b);

    const rows = pts.map((d) => {
      const act1 = Math.floor(Math.abs(dec1Deg)) === d;
      const act2 = Math.floor(Math.abs(dec2Deg)) === d;
      const tag = act1 && act2 ? 'Moon & Body' : act1 ? 'Moon' : act2 ? 'Body' : '';
      return `
        <tr class="${tag ? 'na-active' : ''}">
          <td class="num">${d}° 00′</td>
          <td class="num">${LE.fmtK(LE.tableLogDec(d), true)}</td>
          <td class="num">${LE.fmtK(LE.tableLogDec(d + 0.5), true)}</td>
          <td class="muted">${tag}</td>
        </tr>`;
    }).join('');

    return `
      <div class="mini-table-wrap">
        <div class="mini-table-cap">Stark “log Dec.” Table (Generated) — −log<sub>10</sub>(cos δ)</div>
        <table class="mini-table">
          <thead><tr><th>|Dec|</th><th>+00′</th><th>+30′</th><th>Used For</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  /** Mini Nautical Almanac Daily Page excerpt for Preceding & Following Hours (Moon + Other Body). */
  function renderDailyPageLunarMini(ctx) {
    const { jdHr1, dT, otherWatch, hr1Info } = ctx;
    const isStar = otherWatch.kind === 'star';
    let rows = '';
    for (let hOff = -1; hOff <= 2; hOff++) {
      const jd = jdHr1 + hOff / 24;
      const info = LE.jdToUTCComponents(jd);
      const mP = LE.getBodyAtJD('moon', jd, dT);
      const oP = LE.getBodyAtJD(ctx.params.otherBodyId, jd, dT);
      const cls = (hOff === 0 || hOff === 1) ? 'na-active' : '';
      const tag = hOff === 0 ? 'Prev Hr' : hOff === 1 ? 'Foll Hr' : '';
      rows += `
        <tr class="${cls}">
          <td class="num">${M.pad2(info.h)}h ${tag ? `<small>(${tag})</small>` : ''}</td>
          <td class="num">${M.fmtDM360(mP.gha, 1)}</td>
          <td class="num">${M.fmtDM(mP.dec, 1, 'N', 'S')}</td>
          <td class="num">${mP.hp.toFixed(1)}′</td>
          <td class="num">${M.fmtDM360(isStar ? oP.ghaAries : oP.gha, 1)}</td>
          <td class="num">${isStar ? M.fmtDM360(oP.sha, 1) : M.fmtDM(oP.dec, 1, 'N', 'S')}</td>
        </tr>`;
    }
    return `
      <div class="mini-table-wrap yellow-page">
        <div class="mini-table-cap">Nautical Almanac Daily Page Excerpt — ${hr1Info.readableDate} (Moon &amp; ${otherWatch.label})</div>
        <table class="mini-table">
          <thead>
            <tr>
              <th>GMT</th>
              <th>Moon GHA</th>
              <th>Moon Dec</th>
              <th>HP</th>
              <th>${isStar ? 'GHA ♈&#xFE0E;' : otherWatch.label + ' GHA'}</th>
              <th>${isStar ? 'Star SHA' : otherWatch.label + ' Dec'}</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="mini-table-note">Because lunar distance timing uses whole GMT hours directly, you read <strong>zero Yellow-Page increments</strong> — only the exact whole-hour GHA &amp; Dec rows!</div>
      </div>`;
  }

  /** Mini Table 7 (Proportional Log of Arc) & Table 8 (Proportional Log of Time) side-by-side! */
  function renderTables78Mini(ctx) {
    const { d1ToDMin, d1ToD2Min, minPastHr1, secPastHr1 } = ctx;
    // Table 7 sample rows around D~D#1 and D#2~D#1
    const arcPts = [
      Math.max(0.2, M.roundTo(d1ToDMin - 0.2, 1)),
      Math.max(0.2, M.roundTo(d1ToDMin, 1)),
      Math.max(0.2, M.roundTo(d1ToDMin + 0.2, 1)),
      Math.max(0.2, M.roundTo(d1ToD2Min - 0.2, 1)),
      Math.max(0.2, M.roundTo(d1ToD2Min, 1)),
      Math.max(0.2, M.roundTo(d1ToD2Min + 0.2, 1))
    ];
    const uniqArc = [...new Set(arcPts)].sort((a, b) => a - b);
    let t7Rows = '';
    for (const a of uniqArc) {
      const isNum = Math.abs(a - d1ToDMin) < 0.06;
      const isDen = Math.abs(a - d1ToD2Min) < 0.06;
      const tag = isNum ? 'D~D#1' : isDen ? 'D#2~D#1' : '';
      t7Rows += `
        <tr class="${tag ? 'na-active' : ''}">
          <td class="num">${a.toFixed(1)}′</td>
          <td class="num">${LE.table7(a).toFixed(4)}</td>
          <td class="muted">${tag}</td>
        </tr>`;
    }

    // Table 8 sample rows around elapsed time
    const tSec = Math.max(10, Math.min(3590, minPastHr1 * 60 + secPastHr1));
    let t8Rows = '';
    for (let off = -10; off <= 10; off += 5) {
      const s = Math.max(1, Math.min(3599, tSec + off));
      const mm = Math.floor(s / 60);
      const ss = s % 60;
      const isAct = off === 0;
      t8Rows += `
        <tr class="${isAct ? 'na-active' : ''}">
          <td class="num">${M.pad2(mm)}m ${M.pad2(ss)}s</td>
          <td class="num">${LE.table8(s).toFixed(4)}</td>
        </tr>`;
    }

    return `
      <div class="mini-table-wrap yellow-page">
        <div class="mini-table-cap">Stark Table 7 (log<sub>10</sub>(240 / Δ′)) &amp; Table 8 (log<sub>10</sub>(3600 / t<sub>s</sub>))</div>
        <div class="mini-table-split">
          <table class="mini-table">
            <thead><tr><th>Arc Δ′</th><th>Table 7</th><th>Role</th></tr></thead>
            <tbody>${t7Rows}</tbody>
          </table>
          <table class="mini-table">
            <thead><tr><th>Time (m s)</th><th>Table 8</th></tr></thead>
            <tbody>${t8Rows}</tbody>
          </table>
        </div>
        <div class="mini-table-note">Notice <code>T7(D~D#1) − T7(D#2~D#1) = log<sub>10</sub>((D#2~D#1)/(D~D#1)) = log<sub>10</sub>(3600/t<sub>s</sub>) = T8(t<sub>s</sub>)</code> — the <code>240′</code> base cancels identically, turning 60-minute proportional division into one subtraction!</div>
      </div>`;
  }

  CelNav.LunarTableGen = {
    renderTable1Mini,
    renderWrongWayMini,
    renderTable2Mini,
    renderTable3Mini,
    renderTables456Mini,
    renderTableKMini,
    renderGaussianMini,
    renderLogDecMini,
    renderDailyPageLunarMini,
    renderTables78Mini
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
