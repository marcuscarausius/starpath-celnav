/**
 * lunarApp.js — Interactive controller for the Guided Stark Lunar Distance Lab (lunar.html).
 * Mirrors every Form 104 UX convention:
 *  - 4-category Color Key spotlighting (External / Table / Calc / Copied)
 *  - Guided (Acronyms + inline linked Formula Cards) vs. Compact Stark Form mode
 *  - Formula Auto-Fill vs. Manual Practice + per-table hybrid chips + Check vs ƒ deltas
 *  - Dynamic SVG flow arrows (in-band always; cross-band in Compact mode)
 *  - Preserved <details> open state across live re-renders
 *  - Responsive typography + A−/100%/A+ font scale saved in localStorage ('celnav_font_scale')
 *  - Draggable 3D Celestial Sphere & Live Lunar Clock / Limb Geometry SVG Lab
 */
(function () {
  'use strict';

  const {
    MathUtil: M,
    STARS,
    LunarEngine: LE,
    LunarFormulaDocs: LDocs,
    LunarDiagrams: LDiag,
    LunarPresets
  } = window.CelNav;

  const $ = (id) => document.getElementById(id);

  // ── Application State ──────────────────────────────────────────────────────
  const state = {
    presetId: 'sun-moon-classic',
    compactMode: false,
    roundStark: true,
    showManualChecks: true,
    exaggerateShift: true,
    lockedSrcFilter: null,
    activeLinkId: null,
    sphereAz: 40,
    sphereEl: 24,
    sections: {
      tbl1: 'formula',
      tbl23: 'formula',
      tbl456: 'formula',
      kgauss: 'formula',
      almanac: 'formula',
      tbl78: 'formula'
    },
    date: '2026-01-23',
    watchGmtH: 22, watchGmtM: 32, watchGmtS: 54,
    otherBodyId: 'sun',
    altSource: 'measured',
    drLatDeg: 34, drLatMin: 12.0, drLatHemi: 'N',
    drLonDeg: 128, drLonMin: 27.0, drLonHemi: 'W',
    heVal: 12, heUnit: 'ft',
    icSign: 1, icMin: 1.4,
    instSign: 1, instErrMin: 0.0,
    moonAltLimb: 'LL',
    otherAltLimb: 'LL',
    moonDistLimb: 'near',
    hsMoonDeg: 47, hsMoonMin: 56.0,
    hsOtherDeg: 30, hsOtherMin: 36.0,
    dsDeg: 60, dsMin: 30.0,
    tempC: 14, pressureMb: 1016,
    p3: {
      bodyTarget: 'moon',
      t1H: 22, t1M: 28, t1S: 42,
      tObsH: 22, tObsM: 32, tObsS: 54,
      t2H: 22, t2M: 38, t2S: 2,
      h1D: 47, h1M: 12.0,
      h2D: 48, h2M: 45.0
    },
    manual: {}
  };

  let allPresets = [];
  let lastCtx = null;
  let lastAdjCtx = null;

  // ── Helpers ────────────────────────────────────────────────────────────────
  function captureDetailsState(containerId) {
    const el = $(containerId);
    if (!el) return [];
    return Array.from(el.querySelectorAll('details.tbl-fold')).map((d) => d.open);
  }
  function restoreDetailsState(containerId, flags) {
    const el = $(containerId);
    if (!el || !flags.length) return;
    Array.from(el.querySelectorAll('details.tbl-fold')).forEach((d, i) => {
      if (flags[i]) d.open = true;
    });
  }

  function setCheckDelta(id, manualVal, formulaVal, decimals = 1, unit = '′') {
    const el = $(id);
    if (!el) return;
    if (!state.showManualChecks || !Number.isFinite(manualVal) || !Number.isFinite(formulaVal)) {
      el.textContent = '';
      el.className = 'chk-delta';
      return;
    }
    const diff = manualVal - formulaVal;
    const tol = Math.pow(10, -decimals) * 1.5;
    if (Math.abs(diff) <= tol) {
      el.textContent = '✓';
      el.className = 'chk-delta ok';
    } else {
      el.textContent = `${diff > 0 ? '+' : '−'}${Math.abs(diff).toFixed(decimals)}${unit}`;
      el.className = 'chk-delta warn';
    }
  }

  function populateBodySelect() {
    const sel = $('in-other-body');
    sel.innerHTML = '';
    const groups = [
      { label: 'Sun (Most Common Daylight Lunar)', items: [['sun', '☀ Sun']] },
      {
        label: 'Navigational Planets (Bright Ecliptic Targets)',
        items: [
          ['venus', '♀ Venus (with parallax p)'],
          ['mars', '♂ Mars (with parallax p)'],
          ['jupiter', '♃ Jupiter'],
          ['saturn', '♄ Saturn']
        ]
      },
      {
        label: 'Navigational Stars (Hipparcos J2000 — uses SHA + GHA ♈︎)',
        items: STARS.slice()
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((s) => [`star:${s.name}`, `★ ${s.name} (${s.bayer}, mag ${s.mag.toFixed(1)})`])
      }
    ];
    for (const g of groups) {
      const og = document.createElement('optgroup');
      og.label = g.label;
      for (const [val, txt] of g.items) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = txt;
        og.appendChild(opt);
      }
      sel.appendChild(og);
    }
  }

  function renderPresetButtons() {
    const host = $('preset-buttons');
    host.innerHTML = '';
    for (const p of allPresets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn';
      btn.dataset.pid = p.id;
      btn.title = `${p.title} — ${p.subtitle}`;
      btn.textContent = p.badge;
      btn.addEventListener('click', () => loadPreset(p, true));
      host.appendChild(btn);
    }
  }

  function loadPreset(preset, userTriggered) {
    state.presetId = preset.id;
    Object.assign(state, preset.data);
    state.p3 = Object.assign({}, preset.data.p3);
    syncInputsFromState();

    $('story-text').innerHTML = `<strong>${preset.title}:</strong> ${preset.story}`;
    document.querySelectorAll('.preset-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.pid === preset.id);
    });

    const ctx = computeCurrentSight();
    seedManualFromCtx(ctx);
    autoFrameSphere(ctx);
    updateAll();

    if (userTriggered && preset.openPage3) {
      const det = $('p3-fold');
      if (det) det.open = true;
      $('sec-p3').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function syncInputsFromState() {
    $('in-date').value = state.date;
    $('in-wgmt-h').value = state.watchGmtH;
    $('in-wgmt-m').value = state.watchGmtM;
    $('in-wgmt-s').value = state.watchGmtS;
    $('in-other-body').value = state.otherBodyId;
    $('in-drlat-d').value = state.drLatDeg;
    $('in-drlat-m').value = state.drLatMin;
    $('in-drlat-h').value = state.drLatHemi;
    $('in-drlon-d').value = state.drLonDeg;
    $('in-drlon-m').value = state.drLonMin;
    $('in-drlon-h').value = state.drLonHemi;
    $('in-he').value = state.heVal;
    $('in-he-unit').value = state.heUnit;
    $('in-ic-sign').value = String(state.icSign);
    $('in-ic-m').value = state.icMin;
    $('in-inst-sign').value = String(state.instSign);
    $('in-inst-m').value = state.instErrMin;
    $('in-moon-alt-limb').value = state.moonAltLimb;
    $('in-other-alt-limb').value = state.otherAltLimb;
    $('in-moon-dist-limb').value = state.moonDistLimb;
    $('in-hsm-d').value = state.hsMoonDeg;
    $('in-hsm-m').value = state.hsMoonMin;
    $('in-hso-d').value = state.hsOtherDeg;
    $('in-hso-m').value = state.hsOtherMin;
    $('in-ds-d').value = state.dsDeg;
    $('in-ds-m').value = state.dsMin;
    $('in-temp').value = state.tempC;
    $('in-press').value = state.pressureMb;

    // Page 3 inputs
    const p3 = state.p3;
    $('in-p3-body').value = p3.bodyTarget;
    $('in-p3-t1-h').value = p3.t1H; $('in-p3-t1-m').value = p3.t1M; $('in-p3-t1-s').value = p3.t1S;
    $('in-p3-tobs-h').value = p3.tObsH; $('in-p3-tobs-m').value = p3.tObsM; $('in-p3-tobs-s').value = p3.tObsS;
    $('in-p3-t2-h').value = p3.t2H; $('in-p3-t2-m').value = p3.t2M; $('in-p3-t2-s').value = p3.t2S;
    $('in-p3-h1-d').value = p3.h1D; $('in-p3-h1-m').value = p3.h1M;
    $('in-p3-h2-d').value = p3.h2D; $('in-p3-h2-m').value = p3.h2M;
  }

  function readStateFromInputs() {
    state.date = $('in-date').value || '2026-01-23';
    state.watchGmtH = Math.max(0, Math.min(23, Math.floor(M.num($('in-wgmt-h').value, 0))));
    state.watchGmtM = Math.max(0, Math.min(59, Math.floor(M.num($('in-wgmt-m').value, 0))));
    state.watchGmtS = Math.max(0, Math.min(59.9, M.num($('in-wgmt-s').value, 0)));
    state.otherBodyId = $('in-other-body').value;
    state.drLatDeg = Math.max(0, Math.min(89, Math.floor(M.num($('in-drlat-d').value, 0))));
    state.drLatMin = Math.max(0, Math.min(59.9, M.num($('in-drlat-m').value, 0)));
    state.drLatHemi = $('in-drlat-h').value;
    state.drLonDeg = Math.max(0, Math.min(179, Math.floor(M.num($('in-drlon-d').value, 0))));
    state.drLonMin = Math.max(0, Math.min(59.9, M.num($('in-drlon-m').value, 0)));
    state.drLonHemi = $('in-drlon-h').value;
    state.heVal = Math.max(0, M.num($('in-he').value, 0));
    state.heUnit = $('in-he-unit').value;
    state.icSign = M.num($('in-ic-sign').value, 1) < 0 ? -1 : 1;
    state.icMin = Math.max(0, Math.min(59.9, M.num($('in-ic-m').value, 0)));
    state.instSign = M.num($('in-inst-sign').value, 1) < 0 ? -1 : 1;
    state.instErrMin = Math.max(0, Math.min(59.9, M.num($('in-inst-m').value, 0)));
    state.moonAltLimb = $('in-moon-alt-limb').value;
    state.otherAltLimb = $('in-other-alt-limb').value;
    state.moonDistLimb = $('in-moon-dist-limb').value;
    state.hsMoonDeg = Math.max(0, Math.min(89, Math.floor(M.num($('in-hsm-d').value, 0))));
    state.hsMoonMin = Math.max(0, Math.min(59.9, M.num($('in-hsm-m').value, 0)));
    state.hsOtherDeg = Math.max(0, Math.min(89, Math.floor(M.num($('in-hso-d').value, 0))));
    state.hsOtherMin = Math.max(0, Math.min(59.9, M.num($('in-hso-m').value, 0)));
    state.dsDeg = Math.max(0, Math.min(160, Math.floor(M.num($('in-ds-d').value, 0))));
    state.dsMin = Math.max(0, Math.min(59.9, M.num($('in-ds-m').value, 0)));
    state.tempC = M.num($('in-temp').value, 10);
    state.pressureMb = M.num($('in-press').value, 1010);

    // Page 3
    const p3 = state.p3;
    p3.bodyTarget = $('in-p3-body').value;
    p3.t1H = Math.max(0, Math.min(23, Math.floor(M.num($('in-p3-t1-h').value, 0))));
    p3.t1M = Math.max(0, Math.min(59, Math.floor(M.num($('in-p3-t1-m').value, 0))));
    p3.t1S = Math.max(0, Math.min(59, Math.floor(M.num($('in-p3-t1-s').value, 0))));
    p3.tObsH = Math.max(0, Math.min(23, Math.floor(M.num($('in-p3-tobs-h').value, 0))));
    p3.tObsM = Math.max(0, Math.min(59, Math.floor(M.num($('in-p3-tobs-m').value, 0))));
    p3.tObsS = Math.max(0, Math.min(59, Math.floor(M.num($('in-p3-tobs-s').value, 0))));
    p3.t2H = Math.max(0, Math.min(23, Math.floor(M.num($('in-p3-t2-h').value, 0))));
    p3.t2M = Math.max(0, Math.min(59, Math.floor(M.num($('in-p3-t2-m').value, 0))));
    p3.t2S = Math.max(0, Math.min(59, Math.floor(M.num($('in-p3-t2-s').value, 0))));
    p3.h1D = Math.max(0, Math.min(89, Math.floor(M.num($('in-p3-h1-d').value, 0))));
    p3.h1M = Math.max(0, Math.min(59.9, M.num($('in-p3-h1-m').value, 0)));
    p3.h2D = Math.max(0, Math.min(89, Math.floor(M.num($('in-p3-h2-d').value, 0))));
    p3.h2M = Math.max(0, Math.min(59.9, M.num($('in-p3-h2-m').value, 0)));
  }

  function computeCurrentSight() {
    const [y, mo, da] = (state.date || '2026-01-23').split('-').map(Number);
    const drLat = M.dmToDeg(state.drLatDeg, state.drLatMin, state.drLatHemi === 'S' ? -1 : 1);
    const drLonEast = M.dmToDeg(state.drLonDeg, state.drLonMin, state.drLonHemi === 'W' ? -1 : 1);
    return LE.evaluateLunarSight({
      utcYear: y || 2026, utcMonth: mo || 1, utcDay: da || 23,
      watchGmtH: state.watchGmtH, watchGmtM: state.watchGmtM, watchGmtS: state.watchGmtS,
      drLatDeg: drLat, drLonDeg: drLonEast,
      otherBodyId: state.otherBodyId,
      altSource: state.altSource,
      heVal: state.heVal, heUnit: state.heUnit,
      moonAltLimb: state.moonAltLimb, otherAltLimb: state.otherAltLimb,
      hsMoonDeg: M.dmToDeg(state.hsMoonDeg, state.hsMoonMin, 1),
      hsOtherDeg: M.dmToDeg(state.hsOtherDeg, state.hsOtherMin, 1),
      dsDeg: M.dmToDeg(state.dsDeg, state.dsMin, 1),
      icMin: state.icSign * state.icMin,
      instErrMin: state.instSign * state.instErrMin,
      moonDistLimb: state.moonDistLimb,
      tempC: state.tempC, pressureMb: state.pressureMb,
      roundStark: state.roundStark,
      sections: state.sections,
      manual: state.manual
    });
  }

  function seedManualFromCtx(ctx) {
    state.manual = {
      hpMoon: M.roundTo(ctx.hpMoonFormula, 1),
      pOther: M.roundTo(ctx.pOtherFormula, 2),
      saCorrMin: M.roundTo(ctx.saCorrFormulaMin, 1),
      maCorrMin: M.roundTo(ctx.maCorrFormulaMin, 1),
      maWwpMin: M.roundTo(ctx.maWwpFormulaMin, 1),
      maWwrefMin: M.roundTo(ctx.maWwrefFormulaMin, 1),
      t2MainC: M.roundTo(ctx.t2.mainCorrMin, 2),
      t2RemC: M.roundTo(ctx.t2.remCorrMin, 2),
      t3C: M.roundTo(ctx.t3.corrMin, 2),
      t2MainQ: M.roundTo(ctx.t2.mainQ * 100000, 1),
      t2RemQ: M.roundTo(ctx.t2.remQ * 100000, 1),
      t3Q: M.roundTo(ctx.t3.q3 * 100000, 1),
      t4: M.roundTo(ctx.t4.sdAug, 2),
      t5: M.roundTo(ctx.t5SunSD, 2),
      t6: M.roundTo(ctx.t6TotalFormula, 2),
      kDiff: M.roundTo(ctx.kDiffFormula, 5),
      kSum: M.roundTo(ctx.kSumFormula, 5),
      kHH: M.roundTo(ctx.kHHFormula, 5),
      t7Num: M.roundTo(ctx.t7NumFormula, 4),
      t7Den: M.roundTo(ctx.t7DenFormula, 4)
    };
    document.querySelectorAll('[data-mkey]').forEach((el) => {
      const k = el.dataset.mkey;
      if (state.manual[k] !== undefined) el.value = state.manual[k];
    });
  }

  function autoFrameSphere(ctx) {
    // Center camera azimuth halfway between Moon and Other Body azimuths!
    const a1 = ctx.znMoon, a2 = ctx.znOther;
    const x = M.sinD(a1) + M.sinD(a2);
    const y = M.cosD(a1) + M.cosD(a2);
    const midAz = Math.hypot(x, y) > 0.05 ? M.wrap360(M.atan2D(x, y)) : a1;
    state.sphereAz = M.wrap360(180 - midAz + 12);
    state.sphereEl = 26;
  }

  // ── Main Render Pipeline ───────────────────────────────────────────────────
  function updateAll() {
    const ctx = computeCurrentSight();
    lastCtx = ctx;

    // 1. Body classes & mode toggles
    document.body.classList.toggle('is-compact', state.compactMode);
    $('view-guided').classList.toggle('active', !state.compactMode);
    $('view-compact').classList.toggle('active', state.compactMode);

    $('opt-alt-measured').classList.toggle('active', state.altSource === 'measured');
    $('opt-alt-computed').classList.toggle('active', state.altSource === 'computed');

    const anyManual = Object.values(state.sections).some((v) => v === 'manual');
    const allManual = Object.values(state.sections).every((v) => v === 'manual');
    $('mode-formula').classList.toggle('active', !anyManual);
    $('mode-manual').classList.toggle('active', allManual);
    $('wrap-check-manual').style.display = anyManual ? 'inline-flex' : 'none';
    $('banner-mode-tag').textContent = allManual
      ? 'Manual Practice Mode'
      : anyManual
        ? 'Hybrid Mode'
        : 'Formula Mode';

    document.querySelectorAll('.src-chip').forEach((chip) => {
      const sec = chip.dataset.sec;
      const isF = state.sections[sec] === 'formula';
      chip.classList.toggle('is-formula', isF);
      chip.classList.toggle('is-manual', !isF);
      chip.querySelector('b').textContent = isF ? 'ƒ' : '✎';
    });

    document.querySelectorAll('.lookup-cell[data-sec]').forEach((cell) => {
      const isMan = state.sections[cell.dataset.sec] === 'manual';
      cell.classList.toggle('is-manual-cell', isMan);
    });
    document.querySelectorAll('.badge-f[data-fsec]').forEach((b) => {
      const isMan = state.sections[b.dataset.fsec] === 'manual';
      b.textContent = isMan ? '✎' : 'ƒ';
      b.classList.toggle('is-m', isMan);
    });

    // Enable/disable Sun altitude limb control
    const isSun = ctx.otherWatch.kind === 'sun';
    $('wrap-other-alt-limb').style.display = (isSun && state.altSource === 'measured') ? 'inline-flex' : 'none';
    $('wrap-moon-alt-limb').style.display = state.altSource === 'measured' ? 'inline-flex' : 'none';

    // 2. Render all 5 sections + Comparison + Visual Lab
    renderSection1(ctx);
    renderSection2(ctx);
    renderSection3(ctx);
    renderSection4(ctx);
    renderSection5();
    renderCompareStrip(ctx);
    renderVisualLab(ctx);

    // 3. Inline Formula Bands (preserving <details> open state!)
    const f1Open = captureDetailsState('fband-l1');
    const f2Open = captureDetailsState('fband-l2');
    const f3Open = captureDetailsState('fband-l3');
    const f4Open = captureDetailsState('fband-l4');
    const f5Open = captureDetailsState('fband-l5');

    $('fband-l1').innerHTML = LDocs.renderSec1Formulas(ctx);
    $('fband-l2').innerHTML = LDocs.renderSec2Formulas(ctx);
    $('fband-l3').innerHTML = LDocs.renderSec3Formulas(ctx);
    $('fband-l4').innerHTML = LDocs.renderSec4Formulas(ctx);
    if (lastAdjCtx) {
      $('fband-l5').innerHTML = LDocs.renderSec5Formulas(lastAdjCtx, {
        bodyTarget: state.p3.bodyTarget,
        h1Deg: M.dmToDeg(state.p3.h1D, state.p3.h1M, 1)
      });
    }

    restoreDetailsState('fband-l1', f1Open);
    restoreDetailsState('fband-l2', f2Open);
    restoreDetailsState('fband-l3', f3Open);
    restoreDetailsState('fband-l4', f4Open);
    restoreDetailsState('fband-l5', f5Open);

    bindFormulaCardHover();
    applyLinkHighlight(state.activeLinkId);
    requestAnimationFrame(() => drawFlowArrows(ctx));
  }

  function bodyLimbSvg(kind, limb) {
    if (kind === 'moon') {
      const barY = limb === 'UL' ? 3 : 21;
      return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5.5A7 7 0 1 0 15.5 18.5A5.2 5.2 0 1 1 15.5 5.5Z" fill="#102437"/><line x1="3" y1="${barY}" x2="21" y2="${barY}" stroke="#a93829" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    }
    if (kind === 'sun') {
      const barY = limb === 'UL' ? 3 : 21;
      return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" fill="#d9a12b" stroke="#102437" stroke-width="1.5"/><line x1="3" y1="${barY}" x2="21" y2="${barY}" stroke="#a93829" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    }
    if (kind === 'star') {
      return `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,3 14.4,9 21,9.5 16,13.8 17.5,20.5 12,16.8 6.5,20.5 8,13.8 3,9.5 9.6,9" fill="#9a691b" stroke="#102437" stroke-width="1.1"/></svg>`;
    }
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5.5" fill="#245370" stroke="#102437" stroke-width="1.4"/><ellipse cx="12" cy="12" rx="10" ry="3.2" fill="none" stroke="#9a691b" stroke-width="1.4" transform="rotate(-18 12 12)"/></svg>`;
  }

  function renderSection1(ctx) {
    const isComp = state.altSource === 'computed';

    $('s1-other-label').textContent = ctx.otherWatch.label;
    $('s1-other-icon').innerHTML = bodyLimbSvg(ctx.otherWatch.kind, state.otherAltLimb);
    $('s1-moon-icon').innerHTML = bodyLimbSvg('moon', state.moonAltLimb);

    // Show Measured Hs rows vs Computed Hc rows
    $('row-sa-hs').style.display = isComp ? 'none' : '';
    $('row-ma-hs').style.display = isComp ? 'none' : '';
    $('row-sa-hc').style.display = isComp ? '' : 'none';
    $('row-ma-hc').style.display = isComp ? '' : 'none';
    $('row-ma-t1').style.display = isComp ? 'none' : '';
    $('row-ma-wwp').style.display = isComp ? '' : 'none';
    $('row-ma-wwref').style.display = isComp ? '' : 'none';
    $('lbl-sa-t1').textContent = isComp ? 'WWRef' : 'Table 1';

    const hco = M.degToDM(ctx.pzxOther.hcDeg, 1);
    const hcm = M.degToDM(ctx.pzxMoon.hcDeg, 1);
    $('out-hco-d').textContent = hco.deg;
    $('out-hco-m').textContent = M.fmtMin(hco.min, 1);
    $('out-hcm-d').textContent = hcm.deg;
    $('out-hcm-m').textContent = M.fmtMin(hcm.min, 1);

    $('out-sa-corr').textContent = M.fmtSignedMin(ctx.saCorrUsedMin, 1);
    $('out-ma-corr').textContent = M.fmtSignedMin(ctx.maCorrUsedMin, 1);
    $('out-ma-wwp').textContent = M.fmtSignedMin(ctx.maWwpUsedMin, 1);
    $('out-ma-wwref').textContent = M.fmtSignedMin(ctx.maWwrefUsedMin, 1);

    setCheckDelta('chk-sa-corr', state.manual.saCorrMin, ctx.saCorrFormulaMin, 1);
    setCheckDelta('chk-ma-corr', state.manual.maCorrMin, ctx.maCorrFormulaMin, 1);
    setCheckDelta('chk-ma-wwp', state.manual.maWwpMin, ctx.maWwpFormulaMin, 1);
    setCheckDelta('chk-ma-wwref', state.manual.maWwrefMin, ctx.maWwrefFormulaMin, 1);

    const saDM = M.degToDM(ctx.saDeg, 1);
    const maDM = M.degToDM(ctx.maDeg, 1);
    $('out-sa-d').textContent = saDM.deg; $('out-sa-m').textContent = M.fmtMin(saDM.min, 1);
    $('out-ma-d').textContent = maDM.deg; $('out-ma-m').textContent = M.fmtMin(maDM.min, 1);

    // Active branch: Left (Sa >= Ma, subtract C) vs Right (Ma > Sa, add C)
    const isRight = ctx.altCol === 'ma-greater';
    $('col-alt-left').classList.toggle('branch-active', !isRight);
    $('col-alt-left').classList.toggle('branch-dim', isRight);
    $('col-alt-right').classList.toggle('branch-active', isRight);
    $('col-alt-right').classList.toggle('branch-dim', !isRight);
    $('alt-or-arrow').textContent = isRight ? 'Sa ↘' : '↙ Ma';

    const masaDM = M.degToDM(ctx.maSimSaDeg, 1);
    const hhDM = M.degToDM(ctx.hhDeg, 1);

    if (!isRight) {
      $('out-sa-less-d').textContent = maDM.deg; $('out-sa-less-m').textContent = M.fmtMin(maDM.min, 1);
      $('out-masa-l-d').textContent = masaDM.deg; $('out-masa-l-m').textContent = M.fmtMin(masaDM.min, 1);
      $('out-c-l').textContent = `${ctx.sumCRoundedMin.toFixed(1)}′`;
      $('out-hh-l-d').textContent = hhDM.deg; $('out-hh-l-m').textContent = M.fmtMin(hhDM.min, 1);

      $('out-ma-less-d').textContent = '—'; $('out-ma-less-m').textContent = '—';
      $('out-masa-r-d').textContent = '—'; $('out-masa-r-m').textContent = '—';
      $('out-c-r').textContent = '—';
      $('out-hh-r-d').textContent = '—'; $('out-hh-r-m').textContent = '—';
    } else {
      $('out-ma-less-d').textContent = saDM.deg; $('out-ma-less-m').textContent = M.fmtMin(saDM.min, 1);
      $('out-masa-r-d').textContent = masaDM.deg; $('out-masa-r-m').textContent = M.fmtMin(masaDM.min, 1);
      $('out-c-r').textContent = `${ctx.sumCRoundedMin.toFixed(1)}′`;
      $('out-hh-r-d').textContent = hhDM.deg; $('out-hh-r-m').textContent = M.fmtMin(hhDM.min, 1);

      $('out-sa-less-d').textContent = '—'; $('out-sa-less-m').textContent = '—';
      $('out-masa-l-d').textContent = '—'; $('out-masa-l-m').textContent = '—';
      $('out-c-l').textContent = '—';
      $('out-hh-l-d').textContent = '—'; $('out-hh-l-m').textContent = '—';
    }

    // Right column: HP, p, Table 2 (main + sidebar), Table 3, Sum & Q
    $('out-hp-moon').textContent = `${ctx.hpMoonUsed.toFixed(1)}′`;
    setCheckDelta('chk-hp-moon', state.manual.hpMoon, ctx.hpMoonFormula, 1);
    $('wrap-p-other').style.display = ctx.isVenusOrMars ? '' : 'none';
    $('out-p-other').textContent = `${ctx.pOtherUsed.toFixed(2)}′`;
    setCheckDelta('chk-p-other', state.manual.pOther, ctx.pOtherFormula, 2);

    $('lbl-t2-main').textContent = `Table 2 (HP ${ctx.t2.hpBase}′)`;
    $('lbl-t2-rem').textContent = `Sidebar (+${ctx.t2.hpRem.toFixed(1)}′)`;
    $('lbl-t3-body').textContent = `Table 3 (${ctx.otherWatch.label.split(' ')[0]})`;

    $('out-t2-main-c').textContent = `${ctx.t2MainC.toFixed(2)}′`;
    $('out-t2-rem-c').textContent = `${ctx.t2RemC.toFixed(2)}′`;
    $('out-t3-c').textContent = `${ctx.t3C.toFixed(2)}′`;

    $('out-t2-main-q').textContent = LE.fmtQStark(ctx.t2MainQ);
    $('out-t2-rem-q').textContent = LE.fmtQStark(ctx.t2RemQ);
    $('out-t3-q').textContent = LE.fmtQStark(ctx.t3Q);

    setCheckDelta('chk-t2-main-c', state.manual.t2MainC, ctx.t2.mainCorrMin, 2);
    setCheckDelta('chk-t2-rem-c', state.manual.t2RemC, ctx.t2.remCorrMin, 2);
    setCheckDelta('chk-t3-c', state.manual.t3C, ctx.t3.corrMin, 2);
    setCheckDelta('chk-t2-main-q', state.manual.t2MainQ, ctx.t2.mainQ * 100000, 1, '');
    setCheckDelta('chk-t2-rem-q', state.manual.t2RemQ, ctx.t2.remQ * 100000, 1, '');
    setCheckDelta('chk-t3-q', state.manual.t3Q, ctx.t3.q3 * 100000, 1, '');

    $('out-t23-sum-c').textContent = `${ctx.sumCMin.toFixed(2)}′ → ${ctx.sumCRoundedMin.toFixed(1)}′`;
    $('out-q-sum').textContent = LE.fmtQStark(ctx.sumQ);
  }

  function renderSection2(ctx) {
    const isSun = ctx.otherWatch.kind === 'sun';
    $('row-t5-sun').classList.toggle('is-muted-row', !isSun);

    $('out-t4').textContent = `${ctx.t4Used.toFixed(2)}′`;
    $('out-t5').textContent = isSun ? `${ctx.t5Used.toFixed(2)}′` : '0.00′';
    $('out-t45-sum').textContent = `${ctx.t45Sum.toFixed(2)}′`;
    $('out-t6').textContent = `${ctx.t6Used.toFixed(2)}′`;
    $('row-t6').classList.toggle('is-hot-t6', ctx.t6Used >= 0.05);
    $('out-t456-net').textContent = `${ctx.netSdBeforeRound.toFixed(2)}′ → ${ctx.netSdRounded.toFixed(1)}′`;

    setCheckDelta('chk-t4', state.manual.t4, ctx.t4.sdAug, 2);
    setCheckDelta('chk-t5', state.manual.t5, ctx.t5SunSD, 2);
    setCheckDelta('chk-t6', state.manual.t6, ctx.t6TotalFormula, 2);

    // off (+) and on (-) columns
    $('out-ic-off').textContent = ctx.icOff > 0 ? `${ctx.icOff.toFixed(1)}′` : '—';
    $('out-ic-on').textContent = ctx.icOn > 0 ? `${ctx.icOn.toFixed(1)}′` : '—';
    $('out-inst-off').textContent = ctx.instOff > 0 ? `${ctx.instOff.toFixed(1)}′` : '—';
    $('out-inst-on').textContent = ctx.instOn > 0 ? `${ctx.instOn.toFixed(1)}′` : '—';
    $('out-limb-off').textContent = ctx.limbOff > 0 ? `${ctx.limbOff.toFixed(1)}′` : '—';
    $('out-limb-on').textContent = ctx.limbOn > 0 ? `${ctx.limbOn.toFixed(1)}′` : '—';
    $('cell-limb-off').classList.toggle('limb-active', state.moonDistLimb === 'near');
    $('cell-limb-on').classList.toggle('limb-active', state.moonDistLimb === 'far');

    const dsPlusDM = M.degToDM(ctx.dsPlusOffDeg, 1);
    const daDM = M.degToDM(ctx.daDeg, 1);
    const masaDM = M.degToDM(ctx.maSimSaDeg, 1);
    const dMinDM = M.degToDM(ctx.daMinusAltDeg, 1);
    const dPlsDM = M.degToDM(ctx.daPlusAltDeg, 1);
    const hhDM = M.degToDM(ctx.hhDeg, 1);

    $('out-ds-offsum-d').textContent = dsPlusDM.deg;
    $('out-ds-offsum-m').textContent = M.fmtMin(dsPlusDM.min, 1);
    $('out-ds-onsum').textContent = ctx.onColSumMin > 0 ? `− ${ctx.onColSumMin.toFixed(1)}′` : '− 0.0′';
    $('out-da-d').textContent = daDM.deg; $('out-da-m').textContent = M.fmtMin(daDM.min, 1);
    $('out-s2-masa-d').textContent = masaDM.deg; $('out-s2-masa-m').textContent = M.fmtMin(masaDM.min, 1);
    $('out-da-minus-d').textContent = dMinDM.deg; $('out-da-minus-m').textContent = M.fmtMin(dMinDM.min, 1);
    $('out-da-plus-d').textContent = dPlsDM.deg; $('out-da-plus-m').textContent = M.fmtMin(dPlsDM.min, 1);

    // K column
    $('out-k-diff').innerHTML = LE.fmtK(ctx.kDiffUsed, true);
    $('out-k-sum').innerHTML = LE.fmtK(ctx.kSumUsed, true);
    $('out-k-twosum').innerHTML = LE.fmtK(ctx.kTwoSum, true);
    $('out-k-half').innerHTML = LE.fmtK6(ctx.kHalf, true);
    $('out-s2-q').innerHTML = LE.fmtK6(ctx.sumQ, true);
    $('out-k-halfq').innerHTML = LE.fmtK(ctx.kHalfPlusQ, true);

    setCheckDelta('chk-k-diff', state.manual.kDiff, ctx.kDiffFormula, 5, '');
    setCheckDelta('chk-k-sum', state.manual.kSum, ctx.kSumFormula, 5, '');
    setCheckDelta('chk-k-hh', state.manual.kHH, ctx.kHHFormula, 5, '');

    // Gaussian Clearing Block
    $('out-s2-hh-d').textContent = hhDM.deg; $('out-s2-hh-m').textContent = M.fmtMin(hhDM.min, 1);
    $('out-k-hh').innerHTML = LE.fmtK(ctx.kHHUsed, true);

    renderGaussianBox('s2', ctx.clearGauss);

    const dDM = M.degToDM(ctx.dClearedDeg, 1);
    $('out-D-d').textContent = dDM.deg;
    $('out-D-m').textContent = M.fmtMin(dDM.min, 1);
    const errMin = (ctx.dClearedDeg - ctx.exactClear.dTrueDeg) * 60;
    const pill = $('out-D-vs-exact');
    pill.textContent = `vs exact: ${M.fmtSignedMin(errMin, 2)}`;
    pill.className = `b5-err-pill ${Math.abs(errMin) > 0.15 ? 'notable' : ''}`;
  }

  /** Populate any of the three Stark Gaussian dual-column boxes ('s2', 'h1', 'h2'). */
  function renderGaussianBox(prefix, g) {
    const isRightLess = g.branch === 'right-lesser';
    const lSub = $(`${prefix}-g-left-sub`);
    const lRes = $(`${prefix}-g-left-res`);
    const rSub = $(`${prefix}-g-right-sub`);
    const rRes = $(`${prefix}-g-right-res`);
    const note = $(`${prefix}-g-branch`);

    lRes.classList.remove('is-crossed', 'is-final-k');
    rRes.classList.remove('is-crossed', 'is-final-k');

    if (isRightLess) {
      // Possibility 1: right <= left -> copy right under left, diff on left (crossed!), G under right, final K on right!
      lSub.innerHTML = `<span class="g-tag">↳ copy R</span> ${LE.fmtK(g.kMin, true)}`;
      lRes.innerHTML = `<span class="g-tag">ΔK → G</span> <s>${LE.fmtK(g.dK, true)}</s>`;
      lRes.classList.add('is-crossed');
      rSub.innerHTML = `<span class="g-tag">− G(ΔK)</span> ${LE.fmtK(g.gVal, true)}`;
      rRes.innerHTML = `<span class="g-tag">K(D) →</span> <strong>${LE.fmtK(g.kFinal, true)}</strong>`;
      rRes.classList.add('is-final-k');
      if (note) note.textContent = 'Possibility 1: Right K ≤ Left K (subtract on left → G on right)';
    } else {
      // Possibility 2: left < right -> copy left under right, diff on right (crossed!), G under left, final K on left!
      rSub.innerHTML = `<span class="g-tag">↳ copy L</span> ${LE.fmtK(g.kMin, true)}`;
      rRes.innerHTML = `<span class="g-tag">ΔK → G</span> <s>${LE.fmtK(g.dK, true)}</s>`;
      rRes.classList.add('is-crossed');
      lSub.innerHTML = `<span class="g-tag">− G(ΔK)</span> ${LE.fmtK(g.gVal, true)}`;
      lRes.innerHTML = `<span class="g-tag">K(D) →</span> <strong>${LE.fmtK(g.kFinal, true)}</strong>`;
      lRes.classList.add('is-final-k');
      if (note) note.textContent = 'Possibility 2: Left K < Right K (subtract on right → G on left)';
    }
  }

  function renderHourBlock(prefix, info, block, otherLabel) {
    $(`${prefix}-date`).textContent = info.readableDate;
    $(`${prefix}-hr`).textContent = `${M.pad2(info.h)}h 00m`;

    const starWrap = $(`${prefix}-star-block`);
    starWrap.classList.toggle('is-muted-block', !block.isStar);
    if (block.isStar) {
      const sha = M.degToDM360(block.sha, 1);
      const ari = M.degToDM360(block.ghaAries, 1);
      const raw = M.degToDM(block.starSumRaw, 1);
      const fin = M.degToDM360(block.otherGha, 1);
      $(`${prefix}-sha-d`).textContent = sha.deg; $(`${prefix}-sha-m`).textContent = M.fmtMin(sha.min, 1);
      $(`${prefix}-aries-d`).textContent = ari.deg; $(`${prefix}-aries-m`).textContent = M.fmtMin(ari.min, 1);
      $(`${prefix}-starsum-d`).textContent = raw.deg; $(`${prefix}-starsum-m`).textContent = M.fmtMin(raw.min, 1);
      $(`${prefix}-star360-row`).classList.toggle('is-active-360', block.starWrapped);
      $(`${prefix}-starg-d`).textContent = fin.deg; $(`${prefix}-starg-m`).textContent = M.fmtMin(fin.min, 1);
    } else {
      for (const sfx of ['sha-d', 'sha-m', 'aries-d', 'aries-m', 'starsum-d', 'starsum-m', 'starg-d', 'starg-m']) {
        $(`${prefix}-${sfx}`).textContent = '—';
      }
      $(`${prefix}-star360-row`).classList.remove('is-active-360');
    }

    const mGha = M.degToDM360(block.moonGha, 1);
    const oGha = M.degToDM360(block.otherGha, 1);
    const dGha = M.degToDM(block.ghaDiff, 1);
    $(`${prefix}-ogha-lbl`).textContent = otherLabel;
    $(`${prefix}-mgha-d`).textContent = mGha.deg; $(`${prefix}-mgha-m`).textContent = M.fmtMin(mGha.min, 1);
    $(`${prefix}-ogha-d`).textContent = oGha.deg; $(`${prefix}-ogha-m`).textContent = M.fmtMin(oGha.min, 1);
    $(`${prefix}-dgha-d`).textContent = dGha.deg; $(`${prefix}-dgha-m`).textContent = M.fmtMin(dGha.min, 1);

    const mDec = M.degToDM(block.moonDec, 1);
    const oDec = M.degToDM(block.otherDec, 1);
    const dDec = M.degToDM(block.decDiff, 1);
    $(`${prefix}-odec-lbl`).textContent = otherLabel;
    $(`${prefix}-mdec-d`).textContent = mDec.deg; $(`${prefix}-mdec-m`).textContent = M.fmtMin(mDec.min, 1);
    $(`${prefix}-mdec-h`).textContent = mDec.sign < 0 ? 'S' : 'N';
    $(`${prefix}-odec-d`).textContent = oDec.deg; $(`${prefix}-odec-m`).textContent = M.fmtMin(oDec.min, 1);
    $(`${prefix}-odec-h`).textContent = oDec.sign < 0 ? 'S' : 'N';
    $(`${prefix}-ddec-d`).textContent = dDec.deg; $(`${prefix}-ddec-m`).textContent = M.fmtMin(dDec.min, 1);
    $(`${prefix}-dec-rule`).textContent = block.sameName ? 'Same → sub' : 'Contrary → add';

    $(`${prefix}-kgha`).innerHTML = LE.fmtK(block.kGha, true);
    $(`${prefix}-ldec1`).innerHTML = LE.fmtK(block.logDec1, true);
    $(`${prefix}-ldec2`).innerHTML = LE.fmtK(block.logDec2, true);
    $(`${prefix}-krsum`).innerHTML = LE.fmtK(block.kRightSum, true);
    $(`${prefix}-kdec`).innerHTML = LE.fmtK(block.kLeft, true);

    renderGaussianBox(prefix, block.gauss);

    const dFin = M.degToDM(block.distDeg, 1);
    $(`${prefix}-D-d`).textContent = dFin.deg;
    $(`${prefix}-D-m`).textContent = M.fmtMin(dFin.min, 1);
  }

  function renderSection3(ctx) {
    const shortLbl = ctx.otherWatch.label.split(' ')[0];
    renderHourBlock('h1', ctx.hr1Info, ctx.hr1Block, shortLbl);
    renderHourBlock('h2', ctx.hr2Info, ctx.hr2Block, shortLbl);
  }

  function renderSection4(ctx) {
    $('out-dd1').textContent = `${ctx.d1ToDMin.toFixed(1)}′`;
    $('out-d2d1').textContent = `${ctx.d1ToD2Min.toFixed(1)}′`;
    $('out-t7-num').textContent = ctx.t7NumUsed.toFixed(4);
    $('out-t7-den').textContent = ctx.t7DenUsed.toFixed(4);
    $('out-t8').textContent = ctx.t8Val.toFixed(4);

    setCheckDelta('chk-t7-num', state.manual.t7Num, ctx.t7NumFormula, 4, '');
    setCheckDelta('chk-t7-den', state.manual.t7Den, ctx.t7DenFormula, 4, '');

    $('out-el-min').textContent = M.pad2(ctx.minPastHr1);
    $('out-el-sec').textContent = M.pad2(ctx.secPastHr1);

    const cg = ctx.computedGmtStark;
    $('out-watch-gmt').textContent = `${M.pad2(state.watchGmtH)}h ${M.pad2(state.watchGmtM)}m ${M.pad2(Math.round(state.watchGmtS))}s`;
    $('out-comp-gmt-h').textContent = M.pad2(cg.h);
    $('out-comp-gmt-m').textContent = M.pad2(cg.m);
    $('out-comp-gmt-s').textContent = M.pad2(cg.s);

    const errSec = Math.round(ctx.watchErrorSecStark);
    const absSec = Math.abs(errSec);
    const em = Math.floor(absSec / 60);
    const es = absSec % 60;
    const signStr = errSec >= 0 ? '+S ' : '−F ';
    $('out-err-ms').textContent = `${signStr}${em}m ${M.pad2(es)}s`;
    $('out-err-sec').textContent = `${errSec >= 0 ? '+' : '−'}${absSec} s`;
    $('out-lon-err').textContent = `${Math.abs(ctx.lonErrArcminWest).toFixed(1)}′ ${ctx.lonErrArcminWest >= 0 ? 'W' : 'E'}`;
    const adjAbs = Math.abs(ctx.adjustedLonEastDeg);
    $('out-adj-lon').textContent = `${M.fmtDM(adjAbs, 1)} ${ctx.adjustedLonEastDeg < 0 ? 'W' : 'E'}`;

    const warn = $('lunar-warning');
    if (ctx.warnings.length > 0) {
      warn.style.display = 'block';
      warn.innerHTML = ctx.warnings.map((w) => `<div>⚠ ${w}</div>`).join('');
    } else {
      warn.style.display = 'none';
    }
  }

  function renderSection5() {
    const p3 = state.p3;
    const t1Sec = p3.t1H * 3600 + p3.t1M * 60 + p3.t1S;
    const tObsSec = p3.tObsH * 3600 + p3.tObsM * 60 + p3.tObsS;
    const t2Sec = p3.t2H * 3600 + p3.t2M * 60 + p3.t2S;
    const h1Deg = M.dmToDeg(p3.h1D, p3.h1M, 1);
    const h2Deg = M.dmToDeg(p3.h2D, p3.h2M, 1);

    const adj = LE.computeAltitudeAdjustment({ t1Sec, tObsSec, t2Sec, h1Deg, h2Deg });
    lastAdjCtx = adj;

    const fmtMS = (sec) => `${Math.floor(sec / 60)}m ${M.pad2(Math.round(sec % 60))}s`;
    $('out-p3-dtobs').textContent = fmtMS(adj.dtObsSec);
    $('out-p3-b1').textContent = adj.box1.toFixed(4);
    $('out-p3-dtspan').textContent = fmtMS(adj.dtSpanSec);
    $('out-p3-b2').textContent = adj.box2.toFixed(4);
    $('out-p3-b3').textContent = adj.box3.toFixed(4);
    $('out-p3-dh').textContent = `${adj.dhMin.toFixed(1)}′`;
    $('out-p3-b4').textContent = adj.box4.toFixed(4);
    $('out-p3-b5').textContent = adj.box5.toFixed(4);
    $('out-p3-h1-copy').textContent = M.fmtDM(h1Deg, 1);
    $('out-p3-inc').textContent = M.fmtSignedMin(adj.incStarkMin, 1);
    $('out-p3-hadj').textContent = M.fmtDM(adj.hAdjStarkDeg, 1);
  }

  function renderCompareStrip(ctx) {
    const cgS = ctx.computedGmtStark;
    const cgE = ctx.computedGmtExact;
    const diffDMin = (ctx.dClearedDeg - ctx.exactClear.dTrueDeg) * 60;
    const diffGmtSec = (ctx.computedJdStark - ctx.computedJdExact) * 86400;
    const preset = allPresets.find((p) => p.id === state.presetId);

    $('cmp-grid').innerHTML = `
      <div class="cmp-card cmp-active">
        <div class="cmp-lbl">Stark Paper Tables (5-place K, 0.1′ D)</div>
        <div class="cmp-val">D = ${M.fmtDM(ctx.dClearedDeg, 1)} · GMT ${M.pad2(cgS.h)}:${M.pad2(cgS.m)}:${M.pad2(cgS.s)}</div>
        <div class="cmp-sub">D#1 ${M.fmtDM(ctx.d1Deg, 1)} → D#2 ${M.fmtDM(ctx.d2Deg, 1)} (${ctx.rateMinPerHr.toFixed(1)}′/hr)</div>
      </div>
      <div class="cmp-card">
        <div class="cmp-lbl">Exact Spherical Clearing (Double Precision)</div>
        <div class="cmp-val">D = ${M.fmtDM(ctx.exactClear.dTrueDeg, 2)} (Δ = ${M.fmtSignedMin(diffDMin, 2)})</div>
        <div class="cmp-sub">Zenith ΔZ = ${ctx.exactClear.deltaZDeg.toFixed(3)}° · Table 6 = −${ctx.t6TotalFormula.toFixed(2)}′</div>
      </div>
      <div class="cmp-card">
        <div class="cmp-lbl">Continuous Ephemeris Root-Finder (Exact GMT)</div>
        <div class="cmp-val">GMT ${M.pad2(cgE.h)}:${M.pad2(cgE.m)}:${M.pad2(cgE.s)} (Δ = ${diffGmtSec >= 0 ? '+' : '−'}${Math.abs(diffGmtSec).toFixed(1)}s)</div>
        <div class="cmp-sub">2nd-diff curvature: ${ctx.exactGmtSolve.secondDiffSec >= 0 ? '+' : '−'}${Math.abs(ctx.exactGmtSolve.secondDiffSec).toFixed(1)}s${preset ? ` · True preset GMT: ${preset.trueGmtStr}` : ''}</div>
      </div>`;
  }

  function renderVisualLab(ctx) {
    $('clock-svg-host').innerHTML = LDiag.renderLunarClockAndLimb(ctx);
    renderSphereLab(ctx);
  }

  function renderSphereLab(ctx) {
    $('sphere-svg-host').innerHTML = LDiag.renderLunarSphere(ctx, state.sphereAz, state.sphereEl, state.exaggerateShift);
    $('sphere-readout').innerHTML = `
      <div class="kv-grid">
        <div><span>Moon Shift (Ma → M)</span><strong>${M.fmtDM(ctx.maDeg, 1)} → ${M.fmtDM(ctx.t2.mTrueDeg, 1)} (+${ctx.t2.totalCorrMin.toFixed(1)}′ ↑)</strong></div>
        <div><span>${ctx.otherWatch.label} Shift (Sa → S)</span><strong>${M.fmtDM(ctx.saDeg, 1)} → ${M.fmtDM(ctx.t3.sTrueDeg, 1)} (−${ctx.t3.corrMin.toFixed(1)}′ ↓)</strong></div>
        <div><span>Apparent Da → Cleared D</span><strong>${M.fmtDM(ctx.daDeg, 1)} → ${M.fmtDM(ctx.dClearedDeg, 1)} (${M.fmtSignedMin((ctx.dClearedDeg - ctx.daDeg) * 60, 1)})</strong></div>
        <div><span>Lunar Timing Sensitivity</span><strong>${ctx.rateMinPerHr.toFixed(1)}′/hr (${ctx.secPerTenthArcmin.toFixed(1)}s per 0.1′)</strong></div>
      </div>`;
  }

  // ── Dynamic SVG Flow Arrows (In-band always; Cross-band in Compact mode) ──
  function drawFlowArrows(ctx) {
    const svg = $('lunar-arrows');
    const sheet = $('lunar-sheet');
    if (!svg || !sheet) return;
    const sr = sheet.getBoundingClientRect();
    if (sr.width < 10) return;

    const rel = (id) => {
      const el = $(id);
      if (!el || el.offsetParent === null) return null;
      const r = el.getBoundingClientRect();
      return {
        l: r.left - sr.left, r: r.right - sr.left,
        t: r.top - sr.top, b: r.bottom - sr.top,
        cx: (r.left + r.right) / 2 - sr.left,
        cy: (r.top + r.bottom) / 2 - sr.top
      };
    };

    const paths = [];
    // In-band arrow 1: Ma -> Table 2 (clean short bridge across column seam)
    const maBox = rel('anchor-ma');
    const t2Box = rel('anchor-t2');
    if (maBox && t2Box) {
      const y = (maBox.cy + t2Box.cy) / 2;
      paths.push(`<path d="M ${(maBox.r - 3).toFixed(1)} ${y.toFixed(1)} L ${(t2Box.l + 4).toFixed(1)} ${y.toFixed(1)}" class="fa-line" marker-end="url(#fa-head)" />`);
    }
    // In-band arrow 2: Table 2+3 sum row -> active H~H column (only when Ma > Sa right column is adjacent, never crossing text!)
    const sumRow = rel('anchor-t23-sumrow');
    const cDstR = rel('anchor-c-r');
    if (sumRow && cDstR && ctx && ctx.altCol === 'ma-greater') {
      const y = cDstR.cy;
      paths.push(`<path d="M ${(sumRow.l + 3).toFixed(1)} ${y.toFixed(1)} L ${(cDstR.r - 4).toFixed(1)} ${y.toFixed(1)}" class="fa-line fa-hot" marker-end="url(#fa-head-hot)" />`);
    }
    // In-band arrow 3: Tables 4-6 Net (round) -> Moon's Limb row routed cleanly UP the center gutter (never crosses Ds!)
    const t456 = rel('anchor-t456');
    const limbRow = rel('anchor-limb-row');
    if (t456 && limbRow && t456.l > limbRow.r + 4) {
      const xGutter = (limbRow.r + t456.l) / 2;
      paths.push(`<path d="M ${(t456.l - 1).toFixed(1)} ${t456.cy.toFixed(1)} L ${xGutter.toFixed(1)} ${t456.cy.toFixed(1)} L ${xGutter.toFixed(1)} ${limbRow.cy.toFixed(1)} L ${(limbRow.r + 2).toFixed(1)} ${limbRow.cy.toFixed(1)}" class="fa-line fa-hot" marker-end="url(#fa-head-hot)" />`);
    }

    // Cross-band arrows ONLY in Compact mode (so arrows never slice over inline formula cards!)
    if (state.compactMode) {
      const qSrc = rel('anchor-q-src');
      const qDst = rel('anchor-q-dst');
      if (qSrc && qDst) {
        const xTurn = Math.max(qSrc.r, qDst.r) + 12;
        paths.push(`<path d="M ${qSrc.r.toFixed(1)} ${qSrc.cy.toFixed(1)} L ${xTurn.toFixed(1)} ${qSrc.cy.toFixed(1)} L ${xTurn.toFixed(1)} ${qDst.cy.toFixed(1)} L ${(qDst.r + 3).toFixed(1)} ${qDst.cy.toFixed(1)}" class="fa-line fa-soft" marker-end="url(#fa-head-soft)" />`);
      }
    }

    svg.setAttribute('viewBox', `0 0 ${sr.width.toFixed(0)} ${sr.height.toFixed(0)}`);
    svg.innerHTML = `
      <defs>
        <marker id="fa-head" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0,1 L8,4 L0,7 z" fill="#1a2229" /></marker>
        <marker id="fa-head-soft" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,1 L8,4 L0,7 z" fill="#7c8791" /></marker>
        <marker id="fa-head-hot" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0,1 L8,4 L0,7 z" fill="#b27b14" /></marker>
      </defs>
      <style>
        .fa-line { fill: none; stroke: #1a2229; stroke-width: 1.5; }
        .fa-soft { stroke: #7c8791; stroke-width: 1.25; stroke-dasharray: 4,3; }
        .fa-hot  { stroke: #b27b14; stroke-width: 1.9; }
      </style>
      ${paths.join('')}`;
  }

  // ── Synchronized Highlighting & Color Key Spotlighting ─────────────────────
  function applyLinkHighlight(linkId) {
    document.querySelectorAll('.hl-link').forEach((el) => el.classList.remove('hl-link'));
    if (!linkId) return;
    document.querySelectorAll(`[data-flink="${linkId}"]`).forEach((el) => el.classList.add('hl-link'));
  }

  function bindFormulaCardHover() {
    document.querySelectorAll('.fcard[data-flink]').forEach((cardEl) => {
      const id = cardEl.dataset.flink;
      cardEl.addEventListener('mouseenter', () => applyLinkHighlight(id));
      cardEl.addEventListener('mouseleave', () => applyLinkHighlight(state.activeLinkId));
      cardEl.addEventListener('click', (e) => {
        if (['SUMMARY', 'INPUT', 'BUTTON', 'A'].includes(e.target.tagName)) return;
        state.activeLinkId = state.activeLinkId === id ? null : id;
        applyLinkHighlight(state.activeLinkId);
      });
    });
    document.querySelectorAll('.tbl-fold').forEach((det) => {
      det.addEventListener('toggle', () => requestAnimationFrame(() => drawFlowArrows(lastCtx)));
    });
  }

  function applySourceFilter(src) {
    const sheet = $('lunar-sheet');
    sheet.classList.remove('filter-active', 'filter-ext', 'filter-tbl', 'filter-calc', 'filter-copy');
    if (src) sheet.classList.add('filter-active', `filter-${src}`);
    document.querySelectorAll('.leg-chip').forEach((c) => {
      c.classList.toggle('is-locked', state.lockedSrcFilter === c.dataset.filterSrc);
    });
  }

  // ── Event Binding ──────────────────────────────────────────────────────────
  function bindEvents() {
    const inputIds = [
      'in-date', 'in-wgmt-h', 'in-wgmt-m', 'in-wgmt-s', 'in-other-body',
      'in-drlat-d', 'in-drlat-m', 'in-drlat-h', 'in-drlon-d', 'in-drlon-m', 'in-drlon-h',
      'in-he', 'in-he-unit', 'in-ic-sign', 'in-ic-m', 'in-inst-sign', 'in-inst-m',
      'in-moon-alt-limb', 'in-other-alt-limb', 'in-moon-dist-limb',
      'in-hsm-d', 'in-hsm-m', 'in-hso-d', 'in-hso-m', 'in-ds-d', 'in-ds-m',
      'in-temp', 'in-press',
      'in-p3-body', 'in-p3-t1-h', 'in-p3-t1-m', 'in-p3-t1-s',
      'in-p3-tobs-h', 'in-p3-tobs-m', 'in-p3-tobs-s',
      'in-p3-t2-h', 'in-p3-t2-m', 'in-p3-t2-s',
      'in-p3-h1-d', 'in-p3-h1-m', 'in-p3-h2-d', 'in-p3-h2-m'
    ];
    for (const id of inputIds) {
      const el = $(id);
      if (!el) continue;
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
        readStateFromInputs();
        updateAll();
      });
    }

    document.querySelectorAll('[data-mkey]').forEach((el) => {
      el.addEventListener('input', (e) => {
        e.stopPropagation();
        state.manual[el.dataset.mkey] = M.num(el.value, 0);
        updateAll();
      });
      el.addEventListener('click', (e) => e.stopPropagation());
    });

    document.querySelectorAll('.linkable[data-flink]').forEach((boxEl) => {
      const id = boxEl.dataset.flink;
      boxEl.addEventListener('mouseenter', () => applyLinkHighlight(id));
      boxEl.addEventListener('mouseleave', () => applyLinkHighlight(state.activeLinkId));
      boxEl.addEventListener('click', (e) => {
        if (['INPUT', 'SELECT', 'OPTION', 'BUTTON'].includes(e.target.tagName)) return;
        state.activeLinkId = state.activeLinkId === id ? null : id;
        applyLinkHighlight(state.activeLinkId);
      });
    });

    document.querySelectorAll('.leg-chip').forEach((chip) => {
      const src = chip.dataset.filterSrc;
      chip.addEventListener('mouseenter', () => applySourceFilter(src));
      chip.addEventListener('mouseleave', () => applySourceFilter(state.lockedSrcFilter));
      chip.addEventListener('click', () => {
        state.lockedSrcFilter = state.lockedSrcFilter === src ? null : src;
        applySourceFilter(state.lockedSrcFilter);
      });
    });

    // Modes & toggles
    $('mode-formula').addEventListener('click', () => {
      for (const k of Object.keys(state.sections)) state.sections[k] = 'formula';
      updateAll();
    });
    $('mode-manual').addEventListener('click', () => {
      if (lastCtx) seedManualFromCtx(lastCtx);
      for (const k of Object.keys(state.sections)) state.sections[k] = 'manual';
      updateAll();
    });
    $('view-guided').addEventListener('click', () => { state.compactMode = false; updateAll(); });
    $('view-compact').addEventListener('click', () => { state.compactMode = true; updateAll(); });
    $('opt-alt-measured').addEventListener('click', () => { state.altSource = 'measured'; updateAll(); });
    $('opt-alt-computed').addEventListener('click', () => { state.altSource = 'computed'; updateAll(); });

    document.querySelectorAll('.src-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sec = btn.dataset.sec;
        const next = state.sections[sec] === 'formula' ? 'manual' : 'formula';
        if (next === 'manual' && lastCtx) seedManualFromCtx(lastCtx);
        state.sections[sec] = next;
        updateAll();
      });
    });
    $('btn-copy-to-manual').addEventListener('click', () => {
      if (lastCtx) { seedManualFromCtx(lastCtx); updateAll(); }
    });

    $('opt-round-stark').addEventListener('change', (e) => { state.roundStark = e.target.checked; updateAll(); });
    $('opt-check-manual').addEventListener('change', (e) => { state.showManualChecks = e.target.checked; updateAll(); });
    $('opt-exag-shift').addEventListener('change', (e) => { state.exaggerateShift = e.target.checked; if (lastCtx) renderSphereLab(lastCtx); });

    // Apply Page 3 Adjusted Altitude directly into Section 1 Hs!
    $('btn-apply-p3').addEventListener('click', () => {
      if (!lastAdjCtx) return;
      const dm = M.degToDM(lastAdjCtx.hAdjStarkDeg, 1);
      state.altSource = 'measured';
      if (state.p3.bodyTarget === 'moon') {
        state.hsMoonDeg = dm.deg; state.hsMoonMin = dm.min;
      } else {
        state.hsOtherDeg = dm.deg; state.hsOtherMin = dm.min;
      }
      syncInputsFromState();
      updateAll();
      $('sec-1').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    $('btn-print').addEventListener('click', () => window.print());

    // Font scaling (shared key 'celnav_font_scale' with Form 104!)
    let fontScale = 100;
    try {
      const saved = parseInt(localStorage.getItem('celnav_font_scale') || '100', 10);
      if (Number.isFinite(saved) && saved >= 75 && saved <= 160) fontScale = saved;
    } catch (_) {}

    const applyFontScale = (pct, persist = true) => {
      fontScale = Math.max(75, Math.min(160, pct));
      const autoBase = Math.max(17, Math.min(22, window.innerWidth * 0.0108));
      const effPx = (autoBase * fontScale) / 100;
      document.documentElement.style.setProperty('--base-px', `${effPx.toFixed(2)}px`);
      $('btn-font-reset').textContent = `${fontScale}%`;
      if (persist) {
        try { localStorage.setItem('celnav_font_scale', String(fontScale)); } catch (_) {}
      }
      requestAnimationFrame(() => drawFlowArrows(lastCtx));
    };
    applyFontScale(fontScale, false);
    window.addEventListener('resize', () => applyFontScale(fontScale, false));
    $('btn-font-dec').addEventListener('click', () => applyFontScale(fontScale - 10));
    $('btn-font-reset').addEventListener('click', () => applyFontScale(100));
    $('btn-font-inc').addEventListener('click', () => applyFontScale(fontScale + 10));

    // Draggable 3D Sphere
    const sphHost = $('sphere-svg-host');
    let dragging = false, lastX = 0, lastY = 0;
    sphHost.addEventListener('pointerdown', (e) => {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      sphHost.setPointerCapture(e.pointerId);
    });
    sphHost.addEventListener('pointermove', (e) => {
      if (!dragging || !lastCtx) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      state.sphereAz = M.wrap360(state.sphereAz - dx * 0.65);
      state.sphereEl = Math.max(-75, Math.min(82, state.sphereEl + dy * 0.55));
      renderSphereLab(lastCtx);
    });
    const endDrag = () => { dragging = false; };
    sphHost.addEventListener('pointerup', endDrag);
    sphHost.addEventListener('pointercancel', endDrag);

    $('btn-sph-auto').addEventListener('click', () => { if (lastCtx) { autoFrameSphere(lastCtx); renderSphereLab(lastCtx); } });
    $('btn-sph-reset').addEventListener('click', () => { state.sphereAz = 40; state.sphereEl = 24; if (lastCtx) renderSphereLab(lastCtx); });
  }

  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function tryLoadLunarFromUrl() {
    let q;
    try {
      q = new URLSearchParams(window.location.search);
    } catch (_) {
      return false;
    }
    if (q.get('source') !== 'starchart') return false;

    const num = (k, def) => {
      const v = parseFloat(q.get(k));
      return Number.isFinite(v) ? v : def;
    };
    const latSigned = num('lat', 18.3);
    const lonSigned = num('lon', -64.9);
    const icSigned = num('ic', 0);
    const ieSigned = num('ie', 0);
    const hsMVal = Math.max(0, Math.min(89.9, num('hsM', 30)));
    const hsOVal = Math.max(0, Math.min(89.9, num('hsO', 30)));
    const dsVal = Math.max(0, Math.min(179.9, num('ds', 60)));
    const h1Val = Math.max(0, Math.min(89.9, num('h1', hsMVal)));
    const h2Val = Math.max(0, Math.min(89.9, num('h2', hsMVal)));

    const latDM = M.degToDM(Math.abs(latSigned), 1);
    const lonDM = M.degToDM(Math.abs(lonSigned), 1);
    const hsMDM = M.degToDM(hsMVal, 1);
    const hsODM = M.degToDM(hsOVal, 1);
    const dsDM = M.degToDM(dsVal, 1);
    const h1DM = M.degToDM(h1Val, 1);
    const h2DM = M.degToDM(h2Val, 1);

    const wH = Math.max(0, Math.min(23, Math.floor(num('wH', 12))));
    const wM = Math.max(0, Math.min(59, Math.floor(num('wM', 0))));
    const wS = Math.max(0, Math.min(59.9, num('wS', 0)));
    const otherBodyId = q.get('other') || 'sun';
    const altSource = q.get('altSrc') === 'computed' ? 'computed' : 'measured';
    const heVal = Math.max(0, num('he', 10));
    const heUnit = q.get('heU') === 'm' ? 'm' : 'ft';
    const tempC = num('t', 10);
    const pressureMb = num('p', 1010);
    const weSec = Math.round(num('weSec', 0));
    const locLabel = (q.get('loc') || '').trim();

    state.presetId = null;
    state.date = q.get('date') || state.date;
    state.watchGmtH = wH;
    state.watchGmtM = wM;
    state.watchGmtS = wS;
    state.otherBodyId = otherBodyId;
    state.altSource = altSource;
    state.drLatDeg = latDM.deg;
    state.drLatMin = latDM.min;
    state.drLatHemi = latSigned < 0 ? 'S' : 'N';
    state.drLonDeg = lonDM.deg;
    state.drLonMin = lonDM.min;
    state.drLonHemi = lonSigned < 0 ? 'W' : 'E';
    state.heVal = heVal;
    state.heUnit = heUnit;
    state.icSign = icSigned < 0 ? -1 : 1;
    state.icMin = Math.abs(icSigned);
    state.instSign = ieSigned < 0 ? -1 : 1;
    state.instErrMin = Math.abs(ieSigned);
    state.moonAltLimb = q.get('mLimb') === 'UL' ? 'UL' : 'LL';
    state.otherAltLimb = q.get('oLimb') === 'UL' ? 'UL' : (q.get('oLimb') === 'center' ? 'center' : 'LL');
    state.moonDistLimb = q.get('dLimb') === 'far' ? 'far' : 'near';
    state.hsMoonDeg = hsMDM.deg;
    state.hsMoonMin = hsMDM.min;
    state.hsOtherDeg = hsODM.deg;
    state.hsOtherMin = hsODM.min;
    state.dsDeg = dsDM.deg;
    state.dsMin = dsDM.min;
    state.tempC = tempC;
    state.pressureMb = pressureMb;
    state.p3 = {
      bodyTarget: 'moon',
      t1H: Math.max(0, Math.min(23, Math.floor(num('t1H', wH)))),
      t1M: Math.max(0, Math.min(59, Math.floor(num('t1M', wM)))),
      t1S: Math.max(0, Math.min(59, Math.round(num('t1S', wS)))),
      tObsH: wH,
      tObsM: wM,
      tObsS: Math.round(wS),
      t2H: Math.max(0, Math.min(23, Math.floor(num('t2H', wH)))),
      t2M: Math.max(0, Math.min(59, Math.floor(num('t2M', wM)))),
      t2S: Math.max(0, Math.min(59, Math.round(num('t2S', wS)))),
      h1D: h1DM.deg,
      h1M: h1DM.min,
      h2D: h2DM.deg,
      h2M: h2DM.min
    };

    syncInputsFromState();
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));

    const otherName = otherBodyId === 'sun' ? 'Sun' : otherBodyId.replace(/^star:/, '');
    const limbStr = state.moonDistLimb === 'far' ? 'Far Limb' : 'Near Limb';
    const weSign = weSec < 0 ? '−' : '+';
    const weAbs = Math.abs(weSec);
    const weStr = `${weSign}${Math.floor(weAbs / 60)}m ${M.pad2(weAbs % 60)}s`;
    const locTag = locLabel ? ` (${escHtml(locLabel)})` : '';
    $('story-text').innerHTML =
      `<strong>Pretend Lunar Sight from Star Chart${locTag}:</strong> Pre-filled with inverted Moon ↔ ${escHtml(otherName)} (${limbStr}) sextant reading `
      + `<strong>Ds = ${dsDM.deg}° ${dsDM.min.toFixed(1)}′</strong> (HE ${heVal} ${heUnit}, IC ${icSigned < 0 ? '−' : '+'}${Math.abs(icSigned).toFixed(1)}′, Watch Err ${weStr}). `
      + `Watch Stark’s Tables 1–8 clear the lunar distance and recover your exact GMT &amp; Watch Error!`;

    const ctx = computeCurrentSight();
    seedManualFromCtx(ctx);
    autoFrameSphere(ctx);
    updateAll();
    return true;
  }

  function init() {
    populateBodySelect();
    allPresets = LunarPresets.getPresets();
    renderPresetButtons();
    bindEvents();
    if (!tryLoadLunarFromUrl()) {
      loadPreset(allPresets[0], false);
    }
    window.addEventListener('resize', () => drawFlowArrows(lastCtx));
  }

  document.addEventListener('DOMContentLoaded', init);
})();
