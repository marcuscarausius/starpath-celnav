/**
 * app.js — Interactive controller for the Guided Starpath Form 104 Lab (Pub. 229).
 * Renders authentic Form 104 boxes with 4-category source color coding, acronym headers above,
 * live visually linked formula cards & mini-tables directly beneath each section,
 * interactive legend spotlighting, and side-by-side Mercator Plotting Sheet + 3D PZX Sphere.
 */
(function () {
  'use strict';

  const {
    MathUtil: M,
    Ephemeris: Eph,
    Corrections: Cor,
    SightReduction: SR,
    Diagrams: Diag,
    FormulaDocs: Docs,
    Presets,
    STARS
  } = window.CelNav;

  const $ = (id) => document.getElementById(id);

  // ── Application State ──────────────────────────────────────────────────────
  const state = {
    presetId: 'sun-morning',
    compactMode: false,
    useMidpoint: true,
    useSeasonalSunSD: false,
    showManualChecks: true,
    showDRDirect: true,
    showCircleArc: false,
    lockedSrcFilter: null, // 'ext' | 'tbl' | 'calc' | 'copy' | null
    activeLinkId: null,    // '1a' | '1b' | ... | '6a'
    sphereAz: 42,
    sphereEl: 24,
    sections: {
      dip: 'formula',
      almanac: 'formula',
      increments: 'formula',
      altcorr: 'formula',
      sr: 'formula'
    },
    // Raw Box 1 inputs
    date: '2026-06-21',
    wtH: 7, wtM: 42, wtS: 6,
    weSign: 1, weM: 0, weS: 12,
    zdHours: 9,
    lopLabel: '0742 Sun LL',
    bodyId: 'sun-ll',
    log: '1428.4',
    drLatDeg: 34, drLatMin: 12.0, drLatHemi: 'N',
    drLonDeg: 128, drLonMin: 50.0, drLonHemi: 'W',
    heVal: 11.0, heUnit: 'ft',
    hsDeg: 38, hsMin: 2.2,
    icSign: 1, icMin: 1.5,
    tempC: 16, pressureMb: 1018,
    manual: {},
    savedSights: []
  };

  let allPresets = [];
  let lastCtx = null;

  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function tryLoadSightFromUrl() {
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
    const hsDegVal = Math.max(0, Math.min(89.9, num('hs', 30)));
    const icSigned = num('ic', 0);
    const latDM = M.degToDM(Math.abs(latSigned), 1);
    const lonDM = M.degToDM(Math.abs(lonSigned), 1);
    const hsDM = M.degToDM(hsDegVal, 1);

    const bodyId = q.get('body') || 'sun-ll';
    const wtH = Math.max(0, Math.min(23, Math.floor(num('wtH', 12))));
    const wtM = Math.max(0, Math.min(59, Math.floor(num('wtM', 0))));
    const wtS = Math.max(0, Math.min(59.9, num('wtS', 0)));
    const weSign = num('weSign', 1) < 0 ? -1 : 1;
    const weM = Math.max(0, Math.min(59, Math.floor(num('weM', 0))));
    const weS = Math.max(0, Math.min(59.9, num('weS', 0)));
    const zdHours = Math.max(-12, Math.min(12, Math.round(num('zd', 0))));
    const heVal = Math.max(0, num('he', 10));
    const heUnit = q.get('heU') === 'm' ? 'm' : 'ft';
    const tempC = num('t', 10);
    const pressureMb = num('p', 1010);
    const locLabel = (q.get('loc') || '').trim();

    state.presetId = null;
    state.savedSights = [];
    state.date = q.get('date') || state.date;
    state.wtH = wtH;
    state.wtM = wtM;
    state.wtS = wtS;
    state.weSign = weSign;
    state.weM = weM;
    state.weS = weS;
    state.zdHours = zdHours;
    state.bodyId = bodyId;
    state.lopLabel = `${M.pad2(wtH)}${M.pad2(wtM)} ${bodyId.replace(/^star:/, '').toUpperCase()}`;
    state.log = '0.0';
    state.drLatDeg = latDM.deg;
    state.drLatMin = latDM.min;
    state.drLatHemi = latSigned < 0 ? 'S' : 'N';
    state.drLonDeg = lonDM.deg;
    state.drLonMin = lonDM.min;
    state.drLonHemi = lonSigned < 0 ? 'W' : 'E';
    state.heVal = heVal;
    state.heUnit = heUnit;
    state.hsDeg = hsDM.deg;
    state.hsMin = hsDM.min;
    state.icSign = icSigned < 0 ? -1 : 1;
    state.icMin = Math.abs(icSigned);
    state.tempC = tempC;
    state.pressureMb = pressureMb;

    syncInputsFromState();
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));

    const weTag = `${weSign < 0 ? '−' : '+'}${weM}m ${M.pad2(Math.round(weS))}s`;
    const icTag = `${icSigned < 0 ? '−' : '+'}${Math.abs(icSigned).toFixed(1)}′`;
    const locTag = locLabel ? ` (${escHtml(locLabel)})` : '';
    $('story-text').innerHTML =
      `<strong>Pretend Sextant Sight from Star Chart${locTag}:</strong> Pre-filled with exact inverted sextant altitude <strong>Hs = ${hsDM.deg}° ${hsDM.min.toFixed(1)}′</strong> `
      + `(HE ${heVal} ${heUnit}, IC ${icTag}, Watch Err ${weTag}, T ${tempC}°C / P ${pressureMb} hPa). `
      + `Because Hs was inverted from your true Star Chart position, Form 104 recovers <strong>a ≈ 0.0′</strong> — edit Hs to compare a real sextant sight!`;

    const ctx = computeSight(state);
    seedManualFromCtx(ctx);
    autoFrameSphere(ctx);
    updateAll();
    return true;
  }

  // ── Initialize DOM ─────────────────────────────────────────────────────────
  function init() {
    populateBodySelect();
    allPresets = Presets.getPresets();
    renderPresetButtons();
    bindEvents();
    if (!tryLoadSightFromUrl()) {
      loadPreset(allPresets[0], false);
    }
    window.addEventListener('resize', () => drawFlowArrows());
  }

  function populateBodySelect() {
    const sel = $('in-body');
    sel.innerHTML = '';

    const groups = [
      {
        label: 'Sun & Moon',
        items: [
          ['sun-ll', 'Sun — Lower Limb (LL)'],
          ['sun-ul', 'Sun — Upper Limb (UL)'],
          ['moon-ll', 'Moon — Lower Limb (LL)'],
          ['moon-ul', 'Moon — Upper Limb (UL)']
        ]
      },
      {
        label: 'Navigational Planets',
        items: [
          ['venus', 'Venus (♀)'],
          ['mars', 'Mars (♂)'],
          ['jupiter', 'Jupiter (♃)'],
          ['saturn', 'Saturn (♄)']
        ]
      },
      {
        label: 'Navigational Stars (Hipparcos J2000)',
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
    syncInputsFromState();

    $('story-text').innerHTML = `<strong>${preset.title}:</strong> ${preset.story}`;
    document.querySelectorAll('.preset-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.pid === preset.id);
    });

    if (preset.companionSights && preset.companionSights.length > 0) {
      state.savedSights = preset.companionSights.map((cs, i) => {
        const ctx = computeSight(
          Object.assign({}, state, cs.data, {
            sections: { dip: 'formula', almanac: 'formula', increments: 'formula', altcorr: 'formula', sr: 'formula' }
          })
        );
        return {
          id: `fix-${Date.now()}-${i}`,
          label: cs.label,
          color: cs.color,
          apLat: ctx.ap.aLatDeg,
          apLon: ctx.ap.aLonDeg,
          zn: ctx.usedVals.znDeg,
          signedInterceptNM: ctx.intercept.dir === 'T' ? ctx.intercept.aNM : -ctx.intercept.aNM,
          aNM: ctx.intercept.aNM,
          dir: ctx.intercept.dir
        };
      });
    } else if (userTriggered && preset.id === 'high-alt-dsd') {
      state.showCircleArc = true;
      $('opt-show-circle').checked = true;
    }

    const ctx = computeSight(state);
    seedManualFromCtx(ctx);
    autoFrameSphere(ctx);
    updateAll();

    if (userTriggered && preset.id === 'star-fix-pack') {
      $('sec-visuals').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function syncInputsFromState() {
    $('in-date').value = state.date;
    $('in-wt-h').value = state.wtH;
    $('in-wt-m').value = state.wtM;
    $('in-wt-s').value = state.wtS;
    $('in-we-sign').value = String(state.weSign);
    $('in-we-m').value = state.weM;
    $('in-we-s').value = state.weS;
    $('in-zd').value = state.zdHours;
    $('in-lop-label').value = state.lopLabel;
    $('in-body').value = state.bodyId;
    $('in-log').value = state.log;
    $('in-drlat-d').value = state.drLatDeg;
    $('in-drlat-m').value = state.drLatMin;
    $('in-drlat-h').value = state.drLatHemi;
    $('in-drlon-d').value = state.drLonDeg;
    $('in-drlon-m').value = state.drLonMin;
    $('in-drlon-h').value = state.drLonHemi;
    $('in-he').value = state.heVal;
    $('in-he-unit').value = state.heUnit;
    $('in-hs-d').value = state.hsDeg;
    $('in-hs-m').value = state.hsMin;
    $('in-ic-sign').value = String(state.icSign);
    $('in-ic-m').value = state.icMin;
    $('in-temp').value = state.tempC;
    $('in-press').value = state.pressureMb;
  }

  function readStateFromInputs() {
    state.date = $('in-date').value || '2026-06-21';
    state.wtH = Math.max(0, Math.min(23, Math.floor(M.num($('in-wt-h').value, 0))));
    state.wtM = Math.max(0, Math.min(59, Math.floor(M.num($('in-wt-m').value, 0))));
    state.wtS = Math.max(0, Math.min(59.9, M.num($('in-wt-s').value, 0)));
    state.weSign = M.num($('in-we-sign').value, 1) < 0 ? -1 : 1;
    state.weM = Math.max(0, Math.min(59, Math.floor(M.num($('in-we-m').value, 0))));
    state.weS = Math.max(0, Math.min(59.9, M.num($('in-we-s').value, 0)));
    state.zdHours = Math.max(-12, Math.min(12, Math.round(M.num($('in-zd').value, 0))));
    state.lopLabel = $('in-lop-label').value;
    state.bodyId = $('in-body').value;
    state.log = $('in-log').value;
    state.drLatDeg = Math.max(0, Math.min(89, Math.floor(M.num($('in-drlat-d').value, 0))));
    state.drLatMin = Math.max(0, Math.min(59.9, M.num($('in-drlat-m').value, 0)));
    state.drLatHemi = $('in-drlat-h').value;
    state.drLonDeg = Math.max(0, Math.min(179, Math.floor(M.num($('in-drlon-d').value, 0))));
    state.drLonMin = Math.max(0, Math.min(59.9, M.num($('in-drlon-m').value, 0)));
    state.drLonHemi = $('in-drlon-h').value;
    state.heVal = Math.max(0, M.num($('in-he').value, 0));
    state.heUnit = $('in-he-unit').value;
    state.hsDeg = Math.max(0, Math.min(89, Math.floor(M.num($('in-hs-d').value, 0))));
    state.hsMin = Math.max(0, Math.min(59.9, M.num($('in-hs-m').value, 0)));
    state.icSign = M.num($('in-ic-sign').value, 1) < 0 ? -1 : 1;
    state.icMin = Math.max(0, Math.min(59.9, M.num($('in-ic-m').value, 0)));
    state.tempC = M.num($('in-temp').value, 10);
    state.pressureMb = M.num($('in-press').value, 1010);
  }

  function seedManualFromCtx(ctx) {
    const { dip, alm, inc, altCorr, sr } = ctx;
    const ghaHrDM = M.degToDM360(alm.ghaHr, 1);
    const decHrDM = M.degToDM(alm.decHr, 1);
    const ghaMsDM = M.degToDM(inc.ghaIncDeg, 1);
    const shaDM = M.degToDM360(alm.shaDeg, 1);
    const tabHcDM = M.degToDM(sr.pub229.tabHcDeg, 1);

    state.manual = {
      dipMin: M.roundTo(dip.dipArcmin, 1),
      ghaHrD: ghaHrDM.deg,
      ghaHrM: ghaHrDM.min,
      vMin: M.roundTo(alm.vMin, 1),
      decHrD: decHrDM.deg,
      decHrM: decHrDM.min,
      decHrH: decHrDM.sign < 0 ? 'S' : 'N',
      dMin: M.roundTo(alm.dMin, 1),
      hpMin: M.roundTo(alm.hpMin, 1),
      ghaMsD: ghaMsDM.deg,
      ghaMsM: ghaMsDM.min,
      shaVD: alm.kind === 'star' ? shaDM.deg : 0,
      shaVM: alm.kind === 'star' ? shaDM.min : M.roundTo(inc.vCorrMin, 1),
      dCorrMin: M.roundTo(inc.dCorrMin, 1),
      addCorrMin: M.roundTo(altCorr.addCorrMin, 1),
      mainCorrMin: M.roundTo(altCorr.mainCorrMin, 1),
      tabHcD: tabHcDM.sign * tabHcDM.deg,
      tabHcM: tabHcDM.min,
      srD: sr.pub229.d,
      srZ: sr.pub229.zDeg,
      srDCorr: sr.pub229.dCorr
    };

    document.querySelectorAll('[data-mkey]').forEach((el) => {
      const k = el.dataset.mkey;
      if (state.manual[k] !== undefined) el.value = state.manual[k];
    });
  }

  // ── Core Sight Calculation Pipeline (Pub. 229, 0.1′ precision) ─────────────
  function computeSight(st) {
    const weSec = st.weSign * (st.weM * 60 + st.weS);
    const utc = M.computeUTC(st.date, st.wtH, st.wtM, st.wtS, weSec, st.zdHours);
    const drLatDeg = M.dmToDeg(st.drLatDeg, st.drLatMin, st.drLatHemi === 'S' ? -1 : 1);
    const drLonDeg = M.dmToDeg(st.drLonDeg, st.drLonMin, st.drLonHemi === 'W' ? -1 : 1);

    const hsDeg = st.hsDeg + st.hsMin / 60;
    const icMin = st.icSign * st.icMin;
    const dip = Cor.computeDip(st.heVal, st.heUnit);

    const dipMinUsed = st.sections.dip === 'manual' ? M.num(st.manual.dipMin, dip.dipRounded) : M.roundTo(dip.dipArcmin, 1);
    const haDeg = hsDeg + (icMin - dipMinUsed) / 60;

    const alm = Eph.getAlmanacData(st.bodyId, utc.utcYear, utc.utcMonth, utc.utcDay, utc.h, utc.m, utc.s);
    const ghaHrUsed = st.sections.almanac === 'manual'
      ? M.wrap360(M.num(st.manual.ghaHrD, 0) + M.num(st.manual.ghaHrM, 0) / 60)
      : M.roundTo(alm.ghaHr * 60, 1) / 60;
    const vMinUsed = st.sections.almanac === 'manual' ? M.num(st.manual.vMin, 0) : M.roundTo(alm.vMin, 1);
    const decHrUsed = st.sections.almanac === 'manual'
      ? M.dmToDeg(M.num(st.manual.decHrD, 0), M.num(st.manual.decHrM, 0), st.manual.decHrH === 'S' ? -1 : 1)
      : M.roundTo(alm.decHr * 60, 1) / 60;
    const dMinUsed = st.sections.almanac === 'manual' ? M.num(st.manual.dMin, 0) : M.roundTo(alm.dMin, 1);
    const hpMinUsed = st.sections.almanac === 'manual' ? M.num(st.manual.hpMin, 0) : M.roundTo(alm.hpMin, 1);

    const inc = Cor.computeIncrements(alm.kind, utc.m, utc.s, alm.vMin, alm.dMin, st.useMidpoint);
    const ghaMsUsed = st.sections.increments === 'manual'
      ? M.num(st.manual.ghaMsD, 0) + M.num(st.manual.ghaMsM, 0) / 60
      : M.roundTo(inc.ghaIncDeg * 60, 1) / 60;

    let shaOrVUsedDeg = 0;
    if (alm.kind === 'star') {
      shaOrVUsedDeg = st.sections.increments === 'manual'
        ? M.wrap360(M.num(st.manual.shaVD, 0) + M.num(st.manual.shaVM, 0) / 60)
        : M.roundTo(alm.shaDeg * 60, 1) / 60;
    } else if (alm.kind === 'moon' || alm.kind === 'planet') {
      const vCorrMin = st.sections.increments === 'manual' ? M.num(st.manual.shaVM, 0) : M.roundTo(inc.vCorrMin, 1);
      shaOrVUsedDeg = vCorrMin / 60;
    }

    const ghaRawSum = ghaHrUsed + ghaMsUsed + shaOrVUsedDeg;
    const ghaDegUsed = M.wrap360(ghaRawSum);

    const dCorrMinUsed = alm.kind === 'star'
      ? 0
      : (st.sections.increments === 'manual' ? M.num(st.manual.dCorrMin, 0) : M.roundTo(inc.dCorrMin, 1));
    const decHrSign = decHrUsed < 0 ? -1 : 1;
    const newDecMagMin = Math.abs(decHrUsed) * 60 + dCorrMinUsed;
    const decDegUsed = (newDecMagMin >= 0 ? decHrSign : -decHrSign) * Math.abs(newDecMagMin) / 60;

    const ap = SR.chooseAssumedPosition(drLatDeg, drLonDeg, ghaDegUsed);

    const altCorr = Cor.computeAltitudeCorrections({
      kind: alm.kind,
      bodyId: alm.bodyId,
      limb: alm.limb,
      haDeg,
      utcMonth: utc.utcMonth,
      hpMin: alm.hpMin,
      sdMin: alm.sdMin,
      tempC: st.tempC,
      pressureMb: st.pressureMb,
      useSeasonalSunSD: st.useSeasonalSunSD
    });

    const addCorrUsed = (alm.kind === 'moon' || alm.bodyId === 'venus' || alm.bodyId === 'mars')
      ? (st.sections.altcorr === 'manual' ? M.num(st.manual.addCorrMin, 0) : M.roundTo(altCorr.addCorrMin, 1))
      : 0;
    const mainCorrUsed = st.sections.altcorr === 'manual' ? M.num(st.manual.mainCorrMin, 0) : M.roundTo(altCorr.mainCorrMin, 1);
    const moonUlSub = (alm.kind === 'moon' && alm.limb === 'UL') ? -30.0 : 0.0;
    const totalAltCorrMin = mainCorrUsed + addCorrUsed + moonUlSub;
    const hoDegUsed = haDeg + totalAltCorrMin / 60;

    // Pub. 229 Sight Reduction (0.1′ precision + Bessel DSD)
    const sr = SR.computeSightReductionTables(ap.aLatDeg, decDegUsed, ap.lhaInt, ap.aLatHemi);
    const p229 = sr.pub229;

    const tabHcUsed = st.sections.sr === 'manual'
      ? (M.num(st.manual.tabHcD, 0) < 0 ? -1 : 1) * (Math.abs(M.num(st.manual.tabHcD, 0)) + M.num(st.manual.tabHcM, 0) / 60)
      : p229.tabHcDeg;
    const srDUsed = st.sections.sr === 'manual' ? M.num(st.manual.srD, 0) : p229.d;
    const srDCorrUsed = st.sections.sr === 'manual' ? M.num(st.manual.srDCorr, 0) : p229.dCorr;
    const srZUsed = st.sections.sr === 'manual' ? M.num(st.manual.srZ, 0) : p229.zDeg;
    const hcDegUsed = tabHcUsed + srDCorrUsed / 60;
    const znDegUsed = M.roundTo(SR.zToZn(srZUsed, ap.lhaInt, ap.aLatHemi), 1);

    const intercept = SR.computeIntercept(hoDegUsed, hcDegUsed);

    // Exact Direct Ephemeris + Trig at AP AND Direct at DR (no Assumed Position!)
    const exactHoDeg = hsDeg + (icMin - dip.dipArcmin + altCorr.totalCorrMin) / 60;
    const exactAtAP = SR.solvePZX(ap.aLatDeg, alm.decExact, M.wrap360(alm.ghaExact + ap.aLonDeg), ap.aLatHemi);
    const exactAPIntercept = SR.computeIntercept(exactHoDeg, exactAtAP.hcDeg);

    const exactAtDR = SR.solvePZX(drLatDeg, alm.decExact, M.wrap360(alm.ghaExact + drLonDeg));
    const drIc = SR.computeIntercept(exactHoDeg, exactAtDR.hcDeg);
    const drDirect = {
      hcDeg: exactAtDR.hcDeg,
      zn: exactAtDR.znDeg,
      interceptNM: drIc.aNM,
      interceptDir: drIc.dir
    };

    return {
      state: st,
      utc, drLatDeg, drLonDeg, dip, alm, inc, altCorr, ap, sr,
      intercept, exactHoDeg, exactAtAP, exactAPIntercept, drDirect,
      gpLat: alm.decExact,
      gpLon: M.wrap180(-alm.ghaExact),
      usedVals: {
        hsDeg, icMin, dipMin: dipMinUsed, haDeg,
        ghaHr: ghaHrUsed, vMin: vMinUsed, decHr: decHrUsed, dMin: dMinUsed, hpMin: hpMinUsed,
        ghaMs: ghaMsUsed, shaOrVDeg: shaOrVUsedDeg, ghaRawSum, ghaDeg: ghaDegUsed,
        dCorrMin: dCorrMinUsed, decDeg: decDegUsed,
        addCorrMin: addCorrUsed, mainCorrMin: mainCorrUsed, moonUlSub, totalAltCorrMin, hoDeg: hoDegUsed,
        tabHcDeg: tabHcUsed, srD: srDUsed, srDCorr: srDCorrUsed, srZ: srZUsed,
        hcDeg: hcDegUsed, zDeg: srZUsed, znDeg: znDegUsed
      }
    };
  }

  // ── Preserve open/closed <details> state across live recalculations ────────
  function captureDetailsState(containerId) {
    const el = $(containerId);
    if (!el) return null;
    const list = el.querySelectorAll('details');
    return list.length ? Array.from(list).map((d) => d.open) : null;
  }
  function restoreDetailsState(containerId, states) {
    if (!states) return;
    const el = $(containerId);
    if (!el) return;
    el.querySelectorAll('details').forEach((d, i) => {
      if (states[i] !== undefined) d.open = states[i];
    });
  }

  // ── Render Entire UI ───────────────────────────────────────────────────────
  function updateAll() {
    const ctx = computeSight(state);
    lastCtx = ctx;
    const { utc, alm, ap, sr, intercept, usedVals } = ctx;
    const anyManual = Object.values(state.sections).some((v) => v === 'manual');
    const allManual = Object.values(state.sections).every((v) => v === 'manual');

    $('mode-formula').classList.toggle('active', !anyManual);
    $('mode-manual').classList.toggle('active', allManual);
    $('wrap-check-manual').style.display = anyManual ? 'inline-flex' : 'none';
    $('form104-sheet').classList.toggle('show-checks', anyManual && state.showManualChecks);
    $('banner-mode-tag').textContent = allManual ? 'Manual Practice' : anyManual ? 'Hybrid Mode' : 'Formula Auto-Fill';

    document.body.classList.toggle('is-compact', state.compactMode);
    $('view-guided').classList.toggle('active', !state.compactMode);
    $('view-compact').classList.toggle('active', state.compactMode);

    for (const [sec, mode] of Object.entries(state.sections)) {
      const chip = document.querySelector(`.src-chip[data-sec="${sec}"]`);
      if (chip) {
        chip.classList.toggle('is-formula', mode === 'formula');
        chip.classList.toggle('is-manual', mode === 'manual');
        chip.querySelector('b').textContent = mode === 'formula' ? 'ƒ' : '✎';
      }
      document.querySelectorAll(`[data-sec="${sec}"]`).forEach((el) => {
        if (el.classList.contains('lookup-cell')) el.classList.toggle('sec-manual', mode === 'manual');
      });
      document.querySelectorAll(`[data-fsec="${sec}"]`).forEach((el) => {
        el.textContent = mode === 'formula' ? 'ƒ' : '✎';
      });
    }

    // ── Box 1 ──
    $('zd-hint').textContent = state.zdHours > 0 ? '+W hr' : state.zdHours < 0 ? '−E hr' : 'UTC';
    $('out-utc-h').textContent = M.pad2(utc.h);
    $('out-utc-m').textContent = M.pad2(utc.m);
    $('out-utc-s').textContent = M.pad2(Math.round(utc.s));
    const utcBadge = $('out-utc-date');
    utcBadge.textContent = M.formatReadableDate(utc.utcYear, utc.utcMonth, utc.utcDay)
      + (utc.dayShift > 0 ? ' (+1d)' : utc.dayShift < 0 ? ' (−1d)' : '');
    utcBadge.classList.toggle('shifted', utc.dayShift !== 0);

    $('out-dip').textContent = usedVals.dipMin.toFixed(1);
    const haDM = M.degToDM(usedVals.haDeg, 1);
    $('out-ha-d').textContent = (haDM.sign < 0 ? '−' : '') + haDM.deg;
    $('out-ha-m').textContent = M.fmtMin(haDM.min, 1);

    // ── Box 2 ──
    $('lbl-gha-hr').innerHTML = alm.kind === 'star' ? 'GHA ♈&#xFE0E; hr.' : 'GHA hr.';
    const ghaHrDM = M.degToDM360(usedVals.ghaHr, 1);
    $('out-ghahr-d').textContent = String(ghaHrDM.deg).padStart(3, '0');
    $('out-ghahr-m').textContent = M.fmtMin(ghaHrDM.min, 1);

    const usesV = alm.kind === 'moon' || alm.kind === 'planet';
    $('cell-v-val').classList.toggle('is-dim', !usesV);
    $('out-v').textContent = usesV ? M.fmtSignedMin(usedVals.vMin, 1) : '—';

    const decHrDM = M.degToDM(usedVals.decHr, 1);
    $('out-dechr-d').textContent = String(decHrDM.deg).padStart(2, '0');
    $('out-dechr-m').textContent = M.fmtMin(decHrDM.min, 1);
    $('out-dechr-h').textContent = decHrDM.sign < 0 ? 'S' : 'N';

    const usesD = alm.kind !== 'star';
    $('cell-d-val').classList.toggle('is-dim', !usesD);
    $('out-d').textContent = usesD ? M.fmtSignedMin(usedVals.dMin, 1) : '—';

    const isMoon = alm.kind === 'moon';
    const isVM = alm.bodyId === 'venus' || alm.bodyId === 'mars';
    $('anchor-hp').classList.toggle('is-dim', !isMoon && !isVM);
    $('out-hp').textContent = isMoon ? `${usedVals.hpMin.toFixed(1)}′` : isVM ? `${alm.hpMin.toFixed(2)}′` : '—';

    // ── Box 3 Left ──
    const msDM = M.degToDM(usedVals.ghaMs, 1);
    $('out-ghams-d').textContent = String(msDM.deg).padStart(2, '0');
    $('out-ghams-m').textContent = M.fmtMin(msDM.min, 1);

    $('cell-sha-v').classList.toggle('is-dim', alm.kind === 'sun');
    if (alm.kind === 'star') {
      $('lbl-shav').innerHTML = 'SHA + <span>(star)</span>';
      const sdm = M.degToDM360(usedVals.shaOrVDeg, 1);
      $('out-shav-d').textContent = String(sdm.deg).padStart(3, '0');
      $('out-shav-m').textContent = M.fmtMin(sdm.min, 1);
    } else if (usesV) {
      $('lbl-shav').innerHTML = 'v corr. <span>(±)</span>';
      $('out-shav-d').textContent = '00';
      $('out-shav-m').textContent = M.fmtSignedMin(usedVals.shaOrVDeg * 60, 1);
    } else {
      $('lbl-shav').innerHTML = 'SHA+ / v corr.';
      $('out-shav-d').textContent = '—';
      $('out-shav-m').textContent = '—';
    }

    const ghaDM = M.degToDM360(usedVals.ghaDeg, 1);
    $('out-gha-d').textContent = String(ghaDM.deg).padStart(3, '0');
    $('out-gha-m').textContent = M.fmtMin(ghaDM.min, 1);

    const notes = [];
    if (usedVals.ghaRawSum >= 360) notes.push(`sum ${M.fmtDM(usedVals.ghaRawSum, 1)} − 360°`);
    if (ap.aLonDeg < 0 && Math.abs(ap.aLonDeg) > usedVals.ghaDeg) {
      notes.push(`+360° = ${ghaDM.deg + 360}° ${M.fmtMin(ghaDM.min, 1)}′`);
    }
    $('out-gha-wrap-note').textContent = notes.join(' · ') || ' ';

    $('out-alon-d').textContent = `${ap.aLonHemi === 'W' ? '−' : '+'}${ap.aLonDM.deg}`;
    $('out-alon-m').textContent = `${M.fmtMin(ap.aLonDM.min, 1)} ${ap.aLonHemi}`;
    $('out-lha').textContent = String(ap.lhaInt).padStart(3, '0');
    $('out-lha-rule').textContent = ap.aLonHemi === 'W' ? '00.0′ W ✓' : '60.0′ E ✓';

    // ── Box 3 Middle (Dec & Pub. 229 DSD) ──
    $('cell-d-corr').classList.toggle('is-dim', !usesD);
    $('out-dcorr').textContent = usesD ? `${usedVals.dCorrMin >= 0 ? '+' : '−'}${Math.abs(usedVals.dCorrMin).toFixed(1)}` : '0.0';
    $('out-dec-full').textContent = M.fmtDM(usedVals.decDeg, 1, 'N', 'S', 2);
    $('out-decmin-top').textContent = `${sr.decMin.toFixed(1)}′`;

    const p229 = sr.pub229;
    $('out-229-tens').textContent = M.fmtSignedMin(p229.tensCorr, 1);
    $('out-229-units').textContent = M.fmtSignedMin(p229.unitsCorr, 1);
    $('out-229-dsdcorr').textContent = `+${p229.dsdCorr.toFixed(1)}′`;
    $('out-229-total').textContent = M.fmtSignedMin(p229.dCorr, 1);
    $('out-229-dup').textContent = M.fmtSignedMin(p229.dUpper, 1);
    $('out-229-dlo').textContent = M.fmtSignedMin(p229.dLower, 1);
    $('out-229-dsd').textContent = `${p229.dsd.toFixed(1)}′`;
    $('out-229-hint').textContent = p229.dsdSignificant
      ? `DSD lifts Hc +${p229.dsdCorrExact.toFixed(2)}′!`
      : 'Curvature < 0.05′';

    // ── Box 3 Right ──
    const hasAdd = isMoon || isVM;
    $('anchor-addcorr').classList.toggle('is-dim', !hasAdd);
    $('out-addcorr').textContent = hasAdd ? M.fmtSignedMin(usedVals.addCorrMin, 1) : '—';
    $('out-altcorr').textContent = M.fmtSignedMin(usedVals.mainCorrMin, 1);

    const isMoonUL = isMoon && alm.limb === 'UL';
    $('cell-moon-ul').classList.toggle('active-ul', isMoonUL);
    $('out-moonul').textContent = isMoonUL ? '−30.0′' : '—';

    const hoDM = M.degToDM(usedVals.hoDeg, 1);
    $('out-ho-d').textContent = `${hoDM.sign < 0 ? '−' : ''}${hoDM.deg}°`;
    $('out-ho-m').textContent = `${M.fmtMin(hoDM.min, 1)}′`;

    const hcDM = M.degToDM(usedVals.hcDeg, 1);
    $('out-hc-copy-d').textContent = `${hcDM.sign < 0 ? '−' : ''}${hcDM.deg}°`;
    $('out-hc-copy-m').textContent = `${M.fmtMin(hcDM.min, 1)}′`;

    $('letter-T').classList.toggle('win-T', intercept.dir === 'T');
    $('letter-A').classList.toggle('win-A', intercept.dir === 'A');

    // ── Box 4 ──
    $('out-b4-lha').textContent = String(ap.lhaInt).padStart(3, '0');
    $('out-b4-dec').textContent = String(sr.decWholeDeg).padStart(2, '0');
    $('b4-dec-n').classList.toggle('on', sr.decHemi === 'N');
    $('b4-dec-s').classList.toggle('on', sr.decHemi === 'S');
    $('out-b4-lat').textContent = String(Math.abs(ap.aLatDeg)).padStart(2, '0');
    $('b4-lat-n').classList.toggle('on', ap.aLatHemi === 'N');
    $('b4-lat-s').classList.toggle('on', ap.aLatHemi === 'S');
    const sameTag = $('out-same-tag');
    sameTag.innerHTML = `${sr.sameName ? 'SAME NAME' : 'CONTRARY NAME'} <span class="ctag-inline guided-only">4a</span>`;
    sameTag.classList.toggle('contrary', !sr.sameName);

    // ── Box 5 ──
    const tabHcDM = M.degToDM(usedVals.tabHcDeg, 1);
    $('out-tabhc-d').textContent = (tabHcDM.sign < 0 ? '−' : '') + tabHcDM.deg;
    $('out-tabhc-m').textContent = M.fmtMin(tabHcDM.min, 1);
    $('out-srd').textContent = M.fmtSignedMin(usedVals.srD, 1);
    $('out-srz').textContent = `${usedVals.srZ.toFixed(1)}°`;
    $('out-b5-dcorr').textContent = M.fmtSignedMin(usedVals.srDCorr, 1);
    $('out-b5-decmin').textContent = `${sr.decMin.toFixed(1)}′`;
    $('out-hc-d').textContent = `${hcDM.sign < 0 ? '−' : ''}${hcDM.deg}°`;
    $('out-hc-m').textContent = `${M.fmtMin(hcDM.min, 1)}′`;

    const hcErr = (usedVals.hcDeg - sr.exact.hcDeg) * 60;
    const errPill = $('out-hc-err');
    errPill.textContent = `vs trig: ${hcErr >= 0 ? '+' : '−'}${Math.abs(hcErr).toFixed(2)}′`;
    errPill.classList.toggle('notable', Math.abs(hcErr) >= 0.25);

    // ── Box 6 ──
    $('out-a-nm').textContent = `${intercept.aNM.toFixed(1)} nm`;
    $('b6-T').classList.toggle('active-T', intercept.dir === 'T');
    $('b6-A').classList.toggle('active-A', intercept.dir === 'A');
    $('out-zn').textContent = `${usedVals.znDeg.toFixed(1).padStart(5, '0')}°`;
    $('out-b6-alat').textContent = `${Math.abs(ap.aLatDeg)}° 00.0′ ${ap.aLatHemi}`;
    $('out-b6-alon').textContent = `${ap.aLonDM.deg}° ${M.fmtMin(ap.aLonDM.min, 1)}′ ${ap.aLonHemi}`;

    // Active Zn rule
    const isN = ap.aLatHemi === 'N';
    const isGt = ap.lhaInt > 180;
    $('rule-n-gt').classList.toggle('active-rule', isN && isGt);
    $('rule-n-lt').classList.toggle('active-rule', isN && !isGt);
    $('rule-s-gt').classList.toggle('active-rule', !isN && isGt);
    $('rule-s-lt').classList.toggle('active-rule', !isN && !isGt);

    // Warnings
    const warnings = [];
    if (sr.exact.hcDeg < 0) {
      warnings.push(`⚠ At this UTC time and position, ${alm.label} is BELOW the horizon (exact Hc = ${M.fmtDM(sr.exact.hcDeg, 1)}). Adjust watch time, date, or pick another body.`);
    } else if (sr.exact.hcDeg < 5) {
      warnings.push(`⚠ Very low altitude (${M.fmtDM(sr.exact.hcDeg, 1)}): atmospheric refraction becomes erratic near the horizon.`);
    }
    if (intercept.aNM > 90) {
      warnings.push(`ℹ Large intercept (${intercept.aNM.toFixed(1)} nm): your Hs differs far from the predicted altitude at DR. Check Hs, watch time, ZD, or body.`);
    }
    const wEl = $('f104-warning');
    wEl.style.display = warnings.length ? 'block' : 'none';
    wEl.innerHTML = warnings.join('<br/>');

    updateManualCheckBadges(ctx);

    // ── Inline Linked Formula Bands (preserving open/closed <details> toggles!) ──
    const d1 = captureDetailsState('fband-1');
    const d2 = captureDetailsState('fband-2');
    const d3 = captureDetailsState('fband-3');
    const d4 = captureDetailsState('fband-456');

    $('fband-1').innerHTML = Docs.renderBox1Formulas(ctx);
    $('fband-2').innerHTML = Docs.renderBox2Formulas(ctx);
    $('fband-3').innerHTML = Docs.renderBox3Formulas(ctx);
    $('fband-456').innerHTML = Docs.renderBottomFormulas(ctx);

    restoreDetailsState('fband-1', d1);
    restoreDetailsState('fband-2', d2);
    restoreDetailsState('fband-3', d3);
    restoreDetailsState('fband-456', d4);

    bindFormulaCardHover();
    applyLinkHighlight(state.activeLinkId);

    // Accuracy comparison ribbon
    renderComparisonRibbon(ctx);

    // Plotting sheet & 3D PZX sphere
    renderPlotLab(ctx);
    renderSphereLab(ctx);

    requestAnimationFrame(() => drawFlowArrows());
  }

  function setDelta(id, actual, ref, tol = 0.21) {
    const el = $(id);
    if (!el) return;
    const diff = actual - ref;
    if (!Number.isFinite(diff)) { el.className = 'chk-delta'; el.textContent = ''; return; }
    const ok = Math.abs(diff) <= tol;
    el.className = `chk-delta has-val ${ok ? 'ok' : 'warn'}`;
    el.textContent = ok ? '✓' : `${diff > 0 ? '+' : '−'}${Math.abs(diff).toFixed(1)}′`;
  }

  function updateManualCheckBadges(ctx) {
    const { dip, alm, inc, altCorr, sr, usedVals } = ctx;
    const p = sr.pub229;
    setDelta('chk-dip', usedVals.dipMin, dip.dipArcmin);
    setDelta('chk-ghahr', M.wrap180(usedVals.ghaHr - alm.ghaHr) * 60, 0);
    setDelta('chk-v', usedVals.vMin, alm.vMin);
    setDelta('chk-dechr', (usedVals.decHr - alm.decHr) * 60, 0);
    setDelta('chk-d', usedVals.dMin, alm.dMin);
    setDelta('chk-hp', usedVals.hpMin, alm.hpMin);
    setDelta('chk-ghams', (usedVals.ghaMs - inc.ghaIncDeg) * 60, 0);
    setDelta('chk-shav', alm.kind === 'star' ? M.wrap180(usedVals.shaOrVDeg - alm.shaDeg) * 60 : usedVals.shaOrVDeg * 60 - inc.vCorrMin, 0);
    setDelta('chk-dcorr', usedVals.dCorrMin, inc.dCorrMin);
    setDelta('chk-addcorr', usedVals.addCorrMin, altCorr.addCorrMin);
    setDelta('chk-altcorr', usedVals.mainCorrMin, altCorr.mainCorrMin);
    setDelta('chk-tabhc', (usedVals.tabHcDeg - p.tabHcDeg) * 60, 0, 0.2);
    setDelta('chk-srd', usedVals.srD, p.d, 0.2);
    setDelta('chk-srz', (usedVals.srZ - p.zDeg) * 60, 0, 12);
    setDelta('chk-b5-dcorr', usedVals.srDCorr, p.dCorr, 0.2);
  }

  function renderComparisonRibbon(ctx) {
    const { sr, exactAtAP, exactAPIntercept, drDirect, usedVals } = ctx;
    const ic229 = SR.computeIntercept(usedVals.hoDeg, sr.pub229.hcDeg);
    const diffMin = (sr.pub229.hcDeg - exactAtAP.hcDeg) * 60;

    $('cmp-grid').innerHTML = `
      <div class="cmp-card cmp-active">
        <div class="cmp-lbl">Form 104 · Pub. 229 (0.1′ + DSD)</div>
        <div class="cmp-val">Hc ${M.fmtDM(sr.pub229.hcDeg, 1)}</div>
        <div class="cmp-sub">a = ${ic229.aNM.toFixed(1)} nm ${ic229.dir} · Zn ${sr.pub229.znDeg.toFixed(1)}° (Δ ${M.fmtSignedMin(diffMin, 2)})</div>
      </div>
      <div class="cmp-card">
        <div class="cmp-lbl">Exact Direct Ephemeris + Trig (at AP)</div>
        <div class="cmp-val">Hc ${M.fmtDM(exactAtAP.hcDeg, 2)}</div>
        <div class="cmp-sub">a = ${exactAPIntercept.aNM.toFixed(2)} nm ${exactAPIntercept.dir} · Zn ${exactAtAP.znDeg.toFixed(1)}°</div>
      </div>
      <div class="cmp-card">
        <div class="cmp-lbl">Direct from DR (No Assumed Position)</div>
        <div class="cmp-val">Hc ${M.fmtDM(drDirect.hcDeg, 2)}</div>
        <div class="cmp-sub">a = ${drDirect.interceptNM.toFixed(2)} nm ${drDirect.interceptDir} · Zn ${drDirect.zn.toFixed(1)}° (same LOP!)</div>
      </div>`;
  }

  function renderPlotLab(ctx) {
    const fix = SR.computeFix(state.savedSights);
    $('plot-svg-host').innerHTML = Diag.renderPlottingSheet({
      drLat: ctx.drLatDeg,
      drLon: ctx.drLonDeg,
      apLat: ctx.ap.aLatDeg,
      apLon: ctx.ap.aLonDeg,
      zn: ctx.usedVals.znDeg,
      interceptNM: ctx.intercept.aNM,
      interceptDir: ctx.intercept.dir,
      bodyLabel: ctx.alm.label,
      tableMode: 'pub229',
      hoDeg: ctx.usedVals.hoDeg,
      gpLat: ctx.gpLat,
      gpLon: ctx.gpLon,
      drDirect: ctx.drDirect,
      showDRDirect: state.showDRDirect,
      showCircleArc: state.showCircleArc,
      savedSights: state.savedSights,
      fix
    });

    $('fix-count').textContent = String(state.savedSights.length);
    const banner = $('fix-result-banner');
    if (fix) {
      banner.style.display = 'block';
      banner.innerHTML = `✦ Computed Fix (${fix.lopCount} LOPs): ${M.fmtDM(fix.latDeg, 1, 'N', 'S')}, ${M.fmtDM(fix.lonDeg, 1, 'E', 'W')} &nbsp;·&nbsp; RMS ${fix.rmsNM.toFixed(2)} nm`;
    } else {
      banner.style.display = 'none';
    }

    const list = $('fix-list');
    if (state.savedSights.length === 0) {
      list.innerHTML = `<li class="fix-item" style="color:#52606d;font-family:inherit;">No saved LOPs yet. Click <strong>+ Add Current Sight</strong> or choose the <strong>✦ 3-Star Fix</strong> preset above!</li>`;
    } else {
      list.innerHTML = state.savedSights.map((s) => `
        <li class="fix-item">
          <span><i class="fix-swatch" style="background:${s.color}"></i><strong>${s.label}</strong> · Zn ${s.zn.toFixed(1)}° · ${s.aNM.toFixed(1)} nm ${s.dir}</span>
          <button type="button" class="fix-del" data-del="${s.id}" title="Remove LOP">×</button>
        </li>`).join('');
      list.querySelectorAll('.fix-del').forEach((b) => {
        b.addEventListener('click', () => {
          state.savedSights = state.savedSights.filter((s) => s.id !== b.dataset.del);
          renderPlotLab(lastCtx);
        });
      });
    }
  }

  function autoFrameSphere(ctx) {
    const zn = ctx.sr.exact.znDeg;
    state.sphereAz = M.wrap360(zn + (zn > 180 ? -52 : 52));
    state.sphereEl = 24;
  }

  function renderSphereLab(ctx) {
    const p = ctx.sr.exact;
    $('sphere-svg-host').innerHTML = Diag.renderPZXSphere({
      latDeg: ctx.ap.aLatDeg,
      decDeg: ctx.usedVals.decDeg,
      lhaDeg: ctx.ap.lhaInt,
      hcDeg: p.hcDeg,
      zDeg: p.zDeg,
      znDeg: p.znDeg,
      bodyLabel: ctx.alm.label,
      viewAz: state.sphereAz,
      viewEl: state.sphereEl
    });

    const isSouth = ctx.ap.aLatDeg < 0;
    const decRel = isSouth ? -ctx.usedVals.decDeg : ctx.usedVals.decDeg;
    $('sphere-readout').innerHTML = `
      <div class="kv-grid">
        <div><span>Colatitude (PZ = 90°−φ)</span><strong>${(90 - Math.abs(ctx.ap.aLatDeg)).toFixed(1)}°</strong></div>
        <div><span>Polar Dist (PX = 90°−δ)</span><strong>${(90 - decRel).toFixed(1)}° (${ctx.sr.sameName ? 'Same' : 'Contrary'})</strong></div>
        <div><span>Zenith Dist (ZX = 90°−Hc)</span><strong>${(90 - p.hcDeg).toFixed(2)}°</strong></div>
        <div><span>Parallactic angle (q at X)</span><strong>${p.qDeg.toFixed(1)}° (∂H/∂δ = ${p.dHc_dDec.toFixed(3)})</strong></div>
      </div>`;
  }

  /**
   * Draw crisp SVG flow arrows:
   *  - Always draw in-band arrows (HE → DIP in Box 1, Z → Zn in Box 4–6)
   *  - Only draw cross-band vertical arrows (HP → add corr, LHA → Box 4, Hc → Hc [A]) in Compact mode
   *    so arrows never cross over inline formula cards in Guided mode!
   */
  function drawFlowArrows() {
    const sheet = $('form104-sheet');
    const svg = $('f104-arrows');
    if (!sheet || !svg) return;
    const sr = sheet.getBoundingClientRect();
    if (sr.width < 100) return;

    const rel = (id) => {
      const el = $(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        l: r.left - sr.left,
        r: r.right - sr.left,
        t: r.top - sr.top,
        b: r.bottom - sr.top,
        cx: (r.left + r.right) / 2 - sr.left,
        cy: (r.top + r.bottom) / 2 - sr.top
      };
    };

    const he = rel('anchor-he');
    const dip = rel('anchor-dip');
    const srZ = rel('anchor-srz');
    const zn = rel('anchor-zn');
    const paths = [];

    // In-band arrow 1: HE → DIP
    if (he && dip) {
      paths.push(`<path d="M ${(he.r - 4).toFixed(1)} ${he.cy.toFixed(1)} L ${(dip.l + 5).toFixed(1)} ${dip.cy.toFixed(1)}" class="fa-line" marker-end="url(#fa-head)" />`);
    }
    // In-band arrow 2: Z (Box 5) → Zn (Box 6)
    if (srZ && zn) {
      const xM = (srZ.r + zn.l) / 2;
      paths.push(`<path d="M ${srZ.r.toFixed(1)} ${srZ.cy.toFixed(1)} L ${xM.toFixed(1)} ${srZ.cy.toFixed(1)} L ${xM.toFixed(1)} ${zn.cy.toFixed(1)} L ${(zn.l - 2).toFixed(1)} ${zn.cy.toFixed(1)}" class="fa-line" marker-end="url(#fa-head)" />`);
    }

    // Cross-band arrows only in Compact Form 104 mode
    if (state.compactMode) {
      const hp = rel('anchor-hp');
      const addc = rel('anchor-addcorr');
      const lhaSrc = rel('anchor-lha-src');
      const box4 = rel('anchor-box4');
      const hcSrc = rel('anchor-hc-src');
      const hcDst = rel('anchor-hc-dest');
      if (hp && addc) {
        const isHot = lastCtx && (lastCtx.alm.kind === 'moon' || lastCtx.alm.bodyId === 'venus' || lastCtx.alm.bodyId === 'mars');
        const midY = (hp.b + addc.t) / 2;
        paths.push(`<path d="M ${hp.cx.toFixed(1)} ${hp.b.toFixed(1)} L ${hp.cx.toFixed(1)} ${midY.toFixed(1)} L ${(addc.l + 18).toFixed(1)} ${midY.toFixed(1)} L ${(addc.l + 18).toFixed(1)} ${(addc.t - 1).toFixed(1)}" class="fa-line ${isHot ? 'fa-hot' : 'fa-soft'}" marker-end="url(#${isHot ? 'fa-head-hot' : 'fa-head-soft'})" />`);
      }
      if (lhaSrc && box4) {
        paths.push(`<path d="M ${(lhaSrc.l + 70).toFixed(1)} ${lhaSrc.b.toFixed(1)} L ${(lhaSrc.l + 70).toFixed(1)} ${(box4.t - 1).toFixed(1)}" class="fa-line fa-soft" marker-end="url(#fa-head-soft)" />`);
      }
      if (hcSrc && hcDst) {
        const xTurn = hcSrc.r + 7;
        const yMid = hcDst.b + 6;
        paths.push(`<path d="M ${hcSrc.r.toFixed(1)} ${hcSrc.cy.toFixed(1)} L ${xTurn.toFixed(1)} ${hcSrc.cy.toFixed(1)} L ${xTurn.toFixed(1)} ${yMid.toFixed(1)} L ${(hcDst.l + 22).toFixed(1)} ${yMid.toFixed(1)} L ${(hcDst.l + 22).toFixed(1)} ${(hcDst.b + 1).toFixed(1)}" class="fa-line" marker-end="url(#fa-head)" />`);
      }
    }

    svg.setAttribute('viewBox', `0 0 ${sr.width.toFixed(0)} ${sr.height.toFixed(0)}`);
    svg.innerHTML = `
      <defs>
        <marker id="fa-head" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto">
          <path d="M0,1 L8,4 L0,7 z" fill="#1a2229" />
        </marker>
        <marker id="fa-head-soft" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0,1 L8,4 L0,7 z" fill="#7c8791" />
        </marker>
        <marker id="fa-head-hot" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto">
          <path d="M0,1 L8,4 L0,7 z" fill="#b27b14" />
        </marker>
      </defs>
      <style>
        .fa-line { fill: none; stroke: #1a2229; stroke-width: 1.5; }
        .fa-soft { stroke: #7c8791; stroke-width: 1.2; stroke-dasharray: 3,2.5; }
        .fa-hot  { stroke: #b27b14; stroke-width: 1.9; }
      </style>
      ${paths.join('')}`;
  }

  // ── Visual cross-highlighting between Form 104 boxes & inline Formula Cards ──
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
    // Redraw arrows whenever a <details> table folds/expands
    document.querySelectorAll('.tbl-fold').forEach((det) => {
      det.addEventListener('toggle', () => requestAnimationFrame(() => drawFlowArrows()));
    });
  }

  function applySourceFilter(src) {
    const sheet = $('form104-sheet');
    sheet.classList.remove('filter-active', 'filter-ext', 'filter-tbl', 'filter-calc', 'filter-copy');
    if (src) {
      sheet.classList.add('filter-active', `filter-${src}`);
    }
    document.querySelectorAll('.leg-chip').forEach((c) => {
      c.classList.toggle('is-locked', state.lockedSrcFilter === c.dataset.filterSrc);
    });
  }

  function addCurrentSightToFix() {
    if (!lastCtx) return;
    const palette = ['#225e8c', '#185e4d', '#7c4d2b', '#6b4b96', '#8c3444'];
    const color = palette[state.savedSights.length % palette.length];
    const lbl = (state.lopLabel || '').trim() || `${M.pad2(state.wtH)}${M.pad2(state.wtM)} ${lastCtx.alm.label.split(' ')[0]}`;
    state.savedSights.push({
      id: `fix-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: lbl,
      color,
      apLat: lastCtx.ap.aLatDeg,
      apLon: lastCtx.ap.aLonDeg,
      zn: lastCtx.usedVals.znDeg,
      signedInterceptNM: lastCtx.intercept.dir === 'T' ? lastCtx.intercept.aNM : -lastCtx.intercept.aNM,
      aNM: lastCtx.intercept.aNM,
      dir: lastCtx.intercept.dir
    });
    renderPlotLab(lastCtx);
    $('sec-visuals').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ── Event Binding ──────────────────────────────────────────────────────────
  function bindEvents() {
    const box1Ids = [
      'in-date', 'in-wt-h', 'in-wt-m', 'in-wt-s', 'in-we-sign', 'in-we-m', 'in-we-s',
      'in-zd', 'in-lop-label', 'in-body', 'in-log',
      'in-drlat-d', 'in-drlat-m', 'in-drlat-h',
      'in-drlon-d', 'in-drlon-m', 'in-drlon-h',
      'in-he', 'in-he-unit', 'in-hs-d', 'in-hs-m', 'in-ic-sign', 'in-ic-m',
      'in-temp', 'in-press'
    ];
    for (const id of box1Ids) {
      const el = $(id);
      if (!el) continue;
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
        readStateFromInputs();
        updateAll();
      });
    }

    document.querySelectorAll('[data-mkey]').forEach((el) => {
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', (e) => {
        e.stopPropagation();
        const k = el.dataset.mkey;
        state.manual[k] = el.tagName === 'SELECT' ? el.value : M.num(el.value, 0);
        updateAll();
      });
      el.addEventListener('click', (e) => e.stopPropagation());
    });

    // Hover/click on Form 104 linkable boxes highlights their formula card directly below!
    document.querySelectorAll('.linkable[data-flink]').forEach((boxEl) => {
      const id = boxEl.dataset.flink;
      boxEl.addEventListener('mouseenter', () => applyLinkHighlight(id));
      boxEl.addEventListener('mouseleave', () => applyLinkHighlight(state.activeLinkId));
      boxEl.addEventListener('click', (e) => {
        if (['INPUT', 'SELECT', 'OPTION'].includes(e.target.tagName)) return;
        state.activeLinkId = state.activeLinkId === id ? null : id;
        applyLinkHighlight(state.activeLinkId);
        if (state.activeLinkId && !state.compactMode) {
          const targetCard = document.querySelector(`.fcard[data-flink="${id}"]`);
          if (targetCard) {
            const rect = targetCard.getBoundingClientRect();
            if (rect.bottom > window.innerHeight || rect.top < 60) {
              targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          }
        }
      });
    });

    // Legend color-key spotlight chips
    document.querySelectorAll('.leg-chip').forEach((chip) => {
      const src = chip.dataset.filterSrc;
      chip.addEventListener('mouseenter', () => applySourceFilter(src));
      chip.addEventListener('mouseleave', () => applySourceFilter(state.lockedSrcFilter));
      chip.addEventListener('click', () => {
        state.lockedSrcFilter = state.lockedSrcFilter === src ? null : src;
        applySourceFilter(state.lockedSrcFilter);
      });
    });

    // Formula vs Manual mode
    $('mode-formula').addEventListener('click', () => {
      for (const k of Object.keys(state.sections)) state.sections[k] = 'formula';
      updateAll();
    });
    $('mode-manual').addEventListener('click', () => {
      if (lastCtx) seedManualFromCtx(lastCtx);
      for (const k of Object.keys(state.sections)) state.sections[k] = 'manual';
      updateAll();
    });

    // Guided vs Compact Form 104 view
    $('view-guided').addEventListener('click', () => {
      state.compactMode = false;
      updateAll();
    });
    $('view-compact').addEventListener('click', () => {
      state.compactMode = true;
      updateAll();
    });

    // Per-section chips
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

    // Checkboxes
    $('opt-midpoint').addEventListener('change', (e) => { state.useMidpoint = e.target.checked; updateAll(); });
    $('opt-seasonal-sd').addEventListener('change', (e) => { state.useSeasonalSunSD = e.target.checked; updateAll(); });
    $('opt-check-manual').addEventListener('change', (e) => { state.showManualChecks = e.target.checked; updateAll(); });
    $('opt-show-dr-lop').addEventListener('change', (e) => { state.showDRDirect = e.target.checked; if (lastCtx) renderPlotLab(lastCtx); });
    $('opt-show-circle').addEventListener('change', (e) => { state.showCircleArc = e.target.checked; if (lastCtx) renderPlotLab(lastCtx); });

    // Fix Log actions
    $('btn-add-fix').addEventListener('click', addCurrentSightToFix);
    $('btn-add-fix-2').addEventListener('click', addCurrentSightToFix);
    $('btn-clear-fix').addEventListener('click', () => { state.savedSights = []; if (lastCtx) renderPlotLab(lastCtx); });

    // Print
    $('btn-print').addEventListener('click', () => window.print());

    // Responsive base text size + user A− / 100% / A+ controls (persisted in localStorage)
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
      requestAnimationFrame(() => drawFlowArrows());
    };
    applyFontScale(fontScale, false);
    window.addEventListener('resize', () => applyFontScale(fontScale, false));
    $('btn-font-dec').addEventListener('click', () => applyFontScale(fontScale - 10));
    $('btn-font-reset').addEventListener('click', () => applyFontScale(100));
    $('btn-font-inc').addEventListener('click', () => applyFontScale(fontScale + 10));

    // 3D Celestial Sphere drag rotation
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
    $('btn-sph-reset').addEventListener('click', () => { state.sphereAz = 38; state.sphereEl = 22; if (lastCtx) renderSphereLab(lastCtx); });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
