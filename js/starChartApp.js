/**
 * starChartApp.js — Interactive controller for the USNO Navigational Star Chart.
 *
 * Features:
 *  - Faithful USNO rectangular chart plate (SHA 0°–360° E→W, Dec 90°N–90°S)
 *  - Smooth wheel/pinch/button zoom (1×–12×) anchored on cursor + click-drag pan
 *  - Dynamic viewport-synchronized SHA & Dec edge rulers & zoom-adaptive grid
 *  - Live Sun, Moon (with exact Meeus Ch. 48 phase & bright-limb orientation),
 *    and 4 navigational planets (Venus, Mars, Jupiter, Saturn) via CelNav.Ephemeris
 *  - All 57 Nautical Almanac Selected Stars + Polaris (with Pub. 249 underlines)
 *    and 50 dashed USNO constellation stick figures
 *  - Optional Greenwich GHA=0° meridian & Observer Horizon / Zenith / Hc & Zn overlay
 *  - Searchable, sortable Figure 4 Selected Stars Index & Body Inspector
 */
(function () {
  'use strict';

  const {
    MathUtil: M,
    StarChartData: Data,
    StarChartEngine: Engine
  } = window.CelNav;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);

  // Chart world geometry (base SVG viewBox = 0 0 1560 956; expands dynamically on mobile zoom)
  const WORLD_W = 1440; // 360° SHA * 4.0 px/deg
  const WORLD_H = 828;  // 180° Dec * 4.6 px/deg
  const PX_PER_SHA = WORLD_W / 360;
  const PX_PER_DEC = WORLD_H / 180;
  const MIN_ZOOM = 1.0;
  const MAX_ZOOM = 12.0;

  const getLeftSha = () => M.wrap360(state.centerSha - 180);
  const shaToOffset = (sha) => M.wrap360(sha - getLeftSha());
  const shaToX = (sha) => shaToOffset(sha) * PX_PER_SHA;
  const offsetToX = (u) => u * PX_PER_SHA; // exact [0..360] -> [0..WORLD_W] without wrapping 360 back to 0
  const decToY = (dec) => (90 - dec) * PX_PER_DEC;
  const xToSha = (x) => M.wrap360(getLeftSha() + x / PX_PER_SHA);
  const yToDec = (y) => 90 - y / PX_PER_DEC;

  // Astronomical Epoch Presets
  const EPOCH_PRESETS = [
    { id: 'now',       label: 'Now (Live UTC)',                 now: true },
    { id: 'solstice',  label: 'Summer Solstice 2026 (44% Wax)', date: '2026-06-21', time: '08:24:00', select: 'moon' },
    { id: 'ven-jup',   label: 'Venus–Jupiter Pair (Jun 2026)',  date: '2026-06-09', time: '21:00:00', select: 'venus' },
    { id: 'full-moon', label: 'Full Moon · Pleiades (Nov 2026)',date: '2026-11-24', time: '15:00:00', select: 'moon' },
    { id: 'equinox',   label: 'Vernal Equinox 2026',            date: '2026-03-20', time: '14:46:00', select: 'sun' },
    { id: 'almanac16', label: '2016 Almanac (Fig. 4 Ref)',      date: '2016-07-01', time: '00:00:00', select: 'star:Sirius' }
  ];

  // Application State
  const state = {
    presetId: 'now',
    utcDate: '',    // YYYY-MM-DD
    utcTime: '',    // HH:MM:SS
    showSolarSys: true,
    showConstellations: true,
    showEcliptic: true,
    showPub249: true,
    showMeridian: true,
    showObserver: true,
    obsPresetId: 'st-thomas',
    obsLocLabel: 'St. Thomas, USVI',
    obsLatDeg: 18.3,
    obsLatHemi: 'N',
    obsLonDeg: 64.9,
    obsLonHemi: 'W',
    themePref: 'auto', // 'auto' (follows OS prefers-color-scheme) | 'paper' | 'night'
    theme: 'paper',    // resolved active theme: 'paper' | 'night'
    isMobile: false,
    mobileOverride: null, // null = auto-detect | true = force mobile | false = force desktop
    mobileDrawerOpen: false,
    mobileTab: 'time',
    selectedId: 'moon',
    searchQuery: '',
    starFilter: 'all',
    starSort: 'no',
    isPlaying: false,
    playStepMin: 1440,
    playTimer: null,
    // Viewport camera in world coordinates & horizontal circular rotation
    centerSha: 180,
    cam: { zoom: 1.0, cx: WORLD_W / 2, cy: WORLD_H / 2 },
    activeRegion: 'full',
    fontScale: 100,
    // Pretend Sextant Measurement state
    sextantMode: 'off', // 'off' | 'sun' | 'lunar-pick' | 'lunar-ready'
    lunarTargetId: null,
    sextantSettingsOpen: false,
    sextantCfg: {
      heVal: 10,
      heUnit: 'ft',
      icSign: 1,
      icMin: 0.0,
      weSign: 1,
      weM: 0,
      weS: 0,
      tempC: 10,
      pressureMb: 1010,
      sunLimb: 'LL',
      moonAltLimb: 'LL',
      moonDistLimb: 'auto'
    }
  };

  let snapshot = null;
  let lastGridBucket = -1;
  let animRafId = null;
  let rotDragRafId = null;
  let geoRequestToken = 0;
  let viewFrame = Engine.computeChartFrame(0, 0, 1.0, { dynamic: false });
  let lastFrameKey = '';

  // Pointer tracking for smooth drag pan, circular sky spin & pinch zoom
  const activePointers = new Map();
  let dragMoved = false;
  let dragCapturedId = null;
  let dragStartScreen = null;
  let dragStartCam = null;
  let dragStartCenterSha = 180;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let pinchAnchorWorld = null;

  // ── SVG Helpers ────────────────────────────────────────────────────────────
  function svgEl(tag, attrs = {}, text = null) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== null && v !== undefined) el.setAttribute(k, String(v));
    }
    if (text !== null) el.textContent = text;
    return el;
  }

  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmtRA(raDeg) {
    const totalSec = Math.round((M.wrap360(raDeg) / 15) * 3600) % 86400;
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${M.pad2(h)}ʰ ${M.pad2(m)}ᵐ ${M.pad2(s)}ˢ`;
  }

  function fmtRAShort(raDeg) {
    const totalMin = Math.round((M.wrap360(raDeg) / 15) * 60) % 1440;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${M.pad2(h)}ʰ ${M.pad2(m)}ᵐ`;
  }

  function parseUTCInputs() {
    const [y, mo, d] = (state.utcDate || '2026-06-21').split('-').map(Number);
    const parts = (state.utcTime || '00:00:00').split(':').map(Number);
    return {
      year: y || 2026,
      month: mo || 6,
      day: d || 21,
      h: parts[0] || 0,
      m: parts[1] || 0,
      s: parts[2] || 0
    };
  }

  function setUTCFromDateObj(dt) {
    state.utcDate = `${dt.getUTCFullYear()}-${M.pad2(dt.getUTCMonth() + 1)}-${M.pad2(dt.getUTCDate())}`;
    state.utcTime = `${M.pad2(dt.getUTCHours())}:${M.pad2(dt.getUTCMinutes())}:${M.pad2(dt.getUTCSeconds())}`;
    $('in-date').value = state.utcDate;
    $('in-time').value = state.utcTime;
  }

  function stepUTCMinutes(deltaMin) {
    const u = parseUTCInputs();
    const ms = Date.UTC(u.year, u.month - 1, u.day, u.h, u.m, u.s) + deltaMin * 60000;
    state.presetId = null;
    updatePresetHighlight();
    setUTCFromDateObj(new Date(ms));
    recomputeAndRender();
  }

  // ── Font Scaling (shared localStorage key `celnav_font_scale`) ─────────────
  function applyFontScale() {
    if (state.isMobile) {
      document.documentElement.style.setProperty('--base-px', '14px');
    } else {
      const base = Math.max(17, Math.min(22, window.innerWidth * 0.0108));
      document.documentElement.style.setProperty('--base-px', (base * state.fontScale / 100).toFixed(2) + 'px');
    }
    $('btn-font-reset').textContent = `${state.fontScale}%`;
  }

  function initFontScale() {
    try {
      const saved = parseInt(localStorage.getItem('celnav_font_scale'), 10);
      if (saved >= 75 && saved <= 160) state.fontScale = saved;
    } catch (_) { /* ignore storage restrictions */ }
    applyFontScale();
    window.addEventListener('resize', applyFontScale);

    $('btn-font-dec').addEventListener('click', () => {
      state.fontScale = Math.max(75, state.fontScale - 10);
      try { localStorage.setItem('celnav_font_scale', String(state.fontScale)); } catch (_) {}
      applyFontScale();
    });
    $('btn-font-reset').addEventListener('click', () => {
      state.fontScale = 100;
      try { localStorage.setItem('celnav_font_scale', '100'); } catch (_) {}
      applyFontScale();
    });
    $('btn-font-inc').addEventListener('click', () => {
      state.fontScale = Math.min(160, state.fontScale + 10);
      try { localStorage.setItem('celnav_font_scale', String(state.fontScale)); } catch (_) {}
      applyFontScale();
    });
  }

  // ── Camera, Dynamic Viewport Frame & Projection Helpers ────────────────────
  function getViewportDims() {
    const vp = $('chart-viewport');
    if (!vp) return { w: 0, h: 0 };
    // clientWidth/clientHeight return untransformed local layout dimensions (SHA x Dec),
    // even when #mobile-stage is rotated 90° CW in portrait mode.
    return { w: vp.clientWidth || 0, h: vp.clientHeight || 0 };
  }

  function computeFrameForZoom(z) {
    if (!state.isMobile) {
      return Engine.computeChartFrame(0, 0, z, { dynamic: false });
    }
    const { w, h } = getViewportDims();
    return Engine.computeChartFrame(w, h, z, { dynamic: true });
  }

  function applySvgFrameGeometry(frame) {
    const key = `${frame.svgW.toFixed(2)}|${frame.svgH.toFixed(2)}|${frame.ml.toFixed(2)}|${frame.mt.toFixed(2)}|${frame.skyW.toFixed(2)}|${frame.skyH.toFixed(2)}|${frame.marginaliaOpacity.toFixed(3)}`;
    if (key === lastFrameKey) return;
    lastFrameKey = key;

    const svg = $('star-chart-svg');
    const { svgW, svgH, ml, mt, skyW, skyH, marginaliaOpacity } = frame;

    svg.setAttribute('viewBox', `0 0 ${svgW.toFixed(2)} ${svgH.toFixed(2)}`);

    for (const el of [$('sky-clip-rect'), $('sky-bg-rect'), $('sky-inner-frame')]) {
      if (!el) continue;
      el.setAttribute('x', ml.toFixed(2));
      el.setAttribute('y', mt.toFixed(2));
      el.setAttribute('width', skyW.toFixed(2));
      el.setAttribute('height', skyH.toFixed(2));
    }

    const outer = $('plate-outer-frame');
    if (outer) {
      if (marginaliaOpacity <= 0.01) {
        outer.style.display = 'none';
      } else {
        outer.style.display = '';
        outer.setAttribute('opacity', marginaliaOpacity.toFixed(3));
        outer.setAttribute('width', Math.max(0, svgW - 12).toFixed(2));
        outer.setAttribute('height', Math.max(0, svgH - 10).toFixed(2));
      }
    }

    const marg = $('plate-marginalia');
    if (marg) {
      if (marginaliaOpacity <= 0.01) {
        marg.style.display = 'none';
      } else {
        marg.style.display = '';
        marg.setAttribute('opacity', marginaliaOpacity.toFixed(3));
        const decY = mt + skyH / 2;
        const bottomY = mt + skyH + 57;
        const shaX = ml + skyW / 2;
        const lblDec = $('lbl-axis-dec');
        if (lblDec) {
          lblDec.setAttribute('y', decY.toFixed(1));
          lblDec.setAttribute('transform', `rotate(-90 19 ${decY.toFixed(1)})`);
        }
        const lblSha = $('lbl-axis-sha');
        if (lblSha) {
          lblSha.setAttribute('x', shaX.toFixed(1));
          lblSha.setAttribute('y', bottomY.toFixed(1));
        }
        const lblRa = $('lbl-ra-formula');
        if (lblRa) {
          lblRa.setAttribute('x', (ml + skyW * 0.185).toFixed(1));
          lblRa.setAttribute('y', bottomY.toFixed(1));
        }
        const lblPub = $('lbl-pub249-note');
        if (lblPub) {
          lblPub.setAttribute('x', (ml + 4).toFixed(1));
          lblPub.setAttribute('y', bottomY.toFixed(1));
        }
        const magLeg = $('grp-mag-legend');
        if (magLeg) {
          magLeg.setAttribute('transform', `translate(${(ml + skyW - 434).toFixed(1)}, ${(mt + skyH + 53).toFixed(1)})`);
        }
      }
    }
  }

  function clampCamera(cam) {
    cam.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cam.zoom));
    const frame = computeFrameForZoom(cam.zoom);
    const halfW = Math.min(WORLD_W / 2, frame.skyW / (2 * cam.zoom));
    const halfH = Math.min(WORLD_H / 2, frame.skyH / (2 * cam.zoom));
    cam.cx = Math.max(halfW, Math.min(WORLD_W - halfW, cam.cx));
    cam.cy = Math.max(halfH, Math.min(WORLD_H - halfH, cam.cy));
    return cam;
  }

  function clientToSvg(clientX, clientY) {
    const svg = $('star-chart-svg');
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: viewFrame.ml + viewFrame.skyW / 2, y: viewFrame.mt + viewFrame.skyH / 2 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  function screenToWorld(sx, sy) {
    const { zoom, cx, cy } = state.cam;
    return {
      x: cx + (sx - viewFrame.ml - viewFrame.skyW / 2) / zoom,
      y: cy + (sy - viewFrame.mt - viewFrame.skyH / 2) / zoom
    };
  }

  function worldToScreen(wx, wy) {
    const { zoom, cx, cy } = state.cam;
    return {
      x: viewFrame.ml + viewFrame.skyW / 2 + (wx - cx) * zoom,
      y: viewFrame.mt + viewFrame.skyH / 2 + (wy - cy) * zoom
    };
  }

  function applyCameraTransform() {
    state.cam.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, state.cam.zoom));
    viewFrame = computeFrameForZoom(state.cam.zoom);
    applySvgFrameGeometry(viewFrame);
    clampCamera(state.cam);

    const { zoom, cx, cy } = state.cam;
    const tx = viewFrame.ml + viewFrame.skyW / 2 - cx * zoom;
    const ty = viewFrame.mt + viewFrame.skyH / 2 - cy * zoom;

    const world = $('sky-world');
    world.setAttribute('transform', `translate(${tx.toFixed(2)},${ty.toFixed(2)}) scale(${zoom.toFixed(4)})`);

    // Gentle zoom-adaptive symbol scaling: readable up close without giant bloating
    const symScale = Math.pow(zoom, -0.68);
    $('star-chart-svg').style.setProperty('--sym-scale', symScale.toFixed(4));

    $('zoom-readout').textContent = `${zoom.toFixed(1)}×`;
    updateMobileHud();

    // Redraw fine grid only when zoom crosses a detail bucket
    const bucket = zoom < 1.8 ? 0 : zoom < 4.2 ? 1 : 2;
    if (bucket !== lastGridBucket) {
      lastGridBucket = bucket;
      renderGridLayer(bucket);
    }

    renderRulersLayer();
  }

  function updateRotationUI() {
    const c = M.wrap360(state.centerSha);
    const cRounded = Math.round(c) % 360;
    const slider = $('in-center-sha');
    if (slider) slider.value = String(cRounded);
    const valEl = $('center-sha-readout');
    if (valEl) valEl.textContent = `${cRounded}°`;
    const spanEl = $('center-sha-span');
    if (spanEl) {
      const isStd = Math.abs(M.wrap180(c - 180)) < 0.5;
      if (isStd) {
        spanEl.textContent = 'Span: 0° → 360° (USNO Std)';
      } else {
        const left = Math.round(getLeftSha()) % 360;
        spanEl.textContent = `Span: ${left}° → ${cRounded}° → ${left}°`;
      }
    }
  }

  function renderSkyLayers() {
    lastGridBucket = -1;
    applyCameraTransform();
    renderObserverLayer();
    renderMeridianLayer();
    renderEclipticLayer();
    renderConstellationsLayer();
    renderNavStarsLayer();
    renderSolarSystemLayer();
    renderSextantOverlay();
    renderSelectionReticle();
  }

  function setCenterShaImmediate(newCenterSha) {
    state.centerSha = M.wrap360(newCenterSha);
    updateRotationUI();
    renderSkyLayers();
  }

  function animateRotateTo(targetCenterSha, targetZoom = state.cam.zoom, targetDec = null, durationMs = 300) {
    if (animRafId) cancelAnimationFrame(animRafId);
    const startCenter = M.wrap360(state.centerSha);
    const deltaCenter = M.wrap180(M.wrap360(targetCenterSha) - startCenter);
    const startCam = { ...state.cam };
    const endZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
    const endCy = targetDec !== null ? decToY(targetDec) : startCam.cy;
    const endCam = clampCamera({ zoom: endZoom, cx: WORLD_W / 2, cy: endCy });
    const t0 = performance.now();

    function step(now) {
      const p = Math.min(1, (now - t0) / durationMs);
      const ease = 1 - Math.pow(1 - p, 3);
      state.centerSha = M.wrap360(startCenter + deltaCenter * ease);
      state.cam.zoom = startCam.zoom + (endCam.zoom - startCam.zoom) * ease;
      state.cam.cx = startCam.cx + (endCam.cx - startCam.cx) * ease;
      state.cam.cy = startCam.cy + (endCam.cy - startCam.cy) * ease;
      updateRotationUI();
      renderSkyLayers();
      if (p < 1) {
        animRafId = requestAnimationFrame(step);
      } else {
        animRafId = null;
      }
    }
    animRafId = requestAnimationFrame(step);
  }

  function animateCameraTo(targetSha, targetDec, targetZoom, durationMs = 340) {
    if (animRafId) cancelAnimationFrame(animRafId);
    const startCam = { ...state.cam };
    const endCam = clampCamera({
      zoom: targetZoom,
      cx: shaToX(targetSha),
      cy: decToY(targetDec)
    });
    const t0 = performance.now();
    function step(now) {
      const p = Math.min(1, (now - t0) / durationMs);
      const ease = 1 - Math.pow(1 - p, 3);
      state.cam.zoom = startCam.zoom + (endCam.zoom - startCam.zoom) * ease;
      state.cam.cx = startCam.cx + (endCam.cx - startCam.cx) * ease;
      state.cam.cy = startCam.cy + (endCam.cy - startCam.cy) * ease;
      applyCameraTransform();
      if (p < 1) {
        animRafId = requestAnimationFrame(step);
      } else {
        animRafId = null;
      }
    }
    animRafId = requestAnimationFrame(step);
  }

  function zoomAroundPoint(factor, sx, sy) {
    if (animRafId) { cancelAnimationFrame(animRafId); animRafId = null; }
    const oldFrame = viewFrame;
    const clampedSx = Math.max(oldFrame.ml, Math.min(oldFrame.ml + oldFrame.skyW, sx));
    const clampedSy = Math.max(oldFrame.mt, Math.min(oldFrame.mt + oldFrame.skyH, sy));
    const anchorW = screenToWorld(clampedSx, clampedSy);
    // Offset from SVG viewBox center stays invariant as dynamic mobile frame expands
    const vx = clampedSx - oldFrame.svgW / 2;
    const vy = clampedSy - oldFrame.svgH / 2;
    const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, state.cam.zoom * factor));
    const newFrame = computeFrameForZoom(newZoom);
    const sxNew = newFrame.svgW / 2 + vx;
    const syNew = newFrame.svgH / 2 + vy;
    state.cam.zoom = newZoom;
    state.cam.cx = anchorW.x - (sxNew - newFrame.ml - newFrame.skyW / 2) / newZoom;
    state.cam.cy = anchorW.y - (syNew - newFrame.mt - newFrame.skyH / 2) / newZoom;
    state.activeRegion = newZoom <= 1.01 ? 'full' : null;
    updateRegionHighlight();
    applyCameraTransform();
  }

  // ── SVG Chart Layer Renderers ──────────────────────────────────────────────
  function renderGridLayer(bucket) {
    const g = $('layer-grid');
    g.innerHTML = '';

    const leftSha = getLeftSha();
    const isStd = Math.abs(M.wrap180(state.centerSha - 180)) < 0.2;

    const drawShaGrid = (step, skipMod, cls) => {
      const start = Math.ceil(leftSha / step) * step;
      for (let raw = start; raw <= leftSha + 360 + 1e-6; raw += step) {
        const sNorm = M.wrap360(Math.round(raw));
        if (skipMod && sNorm % skipMod === 0) continue;
        const u = raw - leftSha;
        if (u <= 0.08 || u >= 359.92) continue; // inner frame border sits at 0 & 360
        const x = offsetToX(u);
        g.appendChild(svgEl('line', { x1: x.toFixed(2), y1: 0, x2: x.toFixed(2), y2: WORLD_H, class: cls }));
      }
    };

    // Fine 5° grid (visible at >= 4.2x)
    if (bucket >= 2) {
      drawShaGrid(5, 10, 'grid-fine');
      for (let dec = -85; dec <= 85; dec += 5) {
        if (dec % 10 === 0) continue;
        const y = decToY(dec);
        g.appendChild(svgEl('line', { x1: 0, y1: y, x2: WORLD_W, y2: y, class: 'grid-fine' }));
      }
    }

    // Sub 10° grid (visible at >= 1.8x)
    if (bucket >= 1) {
      drawShaGrid(10, 30, 'grid-sub');
      for (let dec = -80; dec <= 80; dec += 10) {
        if (dec % 30 === 0) continue;
        const y = decToY(dec);
        g.appendChild(svgEl('line', { x1: 0, y1: y, x2: WORLD_W, y2: y, class: 'grid-sub' }));
      }
    }

    // Authentic USNO Major 30° grid lines
    drawShaGrid(30, 0, 'grid-major');
    for (let dec = -60; dec <= 60; dec += 30) {
      const y = decToY(dec);
      g.appendChild(svgEl('line', {
        x1: 0, y1: y, x2: WORLD_W, y2: y,
        class: dec === 0 ? 'grid-equator' : 'grid-major'
      }));
    }

    // Authentic USNO Cardinal & Equinox interior labels
    const addWorldLabel = (wx, wy, txt, cls, anchor = 'middle') => {
      const wrap = svgEl('g', { transform: `translate(${wx.toFixed(1)},${wy.toFixed(1)})` });
      const inner = svgEl('g', { class: 'sym-keep' });
      inner.appendChild(svgEl('text', { x: 0, y: 0, 'text-anchor': anchor, class: cls }, txt));
      wrap.appendChild(inner);
      g.appendChild(wrap);
    };

    addWorldLabel(WORLD_W / 2, decToY(87.2), 'NORTH', 'sky-cardinal', 'middle');
    addWorldLabel(WORLD_W / 2, decToY(-88.2), 'SOUTH', 'sky-cardinal', 'middle');
    addWorldLabel(offsetToX(1.6), decToY(4.2), 'EAST', 'sky-cardinal', 'start');
    addWorldLabel(offsetToX(358.4), decToY(4.2), 'WEST', 'sky-cardinal', 'end');

    if (isStd) {
      addWorldLabel(offsetToX(1.6), decToY(1.2), 'Vernal Equinox', 'sky-equinox', 'start');
      addWorldLabel(offsetToX(181.5), decToY(-2.4), 'Autumnal Equinox', 'sky-equinox', 'start');
      addWorldLabel(offsetToX(358.4), decToY(-2.4), 'Vernal Equinox', 'sky-equinox', 'end');
    } else {
      const uVernal = shaToOffset(0);
      if (uVernal < 325) {
        addWorldLabel(offsetToX(uVernal + 1.5), decToY(-2.4), 'Vernal Equinox (0°)', 'sky-equinox', 'start');
      } else {
        addWorldLabel(offsetToX(uVernal - 1.5), decToY(-2.4), 'Vernal Equinox (0°)', 'sky-equinox', 'end');
      }
      const uAutumn = shaToOffset(180);
      if (uAutumn < 325) {
        addWorldLabel(offsetToX(uAutumn + 1.5), decToY(-2.4), 'Autumnal Equinox', 'sky-equinox', 'start');
      } else {
        addWorldLabel(offsetToX(uAutumn - 1.5), decToY(-2.4), 'Autumnal Equinox', 'sky-equinox', 'end');
      }
    }
  }

  function renderRulersLayer() {
    const g = $('layer-rulers');
    g.innerHTML = '';

    const { zoom } = state.cam;
    const { ml, mt, skyW, skyH, marginT } = viewFrame;
    const shaStepMajor = zoom < 1.8 ? 30 : zoom < 4.2 ? 10 : zoom < 8 ? 5 : 2;
    const shaStepMinor = zoom < 1.8 ? 10 : zoom < 4.2 ? 5 : 1;
    const decStepMajor = zoom < 1.8 ? 30 : zoom < 4.2 ? 10 : zoom < 8 ? 5 : 2;
    const decStepMinor = zoom < 1.8 ? 10 : zoom < 4.2 ? 5 : 1;

    const leftSha = getLeftSha();
    const isStd = Math.abs(M.wrap180(state.centerSha - 180)) < 0.2;
    const visUMin = Math.max(0, screenToWorld(ml, mt).x / PX_PER_SHA);
    const visUMax = Math.min(360, screenToWorld(ml + skyW, mt).x / PX_PER_SHA);
    const visDecMax = Math.min(90, yToDec(screenToWorld(ml, mt).y));
    const visDecMin = Math.max(-90, yToDec(screenToWorld(ml, mt + skyH).y));

    const topLblY = mt - (10 - 2 * marginT);
    const botLblY = mt + skyH + (22 - 5 * marginT);
    const sidePad = 8 - 2 * marginT;

    // Top & bottom SHA ticks and labels (works seamlessly for any circular centerSha rotation!)
    const rawStart = Math.ceil((leftSha + visUMin - 1e-5) / shaStepMinor) * shaStepMinor;
    const rawEnd = leftSha + visUMax + 1e-5;
    for (let rawSha = rawStart; rawSha <= rawEnd; rawSha += shaStepMinor) {
      const u = rawSha - leftSha;
      const sx = worldToScreen(offsetToX(u), 0).x;
      if (sx < ml - 1 || sx > ml + skyW + 1) continue;
      const sNorm = M.wrap360(Math.round(rawSha));
      const isMajor = sNorm % shaStepMajor === 0;
      const tickLen = isMajor ? 8 : 5;
      const tickCls = isMajor ? 'ruler-tick-major' : 'ruler-tick-minor';

      // Top inner tick & Bottom inner tick (just like USNO navstarchart.pdf!)
      g.appendChild(svgEl('line', { x1: sx, y1: mt, x2: sx, y2: mt + tickLen, class: tickCls }));
      g.appendChild(svgEl('line', { x1: sx, y1: mt + skyH, x2: sx, y2: mt + skyH - tickLen, class: tickCls }));

      if (isMajor) {
        const isPrimary30 = sNorm % 30 === 0;
        const lblCls = isPrimary30 ? 'ruler-label' : 'ruler-label-sub';
        const txt = (isStd && Math.abs(u - 360) < 0.1) ? '360°' : `${sNorm}°`;
        g.appendChild(svgEl('text', { x: sx, y: topLblY, 'text-anchor': 'middle', class: lblCls }, txt));
        g.appendChild(svgEl('text', { x: sx, y: botLblY, 'text-anchor': 'middle', class: lblCls }, txt));
      }
    }

    // Left & right Declination ticks and labels
    const dStart = Math.ceil((visDecMin - 1e-5) / decStepMinor) * decStepMinor;
    for (let dec = dStart; dec <= visDecMax + 1e-5; dec += decStepMinor) {
      const dVal = Math.round(dec);
      const sy = worldToScreen(0, decToY(dVal)).y;
      if (sy < mt - 1 || sy > mt + skyH + 1) continue;
      const isMajor = Math.abs(dVal) % decStepMajor === 0;
      const tickLen = isMajor ? 8 : 5;
      const tickCls = isMajor ? 'ruler-tick-major' : 'ruler-tick-minor';

      g.appendChild(svgEl('line', { x1: ml, y1: sy, x2: ml + tickLen, y2: sy, class: tickCls }));
      g.appendChild(svgEl('line', { x1: ml + skyW, y1: sy, x2: ml + skyW - tickLen, y2: sy, class: tickCls }));

      if (isMajor) {
        const isPrimary30 = Math.abs(dVal) % 30 === 0;
        const lblCls = isPrimary30 ? 'ruler-label' : 'ruler-label-sub';
        // USNO chart labels declination magnitude (90°, 60°, 30°, 0°, 30°, 60°, 90°); when zoomed, include N/S suffix for instant orientation!
        const txt = zoom > 1.4 && dVal !== 0
          ? `${Math.abs(dVal)}°${dVal > 0 ? 'N' : 'S'}`
          : `${Math.abs(dVal)}°`;
        g.appendChild(svgEl('text', { x: ml - sidePad, y: sy + 5, 'text-anchor': 'end', class: lblCls }, txt));
        g.appendChild(svgEl('text', { x: ml + skyW + sidePad, y: sy + 5, 'text-anchor': 'start', class: lblCls }, txt));
      }
    }
  }

  /** Draw a line segment in world coordinates, cleanly splitting across the 0°/360° SHA wrap boundary. */
  function appendWrappedSegment(parent, x1, y1, x2, y2, cls) {
    const dx = x2 - x1;
    if (Math.abs(dx) <= WORLD_W / 2) {
      parent.appendChild(svgEl('line', { x1: x1.toFixed(2), y1: y1.toFixed(2), x2: x2.toFixed(2), y2: y2.toFixed(2), class: cls }));
      return;
    }
    // Crosses 0° / 360° border: interpolate y at the wrap boundary
    if (x1 > x2) {
      // x1 near 1440 (360°), x2 near 0 (0°)
      const span = (WORLD_W - x1) + x2;
      const t = (WORLD_W - x1) / Math.max(1e-6, span);
      const yCross = y1 + t * (y2 - y1);
      parent.appendChild(svgEl('line', { x1: x1.toFixed(2), y1: y1.toFixed(2), x2: WORLD_W, y2: yCross.toFixed(2), class: cls }));
      parent.appendChild(svgEl('line', { x1: 0, y1: yCross.toFixed(2), x2: x2.toFixed(2), y2: y2.toFixed(2), class: cls }));
    } else {
      // x1 near 0 (0°), x2 near 1440 (360°)
      const span = x1 + (WORLD_W - x2);
      const t = x1 / Math.max(1e-6, span);
      const yCross = y1 + t * (y2 - y1);
      parent.appendChild(svgEl('line', { x1: x1.toFixed(2), y1: y1.toFixed(2), x2: 0, y2: yCross.toFixed(2), class: cls }));
      parent.appendChild(svgEl('line', { x1: WORLD_W, y1: yCross.toFixed(2), x2: x2.toFixed(2), y2: y2.toFixed(2), class: cls }));
    }
  }

  function renderEclipticLayer() {
    const g = $('layer-ecliptic');
    g.innerHTML = '';
    if (!state.showEcliptic || !snapshot) return;

    const curve = Engine.computeEclipticCurve(snapshot.obliquityDeg, getLeftSha(), 2);
    const pts = curve.map((p) => `${offsetToX(p.u).toFixed(2)},${decToY(p.dec).toFixed(2)}`).join(' ');
    g.appendChild(svgEl('polyline', { points: pts, class: 'ecliptic-path' }));

    // Subtle Ecliptic label placed in the open gap below Aquarius (~SHA 18°), rotating cleanly with sky
    const wx = shaToX(18);
    const wy = decToY(M.atan2D(-M.tanD(snapshot.obliquityDeg) * M.sinD(18), 1)) + 13;
    const wrap = svgEl('g', { transform: `translate(${wx.toFixed(1)},${wy.toFixed(1)})` });
    const inner = svgEl('g', { class: 'sym-keep' });
    inner.appendChild(svgEl('text', { x: 0, y: 0, 'text-anchor': 'middle', class: 'ecliptic-lbl' }, 'Ecliptic'));
    wrap.appendChild(inner);
    g.appendChild(wrap);
  }

  function renderMeridianLayer() {
    const g = $('layer-meridian');
    g.innerHTML = '';
    if (!state.showMeridian || !snapshot) return;

    const x = shaToX(snapshot.greenwichMeridianSha);
    g.appendChild(svgEl('line', { x1: x.toFixed(2), y1: 0, x2: x.toFixed(2), y2: WORLD_H, class: 'meridian-line' }));

    const wrap = svgEl('g', { transform: `translate(${x.toFixed(1)},${decToY(82).toFixed(1)})` });
    const inner = svgEl('g', { class: 'sym-keep' });
    const nearRight = x > WORLD_W - 150;
    inner.appendChild(svgEl('text', {
      x: nearRight ? -6 : 6,
      y: 0,
      'text-anchor': nearRight ? 'end' : 'start',
      class: 'meridian-lbl'
    }, `GHA 0° (SHA ${snapshot.greenwichMeridianSha.toFixed(1)}°)`));
    wrap.appendChild(inner);
    g.appendChild(wrap);
  }

  function renderObserverLayer() {
    const g = $('layer-observer');
    g.innerHTML = '';
    if (!state.showObserver || !snapshot || !snapshot.observer) return;

    const obs = snapshot.observer;
    // Draw unbroken horizon curve (Hc = 0°) sampled monotonically from current left-edge SHA
    const curve = Engine.computeHorizonCurve(obs.latDeg, obs.lhaAries, getLeftSha(), 2);
    if (curve.length > 1) {
      const pts = curve.map((p) => `${offsetToX(p.u).toFixed(2)},${decToY(p.dec).toFixed(2)}`).join(' ');
      g.appendChild(svgEl('polyline', { points: pts, class: 'horizon-path' }));
    }

    // Local observer meridian line (passing through Zenith)
    const zx = shaToX(obs.zenithSha);
    const zy = decToY(obs.zenithDec);
    g.appendChild(svgEl('line', {
      x1: zx.toFixed(2), y1: 0, x2: zx.toFixed(2), y2: WORLD_H,
      class: 'horizon-path', opacity: '0.45'
    }));

    // Zenith marker Z
    const zWrap = svgEl('g', { transform: `translate(${zx.toFixed(2)},${zy.toFixed(2)})` });
    const zIn = svgEl('g', { class: 'sym-keep' });
    zIn.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 7, class: 'zenith-mark' }));
    zIn.appendChild(svgEl('line', { x1: -10, y1: 0, x2: 10, y2: 0, class: 'zenith-mark' }));
    zIn.appendChild(svgEl('line', { x1: 0, y1: -10, x2: 0, y2: 10, class: 'zenith-mark' }));
    const zNearRight = zx > WORLD_W - 110;
    zIn.appendChild(svgEl('text', {
      x: zNearRight ? -11 : 11,
      y: -6,
      'text-anchor': zNearRight ? 'end' : 'start',
      class: 'zenith-lbl'
    }, 'ZENITH (Z)'));
    zWrap.appendChild(zIn);
    g.appendChild(zWrap);
  }

  function renderConstellationsLayer() {
    const gLines = $('layer-constellations');
    const gComps = $('layer-companions');
    gLines.innerHTML = '';
    gComps.innerHTML = '';
    if (!state.showConstellations || !snapshot) return;

    // 1. Dashed stick-figure lines & printed uppercase constellation names
    for (const c of Data.CONSTELLATIONS) {
      for (const poly of c.lines) {
        for (let i = 0; i < poly.length - 1; i++) {
          const a = snapshot.nodes[poly[i]];
          const b = snapshot.nodes[poly[i + 1]];
          if (!a || !b) continue;
          appendWrappedSegment(gLines, shaToX(a.sha), decToY(a.dec), shaToX(b.sha), decToY(b.dec), 'const-line');
        }
      }
      if (c.labelPos) {
        const lx = shaToX(c.labelPos[0]);
        const ly = decToY(c.labelPos[1]);
        const wrap = svgEl('g', { transform: `translate(${lx.toFixed(1)},${ly.toFixed(1)})` });
        const inner = svgEl('g', { class: 'sym-keep' });
        inner.appendChild(svgEl('text', { x: 0, y: 0, 'text-anchor': 'middle', class: 'const-name' }, c.name));
        wrap.appendChild(inner);
        gLines.appendChild(wrap);
      }
    }

    // 2. Companion stars (plotted with authentic USNO 1st–5th magnitude glyphs)
    for (const comp of Object.values(snapshot.companions)) {
      const wx = shaToX(comp.sha);
      const wy = decToY(comp.dec);
      const wrap = svgEl('g', { transform: `translate(${wx.toFixed(2)},${wy.toFixed(2)})` });
      const inner = svgEl('g', { class: 'sym-keep' });
      const symId = `#sym-mag${Math.max(1, Math.min(5, comp.tier || 4))}`;
      inner.appendChild(svgEl('use', { href: symId }));
      if (comp.label) {
        inner.appendChild(svgEl('text', {
          x: comp.dx,
          y: comp.dy,
          'text-anchor': comp.anchor || 'start',
          class: 'comp-lbl'
        }, comp.label));
      }
      wrap.appendChild(inner);
      gComps.appendChild(wrap);
    }
  }

  function renderNavStarsLayer() {
    const g = $('layer-stars');
    g.innerHTML = '';
    if (!snapshot) return;

    const layout = Data.NAV_LABEL_LAYOUT || {};
    for (const st of snapshot.stars) {
      const wx = shaToX(st.sha);
      const wy = decToY(st.dec);
      const off = layout[st.no] || [8, 4, 'start'];

      const belowCls = (state.showObserver && st.aboveHorizon === false) ? ' is-below-horizon' : '';
      const node = svgEl('g', {
        class: `nav-star-node${belowCls}`,
        'data-body-id': st.id,
        transform: `translate(${wx.toFixed(2)},${wy.toFixed(2)})`
      });

      const inner = svgEl('g', { class: 'sym-keep' });
      // Invisible generous click target
      inner.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 11, class: 'nav-star-hit' }));
      inner.appendChild(svgEl('use', { href: `#sym-mag${st.magTier}` }));

      const lblText = st.no === 0 ? 'Polaris' : `${st.no} ${st.name}`;
      const lblCls = st.pub249 ? 'nav-star-lbl is-pub249' : 'nav-star-lbl';
      inner.appendChild(svgEl('text', {
        x: off[0],
        y: off[1],
        'text-anchor': off[2],
        class: lblCls
      }, lblText));

      node.appendChild(inner);
      attachBodyInteractions(node, st);
      g.appendChild(node);
    }
  }

  /** Compute collision-avoiding label offsets for the 6 Solar System bodies. */
  function computeSolarSysLabelOffsets(bodies) {
    // Default label placement: slightly right/up of icon
    const placements = bodies.map((b) => ({
      id: b.id,
      x: shaToX(b.sha),
      y: decToY(b.dec),
      dx: b.id === 'sun' ? 14 : b.id === 'moon' ? 14 : 11,
      dy: -10,
      anchor: 'start'
    }));

    // Candidate offsets if two solar-system bodies sit close together (e.g. conjunction / New Moon)
    const candidates = [
      [14, -10, 'start'],
      [14, 14, 'start'],
      [-14, -10, 'end'],
      [-14, 14, 'end'],
      [0, -16, 'middle'],
      [0, 21, 'middle']
    ];

    for (let i = 1; i < placements.length; i++) {
      const cur = placements[i];
      let hasClose = false;
      for (let j = 0; j < i; j++) {
        const prev = placements[j];
        if (Math.hypot(cur.x - prev.x, cur.y - prev.y) < 55) {
          hasClose = true;
          break;
        }
      }
      if (hasClose) {
        // Pick candidate farthest from all prior label centers
        let best = candidates[0];
        let bestMinDist = -1;
        for (const cand of candidates) {
          const lx = cur.x + cand[0];
          const ly = cur.y + cand[1];
          let minD = Infinity;
          for (let j = 0; j < i; j++) {
            const p = placements[j];
            const d = Math.hypot(lx - (p.x + p.dx), ly - (p.y + p.dy));
            if (d < minD) minD = d;
          }
          if (minD > bestMinDist) {
            bestMinDist = minD;
            best = cand;
          }
        }
        cur.dx = best[0];
        cur.dy = best[1];
        cur.anchor = best[2];
      }
    }

    const map = {};
    for (const p of placements) map[p.id] = p;
    return map;
  }

  function renderSolarSystemLayer() {
    const g = $('layer-solarsys');
    g.innerHTML = '';
    if (!state.showSolarSys || !snapshot) return;

    const isNight = state.theme === 'night';
    const allSS = [snapshot.sun, snapshot.moon, ...snapshot.planets];
    const lblMap = computeSolarSysLabelOffsets(allSS);

    // 1. Navigational Planets (drawn first so Sun & Moon sit cleanly on top if near)
    for (const pl of snapshot.planets) {
      const wx = shaToX(pl.sha);
      const wy = decToY(pl.dec);
      const col = isNight ? pl.colorNight : pl.color;
      const off = lblMap[pl.id];

      const node = svgEl('g', {
        class: 'ss-body-node',
        'data-body-id': pl.id,
        transform: `translate(${wx.toFixed(2)},${wy.toFixed(2)})`
      });
      const inner = svgEl('g', { class: 'sym-keep' });
      inner.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 13, class: 'nav-star-hit' }));
      inner.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 8.8, class: 'planet-halo' }));

      if (pl.key === 'saturn') {
        // Distinctive ringed Saturn glyph
        inner.appendChild(svgEl('ellipse', {
          cx: 0, cy: 0, rx: 12.2, ry: 4.1,
          transform: 'rotate(-24)',
          class: 'saturn-ring',
          stroke: col
        }));
      }
      inner.appendChild(svgEl('circle', {
        cx: 0, cy: 0, r: 6.8,
        class: 'planet-disc',
        fill: col,
        stroke: isNight ? '#07101c' : '#ffffff'
      }));
      inner.appendChild(svgEl('text', {
        x: 0, y: 0.4,
        class: 'planet-glyph-txt',
        fill: isNight ? '#07101c' : '#ffffff'
      }, pl.glyph));

      inner.appendChild(svgEl('text', {
        x: off.dx, y: off.dy,
        'text-anchor': off.anchor,
        class: 'ss-lbl-txt',
        fill: col
      }, pl.name));

      node.appendChild(inner);
      attachBodyInteractions(node, pl);
      g.appendChild(node);
    }

    // 2. Sun
    {
      const sun = snapshot.sun;
      const wx = shaToX(sun.sha);
      const wy = decToY(sun.dec);
      const off = lblMap.sun;
      const sunLblCol = isNight ? '#ffd966' : '#9c5900';

      const node = svgEl('g', {
        class: 'ss-body-node',
        'data-body-id': 'sun',
        transform: `translate(${wx.toFixed(2)},${wy.toFixed(2)})`
      });
      const inner = svgEl('g', { class: 'sym-keep' });
      inner.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 16, class: 'nav-star-hit' }));
      inner.appendChild(svgEl('use', { href: '#sym-sun' }));
      inner.appendChild(svgEl('text', {
        x: off.dx, y: off.dy,
        'text-anchor': off.anchor,
        class: 'ss-lbl-txt',
        fill: sunLblCol
      }, 'Sun'));

      node.appendChild(inner);
      attachBodyInteractions(node, sun);
      g.appendChild(node);
    }

    // 3. Moon with exact phase disk oriented toward the Sun via bright-limb P.A. chi!
    {
      const moon = snapshot.moon;
      const wx = shaToX(moon.sha);
      const wy = decToY(moon.dec);
      const off = lblMap.moon;
      const moonLblCol = isNight ? '#e8eef8' : '#183554';
      const r = 9.5;
      const litPath = Engine.buildMoonLitPath(r, moon.phase.phaseAngleDeg);
      const rot = -moon.phase.brightLimbPA; // N=up, E=left => CCW by chi points bright limb straight toward Sun!

      const node = svgEl('g', {
        class: 'ss-body-node',
        'data-body-id': 'moon',
        transform: `translate(${wx.toFixed(2)},${wy.toFixed(2)})`
      });
      const inner = svgEl('g', { class: 'sym-keep' });
      inner.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 16, class: 'nav-star-hit' }));
      inner.appendChild(svgEl('circle', { cx: 0, cy: 0, r: r + 2.4, class: 'planet-halo' }));
      inner.appendChild(svgEl('circle', { cx: 0, cy: 0, r: r, class: 'chart-moon-dark' }));
      if (litPath) {
        const litG = svgEl('g', { transform: `rotate(${rot.toFixed(2)})` });
        litG.appendChild(svgEl('path', { d: litPath, class: 'chart-moon-lit' }));
        inner.appendChild(litG);
      }
      inner.appendChild(svgEl('circle', { cx: 0, cy: 0, r: r, class: 'chart-moon-rim' }));

      const pct = Math.round(moon.phase.illuminatedPct);
      inner.appendChild(svgEl('text', {
        x: off.dx, y: off.dy,
        'text-anchor': off.anchor,
        class: 'ss-lbl-txt',
        fill: moonLblCol
      }, `Moon (${pct}%)`));

      node.appendChild(inner);
      attachBodyInteractions(node, moon);
      g.appendChild(node);
    }
  }

  // ── Pretend Sextant Measurement Engine, SVG Overlay & Panel ────────────────
  function fmtSignedMin(v, dec = 1) {
    if (!Number.isFinite(v)) return '0.0';
    const sign = v < 0 ? '−' : '+';
    return `${sign}${Math.abs(v).toFixed(dec)}`;
  }

  function getSignedObserverCoords() {
    const latSign = state.obsLatHemi === 'S' ? -1 : 1;
    const lonSign = state.obsLonHemi === 'W' ? -1 : 1;
    return {
      latDeg: latSign * Math.abs(state.obsLatDeg),
      lonEastDeg: lonSign * Math.abs(state.obsLonDeg)
    };
  }

  function getSextantSignedIcMin() {
    return (state.sextantCfg.icSign < 0 ? -1 : 1) * Math.abs(state.sextantCfg.icMin || 0);
  }

  function getSextantSignedWeSec() {
    const s = state.sextantCfg;
    const total = Math.abs(s.weM || 0) * 60 + Math.abs(s.weS || 0);
    return (s.weSign < 0 ? -1 : 1) * total;
  }

  function loadSextantCfg() {
    try {
      const raw = localStorage.getItem('celnav_sextant_cfg');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        Object.assign(state.sextantCfg, parsed);
      }
    } catch (_) { /* ignore storage errors */ }
  }

  function saveSextantCfg() {
    try {
      localStorage.setItem('celnav_sextant_cfg', JSON.stringify(state.sextantCfg));
    } catch (_) { /* ignore storage errors */ }
  }

  function syncSextantSettingsInputs() {
    const c = state.sextantCfg;
    $('in-sext-he').value = String(c.heVal);
    $('in-sext-he-unit').value = c.heUnit;
    $('in-sext-ic-sign').value = String(c.icSign < 0 ? -1 : 1);
    $('in-sext-ic').value = Number(c.icMin || 0).toFixed(1);
    $('in-sext-we-sign').value = String(c.weSign < 0 ? -1 : 1);
    $('in-sext-we-m').value = String(Math.round(c.weM || 0));
    $('in-sext-we-s').value = String(Math.round(c.weS || 0));
    $('in-sext-sun-limb').value = c.sunLimb;
    $('in-sext-dist-limb').value = c.moonDistLimb;
    $('in-sext-moon-alt-limb').value = c.moonAltLimb;
    $('in-sext-temp').value = String(c.tempC);
    $('in-sext-press').value = String(c.pressureMb);
  }

  function readSextantSettingsInputs() {
    const c = state.sextantCfg;
    c.heVal = Math.max(0, Math.min(300, parseFloat($('in-sext-he').value) || 0));
    c.heUnit = $('in-sext-he-unit').value === 'm' ? 'm' : 'ft';
    c.icSign = parseInt($('in-sext-ic-sign').value, 10) < 0 ? -1 : 1;
    c.icMin = Math.max(0, Math.min(30, parseFloat($('in-sext-ic').value) || 0));
    c.weSign = parseInt($('in-sext-we-sign').value, 10) < 0 ? -1 : 1;
    c.weM = Math.max(0, Math.min(59, Math.floor(parseFloat($('in-sext-we-m').value) || 0)));
    c.weS = Math.max(0, Math.min(59, Math.floor(parseFloat($('in-sext-we-s').value) || 0)));
    c.sunLimb = $('in-sext-sun-limb').value === 'UL' ? 'UL' : 'LL';
    c.moonDistLimb = $('in-sext-dist-limb').value || 'auto';
    c.moonAltLimb = $('in-sext-moon-alt-limb').value === 'UL' ? 'UL' : 'LL';
    c.tempC = Math.max(-40, Math.min(50, parseFloat($('in-sext-temp').value) || 10));
    c.pressureMb = Math.max(920, Math.min(1060, parseFloat($('in-sext-press').value) || 1010));
    saveSextantCfg();
  }

  function synthesizeBodyAltitude(bodyId) {
    if (!snapshot || !Engine.synthesizeAltitudeSight) return null;
    const { latDeg, lonEastDeg } = getSignedObserverCoords();
    const c = state.sextantCfg;
    return Engine.synthesizeAltitudeSight({
      bodyId,
      utc: snapshot.utc,
      latDeg,
      lonEastDeg,
      heVal: c.heVal,
      heUnit: c.heUnit,
      icMin: getSextantSignedIcMin(),
      watchErrSec: getSextantSignedWeSec(),
      tempC: c.tempC,
      pressureMb: c.pressureMb,
      locationLabel: state.obsLocLabel
    });
  }

  function computeCurrentSunSight() {
    const bodyId = state.sextantCfg.sunLimb === 'UL' ? 'sun-ul' : 'sun-ll';
    return synthesizeBodyAltitude(bodyId);
  }

  function computeCurrentLunarSight() {
    if (!snapshot || !state.lunarTargetId || !Engine.synthesizeLunarDistanceSight) return null;
    const { latDeg, lonEastDeg } = getSignedObserverCoords();
    const c = state.sextantCfg;
    return Engine.synthesizeLunarDistanceSight({
      otherBodyId: state.lunarTargetId,
      utc: snapshot.utc,
      latDeg,
      lonEastDeg,
      heVal: c.heVal,
      heUnit: c.heUnit,
      icMin: getSextantSignedIcMin(),
      instErrMin: 0,
      watchErrSec: getSextantSignedWeSec(),
      moonAltLimb: c.moonAltLimb,
      otherAltLimb: c.sunLimb,
      moonDistLimb: c.moonDistLimb,
      tempC: c.tempC,
      pressureMb: c.pressureMb,
      locationLabel: state.obsLocLabel
    });
  }

  function appendSvgCallout(parent, wx, wy, text, bgCls = '', dyOffset = -14) {
    const padX = 7;
    const estW = Math.max(66, text.length * 6.5 + padX * 2);
    const boxH = 20;
    const wrap = svgEl('g', { transform: `translate(${wx.toFixed(1)},${wy.toFixed(1)})`, 'pointer-events': 'none' });
    const inner = svgEl('g', { class: 'sym-keep' });
    inner.appendChild(svgEl('rect', {
      x: (-estW / 2).toFixed(1),
      y: (dyOffset - boxH / 2).toFixed(1),
      width: estW.toFixed(1),
      height: boxH,
      rx: 4,
      ry: 4,
      class: `sext-callout-bg${bgCls ? ' ' + bgCls : ''}`
    }));
    inner.appendChild(svgEl('text', {
      x: 0,
      y: (dyOffset + 3.8).toFixed(1),
      'text-anchor': 'middle',
      class: 'sext-callout-txt'
    }, text));
    wrap.appendChild(inner);
    parent.appendChild(wrap);
  }

  function renderSextantOverlay() {
    const g = $('layer-sextant');
    if (!g) return;
    g.innerHTML = '';
    if (state.sextantMode === 'off' || !snapshot) return;

    const leftSha = getLeftSha();

    if (state.sextantMode === 'sun') {
      const sun = snapshot.sun;
      const obs = snapshot.observer;
      if (!sun || !obs) return;

      const sight = computeCurrentSunSight();
      const below = sun.hcDeg < 0;
      const arc = Engine.computeVerticalArc(obs.latDeg, obs.lhaAries, sun.znDeg, sun.hcDeg, leftSha, 36);

      // Draw exact vertical altitude circle from horizon footpoint (Hc=0°) up/down to Sun
      for (let i = 0; i < arc.pts.length - 1; i++) {
        const a = arc.pts[i];
        const b = arc.pts[i + 1];
        const x1 = offsetToX(a.u), y1 = decToY(a.dec);
        const x2 = offsetToX(b.u), y2 = decToY(b.dec);
        appendWrappedSegment(g, x1, y1, x2, y2, 'sext-alt-halo');
        appendWrappedSegment(g, x1, y1, x2, y2, below ? 'sext-alt-arc is-below' : 'sext-alt-arc');
      }

      // Altitude graduation ticks along vertical circle
      for (const tk of arc.ticks) {
        const tx = offsetToX(tk.u), ty = decToY(tk.dec);
        const tw = svgEl('g', { transform: `translate(${tx.toFixed(1)},${ty.toFixed(1)})`, 'pointer-events': 'none' });
        const ti = svgEl('g', { class: 'sym-keep' });
        ti.appendChild(svgEl('line', { x1: -4.5, y1: 0, x2: 4.5, y2: 0, class: 'sext-alt-tick' }));
        ti.appendChild(svgEl('text', { x: 7, y: 3, 'text-anchor': 'start', class: 'sext-alt-tick-lbl' }, `${Math.abs(Math.round(tk.altDeg))}°`));
        tw.appendChild(ti);
        g.appendChild(tw);
      }

      // Horizon footpoint marker + Azimuth label
      const fx = offsetToX(arc.foot.u), fy = decToY(arc.foot.dec);
      const fw = svgEl('g', { transform: `translate(${fx.toFixed(1)},${fy.toFixed(1)})`, 'pointer-events': 'none' });
      const fi = svgEl('g', { class: 'sym-keep' });
      fi.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 4.4, class: below ? 'sext-foot-dot is-below' : 'sext-foot-dot' }));
      fi.appendChild(svgEl('text', {
        x: 8, y: below ? -6 : 12,
        'text-anchor': 'start',
        class: 'sext-alt-tick-lbl'
      }, `Horizon · Zn ${Math.round(sun.znDeg)}°`));
      fw.appendChild(fi);
      g.appendChild(fw);

      // Sun highlight ring
      const sx = shaToX(sun.sha), sy = decToY(sun.dec);
      const sw = svgEl('g', { transform: `translate(${sx.toFixed(1)},${sy.toFixed(1)})`, 'pointer-events': 'none' });
      const si = svgEl('g', { class: 'sym-keep' });
      si.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 17, class: 'sext-target-ring is-sun' }));
      sw.appendChild(si);
      g.appendChild(sw);

      // Callout badge at midpoint of vertical altitude drop
      const mx = offsetToX(arc.mid.u), my = decToY(arc.mid.dec);
      const calloutTxt = sight && sight.aboveAppHorizon
        ? `Hs ${M.fmtDM(sight.hsDeg, 1)} · Alt ${sun.hcDeg.toFixed(1)}°`
        : `Below Horizon (${sun.hcDeg.toFixed(1)}°)`;
      appendSvgCallout(g, mx, my, calloutTxt, below ? 'is-below' : '', 0);
      return;
    }

    if (state.sextantMode === 'lunar-pick' || state.sextantMode === 'lunar-ready') {
      const moon = snapshot.moon;
      if (!moon) return;
      const mx = shaToX(moon.sha), my = decToY(moon.dec);

      const mw = svgEl('g', { transform: `translate(${mx.toFixed(1)},${my.toFixed(1)})`, 'pointer-events': 'none' });
      const mi = svgEl('g', { class: 'sym-keep' });
      mi.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 17.5, class: state.sextantMode === 'lunar-pick' ? 'sext-pick-pulse' : 'sext-target-ring' }));
      mw.appendChild(mi);
      g.appendChild(mw);

      if (state.sextantMode === 'lunar-pick') {
        appendSvgCallout(g, mx, my, '☾ Tap 2nd body to measure', 'is-lunar', -26);
        return;
      }

      const target = findBodyById(state.lunarTargetId);
      if (!target) return;

      const lunarSight = computeCurrentLunarSight();
      const gc = Engine.computeGreatCircleArc(moon.sha, moon.dec, target.sha, target.dec, leftSha, 48);
      const warnArc = lunarSight && !lunarSight.bothAboveHorizon;

      for (let i = 0; i < gc.pts.length - 1; i++) {
        const a = gc.pts[i];
        const b = gc.pts[i + 1];
        const x1 = offsetToX(a.u), y1 = decToY(a.dec);
        const x2 = offsetToX(b.u), y2 = decToY(b.dec);
        appendWrappedSegment(g, x1, y1, x2, y2, 'sext-lunar-halo');
        appendWrappedSegment(g, x1, y1, x2, y2, warnArc ? 'sext-lunar-arc is-warn' : 'sext-lunar-arc');
      }

      // Target body highlight ring
      const tx = shaToX(target.sha), ty = decToY(target.dec);
      const tw = svgEl('g', { transform: `translate(${tx.toFixed(1)},${ty.toFixed(1)})`, 'pointer-events': 'none' });
      const ti = svgEl('g', { class: 'sym-keep' });
      ti.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 16, class: 'sext-target-ring' }));
      tw.appendChild(ti);
      g.appendChild(tw);

      // Midpoint distance callout badge
      const midX = offsetToX(gc.mid.u), midY = decToY(gc.mid.dec);
      const limbTag = lunarSight ? (lunarSight.resolvedDistLimb === 'far' ? 'Far' : 'Near') : '';
      const labelTxt = lunarSight
        ? `Ds ${M.fmtDM(Math.max(0, lunarSight.dsDeg), 1)} (${limbTag}) · D ${gc.distDeg.toFixed(1)}°`
        : `D ${M.fmtDM(gc.distDeg, 1)}`;
      appendSvgCallout(g, midX, midY, labelTxt, 'is-lunar', -14);
    }
  }

  function renderSextantPanel() {
    const panel = $('sextant-panel');
    const isSun = state.sextantMode === 'sun';
    const isLunar = state.sextantMode === 'lunar-pick' || state.sextantMode === 'lunar-ready';

    $('btn-center-sun').classList.toggle('is-active', isSun);
    $('btn-center-moon').classList.toggle('is-active', isLunar);
    $('btn-mob-sun').classList.toggle('is-sext-active-sun', isSun);
    $('btn-mob-moon').classList.toggle('is-sext-active-lunar', isLunar);
    $('star-chart-svg').classList.toggle('is-lunar-pick', isLunar);

    if (state.sextantMode === 'off' || !snapshot) {
      panel.hidden = true;
      return;
    }

    panel.hidden = false;
    panel.classList.toggle('is-mode-lunar', isLunar);
    $('mobile-sel-bar').hidden = true;
    $('sextant-settings').hidden = !state.sextantSettingsOpen;
    $('btn-sext-settings').classList.toggle('is-open', state.sextantSettingsOpen);
    $('btn-sext-settings').setAttribute('aria-expanded', String(state.sextantSettingsOpen));

    $('wrap-sext-sun-limb').hidden = !isSun;
    $('wrap-sext-lunar-limb').hidden = !isLunar;
    $('wrap-sext-moon-alt-limb').hidden = !isLunar;

    const badge = $('sext-mode-badge');
    const summary = $('sext-summary-line');
    const metrics = $('sext-metrics');
    const subbar = $('sext-subbar');
    const cta = $('btn-sext-open-lab');

    if (isSun) {
      const sight = computeCurrentSunSight();
      if (!sight) return;
      const w = sight.watch;
      const zdStr = w.zdHours >= 0 ? `+${w.zdHours}` : `${w.zdHours}`;
      badge.textContent = `☉ Sun Sight (${sight.limb})`;
      summary.textContent = `${state.obsLocLabel} · WT ${M.pad2(w.wtH)}:${M.pad2(w.wtM)}:${M.pad2(w.wtS)} (ZD ${zdStr})`;

      cta.href = sight.form104Url;
      cta.textContent = 'Open in Form 104 →';
      cta.hidden = false;

      const hcText = sight.hcDeg >= 0
        ? M.fmtDM(sight.hcDeg, 1)
        : `−${M.fmtDM(Math.abs(sight.hcDeg), 1)}`;

      if (sight.aboveAppHorizon) {
        metrics.innerHTML = `
          <div class="sc-sext-kv is-primary"><span class="sc-sext-k">Expected Sextant Hs</span><span class="sc-sext-v">${M.fmtDM(sight.hsDeg, 1)}</span></div>
          <div class="sc-sext-kv"><span class="sc-sext-k">Apparent Alt Ha</span><span class="sc-sext-v">${M.fmtDM(sight.haDeg, 1)}</span></div>
          <div class="sc-sext-kv"><span class="sc-sext-k">True Alt Hc</span><span class="sc-sext-v">${hcText}</span></div>
          <div class="sc-sext-kv"><span class="sc-sext-k">Azimuth Zn</span><span class="sc-sext-v">${sight.znDeg.toFixed(1)}° T</span></div>
        `;
      } else {
        metrics.innerHTML = `
          <div class="sc-sext-kv is-warn"><span class="sc-sext-k">Sun Below Horizon</span><span class="sc-sext-v">${hcText}</span></div>
          <div class="sc-sext-kv"><span class="sc-sext-k">Azimuth Zn</span><span class="sc-sext-v">${sight.znDeg.toFixed(1)}° T</span></div>
        `;
      }

      const subParts = [];
      if (!sight.aboveAppHorizon) {
        subParts.push(`<span class="sc-sext-warn-pill">Sun is set (${sight.hcDeg.toFixed(1)}°) — step UTC time (+10m / +1h) to daylight for a live sextant reading</span>`);
      } else {
        if (sight.isLowAltitude) {
          subParts.push(`<span class="sc-sext-warn-pill">Low altitude (&lt; 5°): atmospheric refraction is large &amp; sensitive to T/P</span>`);
        }
        const heStr = `${state.sextantCfg.heVal}${state.sextantCfg.heUnit}`;
        subParts.push(`<span class="sc-sext-breakdown">Dip −${sight.dip.dipArcmin.toFixed(1)}′ (${heStr}) · IC ${fmtSignedMin(sight.icMin)}′ · Ref ${fmtSignedMin(sight.refractionMin)}′ · PA ${fmtSignedMin(sight.parallaxMin, 2)}′ · SD ${fmtSignedMin(sight.sdMin)}′</span>`);
      }
      subbar.innerHTML = subParts.join(' ');
      return;
    }

    if (state.sextantMode === 'lunar-pick') {
      badge.textContent = '☾ Lunar Distance';
      summary.textContent = 'Tap/click the Sun, a planet, or any star to measure angular distance from the Moon';
      cta.hidden = true;
      metrics.innerHTML = '';

      const cands = Engine.rankLunarCandidates(snapshot, 5);
      const parts = [];
      if (snapshot.moon && snapshot.observer && !snapshot.moon.aboveHorizon) {
        parts.push(`<span class="sc-sext-warn-pill">Moon currently below horizon (${snapshot.moon.hcDeg.toFixed(1)}°)</span>`);
      }
      if (cands.length) {
        parts.push('<span style="font-weight:700;">Quick picks:</span>');
        for (const c of cands) {
          parts.push(`<button type="button" class="sc-sext-cand-btn" data-lunar-pick="${escHtml(c.id)}">${escHtml(c.glyph)} ${escHtml(c.name)} <small>${c.distDeg.toFixed(0)}° · ${c.rateMinPerHr.toFixed(0)}′/h</small></button>`);
        }
      }
      subbar.innerHTML = parts.join('');
      subbar.querySelectorAll('[data-lunar-pick]').forEach((btn) => {
        btn.addEventListener('click', () => selectLunarCompanion(btn.dataset.lunarPick));
      });
      return;
    }

    // state.sextantMode === 'lunar-ready'
    const target = findBodyById(state.lunarTargetId);
    const lunar = computeCurrentLunarSight();
    if (!target || !lunar) {
      state.sextantMode = 'lunar-pick';
      renderSextantPanel();
      return;
    }

    const w = lunar.watch;
    const limbLabel = lunar.resolvedDistLimb === 'far' ? 'Far Limb' : 'Near Limb';
    badge.textContent = `☾ Moon ↔ ${target.name}`;
    summary.textContent = `${limbLabel} · Watch GMT ${M.pad2(w.watchH)}:${M.pad2(w.watchM)}:${M.pad2(w.watchS)} · ${lunar.rateMinPerHr.toFixed(1)}′/hr`;

    cta.href = lunar.lunarUrl;
    cta.textContent = 'Open in Lunar Lab →';
    cta.hidden = false;

    const fmtAltPair = (hc, hs) => (hc >= 0 && hs >= 0 ? M.fmtDM(hs, 1) : `Set (${hc.toFixed(1)}°)`);
    metrics.innerHTML = `
      <div class="sc-sext-kv is-primary"><span class="sc-sext-k">Expected Sextant Ds (${lunar.resolvedDistLimb === 'far' ? 'Far' : 'Near'})</span><span class="sc-sext-v">${M.fmtDM(Math.max(0, lunar.dsDeg), 1)}</span></div>
      <div class="sc-sext-kv"><span class="sc-sext-k">Apparent Da</span><span class="sc-sext-v">${M.fmtDM(lunar.daDeg, 1)}</span></div>
      <div class="sc-sext-kv"><span class="sc-sext-k">True Cleared D</span><span class="sc-sext-v">${M.fmtDM(lunar.trueDistDeg, 1)}</span></div>
      <div class="sc-sext-kv"><span class="sc-sext-k">Moon Hs (${lunar.moonAltLimb})</span><span class="sc-sext-v">${fmtAltPair(lunar.moonHcDeg, lunar.hsMoonDeg)}</span></div>
      <div class="sc-sext-kv"><span class="sc-sext-k">${escHtml(target.name)} Hs</span><span class="sc-sext-v">${fmtAltPair(lunar.otherHcDeg, lunar.hsOtherDeg)}</span></div>
    `;

    const subParts = [];
    if (!lunar.bothAboveHorizon) {
      const lowList = [];
      if (lunar.moonHcDeg < 0) lowList.push(`Moon (${lunar.moonHcDeg.toFixed(1)}°)`);
      if (lunar.otherHcDeg < 0) lowList.push(`${target.name} (${lunar.otherHcDeg.toFixed(1)}°)`);
      subParts.push(`<span class="sc-sext-warn-pill">Below horizon: ${escHtml(lowList.join(', '))} — step UTC time or use Computed Hc in Lunar Lab</span>`);
    }
    const t6Note = lunar.t6TotalMin >= 0.01 ? ` − T6 Oblique ${lunar.t6TotalMin.toFixed(2)}′` : '';
    const t5Note = lunar.t5SunSD > 0 ? ` + T5 Sun SD ${lunar.t5SunSD.toFixed(2)}′` : '';
    subParts.push(`<span class="sc-sext-breakdown">T4 Moon SD ${lunar.t4.sdAug.toFixed(2)}′${t5Note}${t6Note} · IC ${fmtSignedMin(lunar.icMin)}′ · Dip −${lunar.dip.dipArcmin.toFixed(1)}′ · Tap any other body to re-measure</span>`);
    subbar.innerHTML = subParts.join(' ');
  }

  function closeSextantMode() {
    state.sextantMode = 'off';
    state.lunarTargetId = null;
    state.sextantSettingsOpen = false;
    renderSextantOverlay();
    renderSextantPanel();
  }

  function startSunSightMode() {
    if (!snapshot) return;
    if (state.isMobile && state.mobileDrawerOpen) closeMobileDrawer();
    if (state.sextantMode === 'sun') {
      closeSextantMode();
      return;
    }
    let needsRecompute = false;
    if (!state.showSolarSys) {
      state.showSolarSys = true;
      $('opt-solarsys').checked = true;
      needsRecompute = true;
    }
    if (!state.showObserver) {
      state.showObserver = true;
      $('opt-observer').checked = true;
      $('observer-bar').hidden = false;
      needsRecompute = true;
    }
    state.sextantMode = 'sun';
    state.lunarTargetId = null;
    state.selectedId = 'sun';
    state.activeRegion = null;
    updateRegionHighlight();
    if (needsRecompute) recomputeAndRender();
    else {
      renderSextantOverlay();
      renderSextantPanel();
      renderSelectionReticle();
      renderSolarSystemCards();
      renderInspector();
    }

    if (!state.isMobile) {
      const pEl = $('sextant-panel');
      if (pEl) pEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    // Center on Sun and frame both the Sun and its horizon footpoint cleanly!
    const sun = snapshot.sun;
    const obs = snapshot.observer;
    let targetCenterSha = sun.sha;
    let targetDec = sun.dec;
    let targetZoom = Math.max(1.5, Math.min(2.3, state.cam.zoom));
    if (obs) {
      const arc = Engine.computeVerticalArc(obs.latDeg, obs.lhaAries, sun.znDeg, sun.hcDeg, getLeftSha(), 16);
      const dSha = M.wrap180(arc.foot.sha - sun.sha);
      const spanSha = Math.abs(dSha);
      const spanDec = Math.abs(sun.dec - arc.foot.dec);
      targetCenterSha = M.wrap360(sun.sha + dSha * 0.35);
      targetDec = Math.max(-68, Math.min(68, (sun.dec + arc.foot.dec) / 2));
      const zoomByDec = 115 / Math.max(28, spanDec + 24);
      const zoomBySha = 270 / Math.max(60, spanSha + 40);
      targetZoom = Math.max(1.25, Math.min(2.2, Math.min(zoomByDec, zoomBySha)));
    }
    animateRotateTo(targetCenterSha, targetZoom, targetDec, 340);
  }

  function startLunarSightMode() {
    if (!snapshot) return;
    if (state.isMobile && state.mobileDrawerOpen) closeMobileDrawer();
    if (state.sextantMode === 'lunar-pick' || state.sextantMode === 'lunar-ready') {
      closeSextantMode();
      return;
    }
    let needsRecompute = false;
    if (!state.showSolarSys) {
      state.showSolarSys = true;
      $('opt-solarsys').checked = true;
      needsRecompute = true;
    }
    if (!state.showObserver) {
      state.showObserver = true;
      $('opt-observer').checked = true;
      $('observer-bar').hidden = false;
      needsRecompute = true;
    }
    state.sextantMode = 'lunar-pick';
    state.lunarTargetId = null;
    state.selectedId = 'moon';
    state.activeRegion = null;
    updateRegionHighlight();
    if (needsRecompute) recomputeAndRender();
    else {
      renderSextantOverlay();
      renderSextantPanel();
      renderSelectionReticle();
      renderSolarSystemCards();
      renderInspector();
    }

    if (!state.isMobile) {
      const pEl = $('sextant-panel');
      if (pEl) pEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    // Center on Moon at a wide-enough zoom so nearby stars/Sun/planets are easy to tap
    const targetZoom = Math.max(1.0, Math.min(state.cam.zoom, 1.55));
    animateRotateTo(snapshot.moon.sha, targetZoom, snapshot.moon.dec * 0.45, 340);
  }

  function selectLunarCompanion(bodyId, scrollToChart = false) {
    if (!bodyId || bodyId === 'moon') return;
    state.sextantMode = 'lunar-ready';
    state.lunarTargetId = bodyId;
    state.selectedId = bodyId;
    if (state.isMobile && state.mobileDrawerOpen) closeMobileDrawer();
    renderSextantOverlay();
    renderSextantPanel();
    renderSelectionReticle();
    renderSolarSystemCards();
    renderInspector();
    highlightSelectedTableRow();
    if (scrollToChart && !state.isMobile) {
      const pEl = $('sextant-panel');
      if (pEl) pEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function renderSelectionReticle() {
    const g = $('layer-selection');
    g.innerHTML = '';
    const body = findBodyById(state.selectedId);
    if (!body) return;

    const wx = shaToX(body.sha);
    const wy = decToY(body.dec);
    const wrap = svgEl('g', { transform: `translate(${wx.toFixed(2)},${wy.toFixed(2)})`, 'pointer-events': 'none' });
    const inner = svgEl('g', { class: 'sym-keep' });
    inner.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 15.5, class: 'sel-reticle' }));
    inner.appendChild(svgEl('line', { x1: -21, y1: 0, x2: -16.5, y2: 0, class: 'sel-cross' }));
    inner.appendChild(svgEl('line', { x1: 16.5, y1: 0, x2: 21, y2: 0, class: 'sel-cross' }));
    inner.appendChild(svgEl('line', { x1: 0, y1: -21, x2: 0, y2: -16.5, class: 'sel-cross' }));
    inner.appendChild(svgEl('line', { x1: 0, y1: 16.5, x2: 0, y2: 21, class: 'sel-cross' }));
    wrap.appendChild(inner);
    g.appendChild(wrap);
  }

  // ── Hover Tooltip & Selection Interactions ─────────────────────────────────
  function attachBodyInteractions(node, body) {
    node.addEventListener('pointerenter', (e) => {
      if (activePointers.size > 0) return;
      showTooltip(body, e);
    });
    node.addEventListener('pointermove', (e) => {
      if (activePointers.size > 0) { hideTooltip(); return; }
      positionTooltip(e);
    });
    node.addEventListener('pointerleave', () => hideTooltip());
    node.addEventListener('click', (e) => {
      if (dragMoved) return;
      e.stopPropagation();
      selectBody(body.id, false);
    });
  }

  function showTooltip(body, e) {
    const tt = $('chart-tooltip');
    let title = body.name;
    if (body.kind === 'star') {
      title = body.no === 0 ? `Polaris (${body.bayer})` : `#${body.no} ${body.name} (${body.bayer})`;
    } else if (body.kind === 'planet') {
      title = `${body.glyph} ${body.name}`;
    } else if (body.kind === 'sun') {
      title = `☉ Sun`;
    } else if (body.kind === 'moon') {
      title = `☾ Moon — ${body.phase.phaseName}`;
    }

    const rows = [
      ['SHA', M.fmtDM360(body.sha, 1)],
      ['Dec', M.fmtDM(body.dec, 1, 'N', 'S')],
      ['GHA', M.fmtDM360(body.gha, 1)],
      ['RA', fmtRAShort(body.ra)]
    ];
    if (body.kind === 'star') {
      rows.push(['Mag', body.magLabel + (body.pub249 ? ' · Pub. 249' : '')]);
      rows.push(['Const.', body.constellation]);
    } else if (body.kind === 'moon') {
      rows.push(['Illum.', `${body.phase.illuminatedPct.toFixed(1)}% (age ${body.phase.ageDays.toFixed(1)}d)`]);
      rows.push(['HP / SD', `${body.hp.toFixed(1)}′ / ${body.sd.toFixed(1)}′`]);
    } else if (body.kind === 'sun') {
      rows.push(['SD / R', `${body.sd.toFixed(1)}′ · ${body.distAU.toFixed(4)} AU`]);
    } else if (body.kind === 'planet') {
      rows.push(['Mag', `${body.mag.toFixed(1)} · ${body.elongation.deg.toFixed(0)}° ${body.elongation.side}`]);
      rows.push(['Dist.', `${body.distAU.toFixed(3)} AU (HP ${body.hp.toFixed(2)}′)`]);
    }
    if (state.showObserver && Number.isFinite(body.hcDeg)) {
      rows.push(['Hc / Zn', `${body.hcDeg.toFixed(1)}° / ${M.pad2(Math.round(body.znDeg))}°${body.aboveHorizon ? '' : ' (below)'}`]);
    }

    tt.innerHTML = `
      <div class="sc-tt-title">${escHtml(title)}</div>
      <div class="sc-tt-grid">
        ${rows.map(([k, v]) => `<span class="sc-tt-k">${escHtml(k)}</span><span class="sc-tt-v">${escHtml(v)}</span>`).join('')}
      </div>
    `;
    tt.hidden = false;
    positionTooltip(e);
  }

  function positionTooltip(e) {
    const tt = $('chart-tooltip');
    if (tt.hidden) return;
    const vp = $('chart-viewport').getBoundingClientRect();
    let left = e.clientX - vp.left + 16;
    let top = e.clientY - vp.top + 16;
    const ttW = tt.offsetWidth || 220;
    const ttH = tt.offsetHeight || 120;
    if (left + ttW > vp.width - 10) left = e.clientX - vp.left - ttW - 14;
    if (top + ttH > vp.height - 10) top = e.clientY - vp.top - ttH - 14;
    tt.style.left = `${Math.max(8, left)}px`;
    tt.style.top = `${Math.max(8, top)}px`;
  }

  function hideTooltip() {
    $('chart-tooltip').hidden = true;
  }

  // ── Body Lookup & Companion Panels (Solar System, Inspector, Fig. 4 Table) ─
  function findBodyById(id) {
    if (!snapshot || !id) return null;
    if (id === 'sun') return snapshot.sun;
    if (id === 'moon') return snapshot.moon;
    const pl = snapshot.planets.find((p) => p.id === id);
    if (pl) return pl;
    return snapshot.stars.find((s) => s.id === id) || null;
  }

  function focusBodyOnChart(body, minZoom = 3.0) {
    if (!body) return;
    const targetZoom = Math.max(state.cam.zoom, minZoom);
    const u = shaToOffset(body.sha);
    state.activeRegion = null;
    updateRegionHighlight();
    // If the body sits close to the left/right chart seam, circularly rotate it to center so both sides stay visible!
    if (u < 50 || u > 310) {
      animateRotateTo(body.sha, targetZoom, body.dec, 320);
    } else {
      animateCameraTo(body.sha, body.dec, targetZoom, 320);
    }
  }

  function selectBody(id, shouldPanZoom = false) {
    // When in Moon Lunar Distance mode, clicking/tapping any 2nd body measures Moon <-> body!
    if (state.sextantMode === 'lunar-pick' || state.sextantMode === 'lunar-ready') {
      if (id && id !== 'moon') {
        selectLunarCompanion(id, shouldPanZoom);
        return;
      }
      if (id === 'moon' && state.sextantMode === 'lunar-ready') {
        state.sextantMode = 'lunar-pick';
        state.lunarTargetId = null;
        renderSextantOverlay();
        renderSextantPanel();
        return;
      }
    }

    state.selectedId = id;
    renderSelectionReticle();
    renderSolarSystemCards();
    renderInspector();
    highlightSelectedTableRow();

    if (shouldPanZoom) {
      if (state.isMobile && state.mobileDrawerOpen) closeMobileDrawer();
      focusBodyOnChart(findBodyById(id), 3.0);
    }
    if (state.isMobile && !state.mobileDrawerOpen && state.sextantMode === 'off') {
      showMobileSelectionBar(findBodyById(id));
    }
  }

  function renderSolarSystemCards() {
    const wrap = $('solar-system-cards');
    if (!snapshot) return;

    const u = snapshot.utc;
    const utcStr = `${u.year}-${M.pad2(u.month)}-${M.pad2(u.day)} ${M.pad2(u.h)}:${M.pad2(u.m)}:${M.pad2(u.s)} UTC`;
    $('ss-utc-sub').textContent = utcStr;
    $('ss-aries-pill').innerHTML = `GHA ♈&#xFE0E; = ${M.fmtDM360(snapshot.ghaAries, 1)} · ε = ${snapshot.obliquityDeg.toFixed(3)}°`;
    $('plate-utc-stamp').textContent = utcStr;
    $('plate-aries-stamp').innerHTML = `GHA ♈&#xFE0E; ${M.fmtDM360(snapshot.ghaAries, 1)}`;
    updateMobileHud();

    const cards = [];

    // Sun card
    const sun = snapshot.sun;
    cards.push(`
      <button type="button" class="sc-ss-card sc-ss-card-sun${state.selectedId === 'sun' ? ' is-selected' : ''}" data-pick="sun">
        <div class="sc-ss-top">
          <span class="sc-ss-name">Sun</span>
          <span class="sc-ss-glyph" style="color:#d48c08;">☉</span>
        </div>
        <div class="sc-ss-sub">SD ${sun.sd.toFixed(1)}′ · ${sun.distAU.toFixed(4)} AU</div>
        <div class="sc-ss-coords">
          <div><span>SHA</span> ${M.fmtDM360(sun.sha, 1)}</div>
          <div><span>Dec</span> ${M.fmtDM(sun.dec, 1, 'N', 'S')}</div>
          <div><span>GHA</span> ${M.fmtDM360(sun.gha, 1)}</div>
        </div>
      </button>
    `);

    // Moon card with crisp live phase SVG
    const moon = snapshot.moon;
    cards.push(`
      <button type="button" class="sc-ss-card sc-ss-card-moon${state.selectedId === 'moon' ? ' is-selected' : ''}" data-pick="moon">
        <div class="sc-ss-top">
          <div>
            <div class="sc-ss-name">Moon</div>
            <div class="sc-ss-sub">${escHtml(moon.phase.phaseName)} (${moon.phase.illuminatedPct.toFixed(0)}%)</div>
          </div>
          ${Engine.renderMoonPhaseSvg(moon.phase, 36, 'upright')}
        </div>
        <div class="sc-ss-coords">
          <div><span>SHA</span> ${M.fmtDM360(moon.sha, 1)}</div>
          <div><span>Dec</span> ${M.fmtDM(moon.dec, 1, 'N', 'S')}</div>
          <div><span>HP</span> ${moon.hp.toFixed(1)}′ · Age ${moon.phase.ageDays.toFixed(1)}d</div>
        </div>
      </button>
    `);

    // 4 Navigational Planets
    for (const pl of snapshot.planets) {
      cards.push(`
        <button type="button" class="sc-ss-card sc-ss-card-${pl.key}${state.selectedId === pl.id ? ' is-selected' : ''}" data-pick="${pl.id}">
          <div class="sc-ss-top">
            <span class="sc-ss-name">${escHtml(pl.name)}</span>
            <span class="sc-ss-glyph" style="color:${pl.color};">${pl.glyph}</span>
          </div>
          <div class="sc-ss-sub">Mag ${pl.mag.toFixed(1)} · ${pl.elongation.deg.toFixed(0)}° ${pl.elongation.side} of Sun</div>
          <div class="sc-ss-coords">
            <div><span>SHA</span> ${M.fmtDM360(pl.sha, 1)}</div>
            <div><span>Dec</span> ${M.fmtDM(pl.dec, 1, 'N', 'S')}</div>
            <div><span>GHA</span> ${M.fmtDM360(pl.gha, 1)}</div>
          </div>
        </button>
      `);
    }

    wrap.innerHTML = cards.join('');
    wrap.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => selectBody(btn.dataset.pick, true));
    });
  }

  function renderInspector() {
    const box = $('body-inspector');
    const body = findBodyById(state.selectedId) || (snapshot && snapshot.moon);
    if (!body) {
      box.innerHTML = '<p class="sc-panel-desc">Select any star or solar system body to inspect.</p>';
      return;
    }

    let iconHtml = '';
    let title = body.name;
    let subtitle = '';
    const pills = [];
    const dl = [];
    let note = '';

    if (body.kind === 'moon') {
      iconHtml = Engine.renderMoonPhaseSvg(body.phase, 46, 'upright');
      title = 'Moon';
      subtitle = `${body.phase.phaseName} · ${body.phase.illuminatedPct.toFixed(1)}% illuminated`;
      pills.push(`<span class="sc-pill sc-pill-sky">Age ${body.phase.ageDays.toFixed(1)} / 29.5 d</span>`);
      pills.push(`<span class="sc-pill sc-pill-pub">Elong. ${body.phase.elongationDeg.toFixed(1)}°</span>`);
      dl.push(
        ['Sidereal Hour Angle (SHA)', M.fmtDM360(body.sha, 1)],
        ['Right Ascension (RA)', fmtRA(body.ra)],
        ['Declination (Dec)', M.fmtDM(body.dec, 1, 'N', 'S')],
        ['Greenwich Hour Angle (GHA)', M.fmtDM360(body.gha, 1)],
        ['Horizontal Parallax (HP)', `${body.hp.toFixed(2)}′`],
        ['Semi-Diameter (SD)', `${body.sd.toFixed(2)}′`],
        ['Distance (Geocentric)', `${Math.round(body.distKm).toLocaleString()} km`],
        ['Bright-Limb P.A. (χ)', `${body.phase.brightLimbPA.toFixed(1)}° (E of N)`]
      );
      note = 'On the star chart, the Moon disk is rotated by the exact Meeus Ch. 48 bright-limb position angle χ so its illuminated limb faces directly toward the Sun along the ecliptic.';
    } else if (body.kind === 'sun') {
      iconHtml = '<span style="color:#d48c08;font-size:1.85rem;">☉</span>';
      title = 'Sun';
      subtitle = `Apparent Ecliptic Longitude λ = ${body.lambda.toFixed(2)}°`;
      pills.push(`<span class="sc-pill sc-pill-pub">Mag −26.7</span>`);
      pills.push(`<span class="sc-pill sc-pill-sky">SD ${body.sd.toFixed(2)}′</span>`);
      dl.push(
        ['Sidereal Hour Angle (SHA)', M.fmtDM360(body.sha, 1)],
        ['Right Ascension (RA)', fmtRA(body.ra)],
        ['Declination (Dec)', M.fmtDM(body.dec, 1, 'N', 'S')],
        ['Greenwich Hour Angle (GHA)', M.fmtDM360(body.gha, 1)],
        ['Semi-Diameter (SD)', `${body.sd.toFixed(2)}′`],
        ['Horizontal Parallax (HP)', `${body.hp.toFixed(3)}′`],
        ['Earth–Sun Radius (R)', `${body.distAU.toFixed(5)} AU`],
        ['True Obliquity (ε)', `${snapshot.obliquityDeg.toFixed(4)}°`]
      );
      note = 'The Sun always rides directly along the dashed ecliptic curve, crossing SHA 0°/360° at the Vernal Equinox, SHA 270° (+23.4°) at Summer Solstice, SHA 180° at Autumnal Equinox, and SHA 90° (−23.4°) at Winter Solstice.';
    } else if (body.kind === 'planet') {
      iconHtml = `<span style="color:${body.color};font-size:1.75rem;font-weight:700;">${body.glyph}</span>`;
      title = body.name;
      subtitle = `Navigational Planet · ${body.elongation.visibility}`;
      pills.push(`<span class="sc-pill sc-pill-pub">Mag ${body.mag.toFixed(1)}</span>`);
      pills.push(`<span class="sc-pill sc-pill-sky">Elong. ${body.elongation.deg.toFixed(1)}° ${body.elongation.side}</span>`);
      dl.push(
        ['Sidereal Hour Angle (SHA)', M.fmtDM360(body.sha, 1)],
        ['Right Ascension (RA)', fmtRA(body.ra)],
        ['Declination (Dec)', M.fmtDM(body.dec, 1, 'N', 'S')],
        ['Greenwich Hour Angle (GHA)', M.fmtDM360(body.gha, 1)],
        ['Geocentric Distance (Δ)', `${body.distAU.toFixed(4)} AU`],
        ['Heliocentric Distance (r)', `${body.helioAU.toFixed(4)} AU`],
        ['Horizontal Parallax (HP)', `${body.hp.toFixed(2)}′`],
        ['Disk Illumination', `${body.illuminatedPct.toFixed(1)}% (i = ${body.phaseAngle.toFixed(1)}°)`]
      );
      note = 'Computed with JPL Standish (1800–2050) orbital elements, Earth–Moon barycenter correction, 2-step light-time iteration, Jupiter–Saturn 5:2 mutual perturbations, precession, nutation, and aberration.';
    } else if (body.kind === 'star') {
      iconHtml = `<span style="color:#102437;font-size:1.6rem;">★</span>`;
      title = body.no === 0 ? 'Polaris' : `#${body.no} ${body.name}`;
      subtitle = `${body.bayer} · ${body.constellation}`;
      pills.push(`<span class="sc-pill sc-pill-sky">Mag ${escHtml(body.magLabel)}</span>`);
      if (body.pub249) {
        pills.push('<span class="sc-pill sc-pill-pub">Pub. 249 Vol. 1 (Underlined)</span>');
      } else if (body.no === 0) {
        pills.push('<span class="sc-pill sc-pill-pub">North Pole Star</span>');
      } else {
        pills.push('<span class="sc-pill sc-pill-sky">Nautical Almanac Selected Star</span>');
      }
      dl.push(
        ['Almanac Number', body.no === 0 ? 'Polaris (Unnumbered)' : `#${body.no} of 57`],
        ['Sidereal Hour Angle (SHA)', M.fmtDM360(body.sha, 1)],
        ['Right Ascension (RA)', fmtRA(body.ra)],
        ['Declination (Dec)', M.fmtDM(body.dec, 1, 'N', 'S')],
        ['Greenwich Hour Angle (GHA)', M.fmtDM360(body.gha, 1)],
        ['GHA ♈︎ + SHA Check', `${M.fmtDM360(snapshot.ghaAries, 1)} + ${M.fmtDM360(body.sha, 1)}`],
        ['Proper Motion (μα*, μδ)', `${body.star.pmRaMas.toFixed(1)}, ${body.star.pmDecMas.toFixed(1)} mas/yr`]
      );
      note = 'Apparent coordinates include proper motion from J2000.0, rigorous IAU 1976 precession (ζ, z, θ), nutation, and annual aberration — matching Form 104 and Lunar Distance.';
    }

    let sextLinkHtml = '';
    if (state.showObserver && Number.isFinite(body.hcDeg)) {
      pills.push(
        body.aboveHorizon
          ? `<span class="sc-pill sc-pill-vis">Above Horizon · Hc ${body.hcDeg.toFixed(1)}°</span>`
          : `<span class="sc-pill sc-pill-low">Below Horizon · Hc ${body.hcDeg.toFixed(1)}°</span>`
      );
      dl.push(
        ['Local Hour Angle (LHA)', M.fmtDM360(body.lha, 1)],
        ['Computed Altitude (Hc)', `${body.hcDeg.toFixed(1)}° (${body.aboveHorizon ? 'Visible' : 'Set'})`],
        ['True Azimuth (Zn)', `${body.znDeg.toFixed(1)}° T`]
      );
      const f104BodyId = body.kind === 'sun'
        ? (state.sextantCfg.sunLimb === 'UL' ? 'sun-ul' : 'sun-ll')
        : body.kind === 'moon'
          ? (state.sextantCfg.moonAltLimb === 'UL' ? 'moon-ul' : 'moon-ll')
          : body.id;
      const synth = synthesizeBodyAltitude(f104BodyId);
      if (synth && synth.aboveAppHorizon) {
        dl.push(
          ['Apparent Altitude (Ha)', M.fmtDM(synth.haDeg, 1)],
          ['Expected Sextant (Hs)', M.fmtDM(synth.hsDeg, 1)]
        );
        sextLinkHtml = `<div style="margin-top:0.55rem;"><a class="sc-sext-btn sc-sext-btn-cta" href="${escHtml(synth.form104Url)}">Open ${escHtml(body.name)} Sight in Form 104 →</a></div>`;
      }
    }

    box.innerHTML = `
      <div class="sc-insp-header">
        <div class="sc-insp-icon">${iconHtml}</div>
        <div>
          <h4 class="sc-insp-title">${escHtml(title)}</h4>
          <p class="sc-insp-sub">${escHtml(subtitle)}</p>
        </div>
      </div>
      <div class="sc-insp-pills">${pills.join('')}</div>
      <dl class="sc-insp-dl">
        ${dl.map(([k, v]) => `<dt>${k}</dt><dd>${escHtml(v)}</dd>`).join('')}
      </dl>
      ${sextLinkHtml}
      <p class="sc-insp-note">${note}</p>
    `;
  }

  function renderStarIndexTable() {
    const tbody = $('star-index-tbody');
    if (!snapshot) return;

    // Show/hide observer column header
    document.querySelectorAll('#star-index-table .obs-col').forEach((el) => {
      el.hidden = !state.showObserver;
    });

    const q = state.searchQuery.trim().toLowerCase();
    let list = snapshot.stars.slice();

    if (state.starFilter === 'pub249') list = list.filter((s) => s.pub249);
    else if (state.starFilter === 'mag1') list = list.filter((s) => s.mag < 1.5);
    else if (state.starFilter === 'north') list = list.filter((s) => s.dec >= 0);
    else if (state.starFilter === 'south') list = list.filter((s) => s.dec < 0);

    if (q) {
      list = list.filter((s) =>
        s.name.toLowerCase().includes(q)
        || s.bayer.toLowerCase().includes(q)
        || s.constellation.toLowerCase().includes(q)
        || String(s.no) === q
      );
    }

    const sortMode = state.starSort;
    list.sort((a, b) => {
      if (sortMode === 'name') return a.name.localeCompare(b.name);
      if (sortMode === 'mag') return a.mag - b.mag;
      if (sortMode === 'sha') return a.sha - b.sha;
      if (sortMode === 'dec') return b.dec - a.dec;
      // Default 'no': 1..57 then Polaris (0) at end
      return (a.no === 0 ? 99 : a.no) - (b.no === 0 ? 99 : b.no);
    });

    const rowsHtml = list.map((s) => {
      const selCls = s.id === state.selectedId ? ' class="is-selected"' : '';
      const nameHtml = s.pub249
        ? `<span class="sc-star-name-pub">${escHtml(s.name)}</span>`
        : escHtml(s.name);
      const obsCell = state.showObserver
        ? `<td class="num-col obs-col">${Number.isFinite(s.hcDeg) ? `${s.hcDeg.toFixed(1)}° / ${String(Math.round(s.znDeg)).padStart(3, '0')}°` : '—'}</td>`
        : '';
      return `
        <tr data-star-id="${escHtml(s.id)}"${selCls}>
          <td class="num-col">${s.no === 0 ? '—' : s.no}</td>
          <td>${nameHtml}</td>
          <td>${escHtml(s.bayer)}</td>
          <td>${escHtml(s.constellation)}</td>
          <td class="num-col">${escHtml(s.magLabel)}</td>
          <td class="num-col">${M.fmtDM360(s.sha, 1)}</td>
          <td class="num-col">${fmtRAShort(s.ra)}</td>
          <td class="num-col">${M.fmtDM(s.dec, 1, 'N', 'S')}</td>
          <td class="num-col">${M.fmtDM360(s.gha, 1)}</td>
          ${obsCell}
        </tr>
      `;
    }).join('');

    tbody.innerHTML = rowsHtml || '<tr><td colspan="10" style="text-align:center;padding:1rem;color:#555;">No matching navigational stars.</td></tr>';
    tbody.querySelectorAll('tr[data-star-id]').forEach((tr) => {
      tr.addEventListener('click', () => selectBody(tr.dataset.starId, true));
    });
  }

  function highlightSelectedTableRow() {
    document.querySelectorAll('#star-index-tbody tr').forEach((tr) => {
      tr.classList.toggle('is-selected', tr.dataset.starId === state.selectedId);
    });
  }

  // ── Master Recompute & Render Pipeline ─────────────────────────────────────
  function recomputeAndRender() {
    const u = parseUTCInputs();
    let observer = null;
    if (state.showObserver) {
      const latSign = state.obsLatHemi === 'S' ? -1 : 1;
      const lonSign = state.obsLonHemi === 'W' ? -1 : 1;
      observer = {
        latDeg: latSign * Math.abs(state.obsLatDeg),
        lonEastDeg: lonSign * Math.abs(state.obsLonDeg)
      };
    }

    snapshot = Engine.computeSkySnapshot(u.year, u.month, u.day, u.h, u.m, u.s, observer);

    if (observer && snapshot.observer) {
      $('obs-readout').innerHTML = `LHA ♈&#xFE0E; = ${M.fmtDM360(snapshot.observer.lhaAries, 1)} · Zenith SHA ${snapshot.observer.zenithSha.toFixed(1)}°, Dec ${M.fmtDM(snapshot.observer.zenithDec, 1, 'N', 'S')}`;
    }

    updateRotationUI();
    renderSkyLayers();
    renderSextantPanel();
    renderSolarSystemCards();
    renderInspector();
    renderStarIndexTable();
  }

  // ── UI Builders (Presets & Region Buttons) ─────────────────────────────────
  function renderPresetButtons() {
    const wrap = $('preset-buttons');
    wrap.innerHTML = EPOCH_PRESETS.map((p) =>
      `<button type="button" class="preset-btn${state.presetId === p.id ? ' active' : ''}" data-preset="${p.id}">${escHtml(p.label)}</button>`
    ).join('');
    wrap.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => loadEpochPreset(btn.dataset.preset));
    });
  }

  function updatePresetHighlight() {
    document.querySelectorAll('#preset-buttons .preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === state.presetId);
    });
  }

  function loadEpochPreset(presetId) {
    stopAnimation();
    const p = EPOCH_PRESETS.find((x) => x.id === presetId) || EPOCH_PRESETS[0];
    state.presetId = p.id;
    updatePresetHighlight();
    if (p.now) {
      setUTCFromDateObj(new Date());
      state.selectedId = 'moon';
    } else {
      state.utcDate = p.date;
      state.utcTime = p.time;
      $('in-date').value = p.date;
      $('in-time').value = p.time;
      if (p.select) state.selectedId = p.select;
    }
    recomputeAndRender();
  }

  function renderRegionButtons() {
    const wrap = $('region-pills');
    const items = Data.REGION_PRESETS.map((r) =>
      `<button type="button" class="sc-region-btn${state.activeRegion === r.id ? ' active' : ''}" data-region="${r.id}">${escHtml(r.label)}</button>`
    );
    wrap.innerHTML = items.join('');

    wrap.querySelectorAll('[data-region]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const reg = Data.REGION_PRESETS.find((r) => r.id === btn.dataset.region);
        if (!reg) return;
        state.activeRegion = reg.id;
        updateRegionHighlight();
        if (state.isMobile && state.mobileDrawerOpen) closeMobileDrawer();
        if (reg.id === 'full') {
          animateCameraTo(state.centerSha, 0, 1.0);
        } else {
          const u = shaToOffset(reg.shaCenter);
          if (u < 55 || u > 305) {
            animateRotateTo(reg.shaCenter, reg.zoom, reg.decCenter, 340);
          } else {
            animateCameraTo(reg.shaCenter, reg.decCenter, reg.zoom, 340);
          }
        }
      });
    });
  }

  function updateRegionHighlight() {
    document.querySelectorAll('#region-pills [data-region]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.region === state.activeRegion);
    });
  }

  // ── Animation (Play / Pause) ───────────────────────────────────────────────
  function stopAnimation() {
    if (state.playTimer) {
      clearInterval(state.playTimer);
      state.playTimer = null;
    }
    state.isPlaying = false;
    const btn = $('btn-play');
    btn.classList.remove('is-playing');
    btn.textContent = '▶ Play';
  }

  function toggleAnimation() {
    if (state.isPlaying) {
      stopAnimation();
      return;
    }
    state.isPlaying = true;
    const btn = $('btn-play');
    btn.classList.add('is-playing');
    btn.textContent = '⏸ Pause';
    state.playTimer = setInterval(() => {
      stepUTCMinutes(state.playStepMin);
    }, 350);
  }

  // ── Pan, Zoom & Pointer Event Binding ──────────────────────────────────────
  function bindChartInteractions() {
    const svg = $('star-chart-svg');

    // Mouse-wheel zoom centered on cursor
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      hideTooltip();
      const pt = clientToSvg(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.22 : 1 / 1.22;
      zoomAroundPoint(factor, pt.x, pt.y);
    }, { passive: false });

    // Double-click to zoom in smoothly on clicked spot (Shift+dblclick to zoom out)
    svg.addEventListener('dblclick', (e) => {
      const pt = clientToSvg(e.clientX, e.clientY);
      if (pt.x < viewFrame.ml || pt.x > viewFrame.ml + viewFrame.skyW || pt.y < viewFrame.mt || pt.y > viewFrame.mt + viewFrame.skyH) return;
      const w = screenToWorld(pt.x, pt.y);
      const targetZoom = e.shiftKey
        ? Math.max(MIN_ZOOM, state.cam.zoom / 2)
        : Math.min(MAX_ZOOM, state.cam.zoom * 2);
      state.activeRegion = targetZoom <= 1.01 ? 'full' : null;
      updateRegionHighlight();
      animateCameraTo(xToSha(w.x), yToDec(w.y), targetZoom, 260);
    });

    // Unified Pointer Events for click-drag pan + two-finger pinch-zoom.
    // Note: Defer setPointerCapture until actual drag (>5 SVG units) or 2-finger pinch
    // so normal mouse clicks on star/Sun/Moon/planet nodes fire their click handlers reliably!
    svg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (animRafId) { cancelAnimationFrame(animRafId); animRafId = null; }
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1) {
        dragMoved = false;
        dragCapturedId = null;
        dragStartScreen = clientToSvg(e.clientX, e.clientY);
        dragStartCam = { ...state.cam };
        dragStartCenterSha = state.centerSha;
      } else if (activePointers.size === 2) {
        dragMoved = true;
        hideTooltip();
        try {
          svg.setPointerCapture(e.pointerId);
          dragCapturedId = e.pointerId;
        } catch (_) {}
        const [p1, p2] = Array.from(activePointers.values());
        pinchStartDist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        pinchStartZoom = state.cam.zoom;
        const midSvg = clientToSvg((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
        pinchAnchorWorld = screenToWorld(midSvg.x, midSvg.y);
      }
    });

    svg.addEventListener('pointermove', (e) => {
      const curSvg = clientToSvg(e.clientX, e.clientY);

      // Update live cursor SHA / RA / Dec HUD whenever pointer is inside sky box
      if (curSvg.x >= viewFrame.ml && curSvg.x <= viewFrame.ml + viewFrame.skyW && curSvg.y >= viewFrame.mt && curSvg.y <= viewFrame.mt + viewFrame.skyH) {
        const w = screenToWorld(curSvg.x, curSvg.y);
        const sha = xToSha(Math.max(0, Math.min(WORLD_W, w.x)));
        const dec = Math.max(-90, Math.min(90, yToDec(w.y)));
        const ra = M.wrap360(360 - sha);
        const decStr = `${Math.abs(dec).toFixed(1)}° ${dec >= 0 ? 'N' : 'S'}`;
        $('cursor-coords').textContent = `SHA ${sha.toFixed(1)}° · RA ${fmtRAShort(ra)} · Dec ${decStr}`;
      }

      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1 && dragStartScreen && dragStartCam) {
        const dxSvg = curSvg.x - dragStartScreen.x;
        const dySvg = curSvg.y - dragStartScreen.y;
        if (!dragMoved && Math.hypot(dxSvg, dySvg) > 5) {
          dragMoved = true;
          hideTooltip();
          svg.classList.add('is-dragging');
          try {
            svg.setPointerCapture(e.pointerId);
            dragCapturedId = e.pointerId;
          } catch (_) {}
        }
        if (dragMoved) {
          const rawCx = dragStartCam.cx - dxSvg / dragStartCam.zoom;
          const rawCy = dragStartCam.cy - dySvg / dragStartCam.zoom;
          const halfW = Math.min(WORLD_W / 2, viewFrame.skyW / (2 * state.cam.zoom));
          const clampedCx = Math.max(halfW, Math.min(WORLD_W - halfW, rawCx));
          const excessX = rawCx - clampedCx;

          state.cam.cx = clampedCx;
          state.cam.cy = rawCy;
          state.activeRegion = null;
          updateRegionHighlight();

          if (Math.abs(excessX) > 0.01) {
            // Circularly rotate sky horizontally when dragging at 1× or past left/right edge!
            state.centerSha = M.wrap360(dragStartCenterSha + excessX / PX_PER_SHA);
            dragStartScreen.x = curSvg.x;
            dragStartCam.cx = clampedCx;
            dragStartCenterSha = state.centerSha;
            updateRotationUI();
            if (!rotDragRafId) {
              rotDragRafId = requestAnimationFrame(() => {
                rotDragRafId = null;
                renderSkyLayers();
              });
            }
          } else {
            applyCameraTransform();
          }
        }
      } else if (activePointers.size === 2 && pinchAnchorWorld) {
        const [p1, p2] = Array.from(activePointers.values());
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        const midSvg = clientToSvg((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
        const vx = midSvg.x - viewFrame.svgW / 2;
        const vy = midSvg.y - viewFrame.svgH / 2;
        const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinchStartZoom * (dist / pinchStartDist)));
        const newFrame = computeFrameForZoom(newZoom);
        const sxNew = newFrame.svgW / 2 + vx;
        const syNew = newFrame.svgH / 2 + vy;
        state.cam.zoom = newZoom;
        state.cam.cx = pinchAnchorWorld.x - (sxNew - newFrame.ml - newFrame.skyW / 2) / newZoom;
        state.cam.cy = pinchAnchorWorld.y - (syNew - newFrame.mt - newFrame.skyH / 2) / newZoom;
        state.activeRegion = newZoom <= 1.01 ? 'full' : null;
        updateRegionHighlight();
        applyCameraTransform();
      }
    });

    const endPointer = (e) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.delete(e.pointerId);
      if (dragCapturedId === e.pointerId) {
        try { svg.releasePointerCapture(e.pointerId); } catch (_) {}
        dragCapturedId = null;
      }
      if (activePointers.size === 0) {
        svg.classList.remove('is-dragging');
        dragStartScreen = null;
        dragStartCam = null;
        pinchAnchorWorld = null;
        setTimeout(() => { dragMoved = false; }, 0);
      } else if (activePointers.size === 1) {
        // Transition cleanly from pinch back to 1-finger pan
        const [rem] = Array.from(activePointers.values());
        dragStartScreen = clientToSvg(rem.x, rem.y);
        dragStartCam = { ...state.cam };
        dragStartCenterSha = state.centerSha;
      }
    };
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);
  }

  // ── System Theme (Auto prefers-color-scheme | USNO Paper | Night Sky) ──────
  const prefersDarkMql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function resolveTheme(pref) {
    if (pref === 'auto') {
      return (prefersDarkMql && prefersDarkMql.matches) ? 'night' : 'paper';
    }
    return pref === 'night' ? 'night' : 'paper';
  }

  function applyTheme(pref) {
    state.themePref = pref;
    const resolved = resolveTheme(pref);
    state.theme = resolved;

    $('chart-plate').classList.toggle('theme-paper', resolved === 'paper');
    $('chart-plate').classList.toggle('theme-night', resolved === 'night');
    document.body.classList.toggle('is-theme-night', resolved === 'night');

    const metaTheme = $('meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', resolved === 'night' ? '#0a1421' : '#fdfcf8');

    $('theme-auto').classList.toggle('active', pref === 'auto');
    $('theme-paper').classList.toggle('active', pref === 'paper');
    $('theme-night').classList.toggle('active', pref === 'night');

    if (snapshot) renderSolarSystemLayer();
  }

  // ── Mobile Device Detection, Landscape Stage & Hamburger Drawer ────────────
  function detectMobileDevice() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mobile') === '1') return true;
      if (params.get('mobile') === '0') return false;
    } catch (_) { /* ignore */ }
    if (state.mobileOverride !== null) return state.mobileOverride;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const shortSide = Math.min(window.innerWidth, window.innerHeight);
    const longSide = Math.max(window.innerWidth, window.innerHeight);
    const uaMobile = /Android|iPhone|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
    return (uaMobile && shortSide <= 620) || (coarse && shortSide <= 540 && longSide <= 1024) || shortSide <= 500;
  }

  function dockControlsForMode(toMobile) {
    if (toMobile) {
      $('mob-pane-time').append($('dock-datetime'), $('dock-presets'));
      $('mob-pane-sky').append($('observer-bar'), $('dock-layers'), $('dock-rotate'), $('region-pills'), $('dock-theme'));
      $('mob-pane-bodies').append($('dock-inspector'), $('dock-solarsys'), $('dock-index'));
    } else {
      const header = document.querySelector('.app-header');
      if (header) header.append($('dock-presets'));
      $('desktop-ctrl-inner').append($('dock-datetime'), $('dock-layers'), $('dock-theme'));
      $('desktop-ribbon').append($('observer-bar'));
      $('desktop-zoom-group').append($('region-pills'));
      $('desktop-toolbar').append($('dock-rotate'));
      $('desktop-main').insertBefore($('dock-solarsys'), $('desktop-lower-grid'));
      $('desktop-lower-grid').append($('dock-inspector'), $('dock-index'));
    }
    $('observer-bar').hidden = !state.showObserver;
  }

  function syncLayoutMode() {
    const shouldMobile = detectMobileDevice();
    const isPortrait = window.innerHeight > window.innerWidth;
    const modeChanged = shouldMobile !== state.isMobile;

    state.isMobile = shouldMobile;
    document.body.classList.toggle('is-mobile', shouldMobile);
    document.body.classList.toggle('is-mobile-portrait', shouldMobile && isPortrait);
    document.body.classList.toggle('is-mobile-landscape', shouldMobile && !isPortrait);
    $('btn-return-mobile').hidden = !(state.mobileOverride === false);

    if (modeChanged) {
      dockControlsForMode(shouldMobile);
      if (!shouldMobile) {
        closeMobileDrawer();
        $('mobile-sel-bar').hidden = true;
      }
    }

    applyFontScale();
    updateMobileHud();
    lastFrameKey = '';
    if (snapshot) {
      applyCameraTransform();
      requestAnimationFrame(() => {
        if (snapshot) applyCameraTransform();
      });
    }
  }

  function switchMobileTab(tabName) {
    state.mobileTab = tabName;
    document.querySelectorAll('.mob-tab-btn').forEach((btn) => {
      const active = btn.dataset.mobTab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    $('mob-pane-time').hidden = tabName !== 'time';
    $('mob-pane-sky').hidden = tabName !== 'sky';
    $('mob-pane-bodies').hidden = tabName !== 'bodies';
  }

  function openMobileDrawer(tabName = null) {
    if (tabName) switchMobileTab(tabName);
    state.mobileDrawerOpen = true;
    $('mobile-drawer').classList.add('is-open');
    $('mobile-drawer').setAttribute('aria-hidden', 'false');
    $('mobile-drawer-backdrop').hidden = false;
    $('btn-mobile-menu').setAttribute('aria-expanded', 'true');
  }

  function closeMobileDrawer() {
    state.mobileDrawerOpen = false;
    $('mobile-drawer').classList.remove('is-open');
    $('mobile-drawer').setAttribute('aria-hidden', 'true');
    $('mobile-drawer-backdrop').hidden = true;
    $('btn-mobile-menu').setAttribute('aria-expanded', 'false');
  }

  function updateMobileHud() {
    const pill = $('mobile-hud-pill');
    if (!pill || !snapshot) return;
    const u = snapshot.utc;
    const utcCompact = `${u.year}-${M.pad2(u.month)}-${M.pad2(u.day)} ${M.pad2(u.h)}:${M.pad2(u.m)} UTC`;
    pill.innerHTML = `${utcCompact} · GHA ♈&#xFE0E; ${M.fmtDM360(snapshot.ghaAries, 0)} · ${state.cam.zoom.toFixed(1)}×`;
  }

  function showMobileSelectionBar(body) {
    const bar = $('mobile-sel-bar');
    if (!bar || !body) return;
    let label = body.name;
    if (body.kind === 'star') label = body.no === 0 ? 'Polaris' : `#${body.no} ${body.name}`;
    else if (body.kind === 'moon') label = `Moon (${Math.round(body.phase.illuminatedPct)}% ${body.phase.phaseName})`;
    const parts = [
      label,
      `SHA ${M.fmtDM360(body.sha, 1)}`,
      `Dec ${M.fmtDM(body.dec, 1, 'N', 'S')}`
    ];
    if (state.showObserver && Number.isFinite(body.hcDeg)) {
      parts.push(`Hc ${body.hcDeg.toFixed(1)}°`);
    }
    $('mobile-sel-text').textContent = parts.join(' · ');
    bar.hidden = false;
  }

  function toggleMobileFullscreen() {
    const doc = document;
    const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (!fsEl) {
      const req = doc.documentElement.requestFullscreen || doc.documentElement.webkitRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(doc.documentElement)).then(() => {
          if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(() => {});
          }
        }).catch(() => {});
      }
    } else {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(doc)).catch(() => {});
    }
  }

  // ── Bind All Controls ──────────────────────────────────────────────────────
  function bindControls() {
    $('in-date').addEventListener('change', () => {
      stopAnimation();
      state.utcDate = $('in-date').value;
      state.presetId = null;
      updatePresetHighlight();
      recomputeAndRender();
    });
    $('in-time').addEventListener('change', () => {
      stopAnimation();
      state.utcTime = $('in-time').value;
      state.presetId = null;
      updatePresetHighlight();
      recomputeAndRender();
    });
    $('btn-now').addEventListener('click', () => loadEpochPreset('now'));

    document.querySelectorAll('[data-step-min]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopAnimation();
        stepUTCMinutes(Number(btn.dataset.stepMin));
      });
    });

    $('btn-play').addEventListener('click', toggleAnimation);
    $('sel-play-rate').addEventListener('change', (e) => {
      state.playStepMin = Number(e.target.value) || 1440;
    });

    // Layer toggles
    $('opt-solarsys').addEventListener('change', (e) => {
      state.showSolarSys = e.target.checked;
      renderSolarSystemLayer();
    });
    $('opt-constellations').addEventListener('change', (e) => {
      state.showConstellations = e.target.checked;
      renderConstellationsLayer();
    });
    $('opt-ecliptic').addEventListener('change', (e) => {
      state.showEcliptic = e.target.checked;
      renderEclipticLayer();
    });
    $('opt-pub249').addEventListener('change', (e) => {
      state.showPub249 = e.target.checked;
      $('chart-plate').classList.toggle('hide-pub249', !state.showPub249);
    });
    $('opt-meridian').addEventListener('change', (e) => {
      state.showMeridian = e.target.checked;
      renderMeridianLayer();
    });
    $('opt-observer').addEventListener('change', (e) => {
      state.showObserver = e.target.checked;
      $('observer-bar').hidden = !state.showObserver;
      recomputeAndRender();
    });

    // Observer location presets, Geolocation API & manual DR inputs
    const setObserverStatus = (msg, isError = false) => {
      const el = $('obs-status');
      if (!el) return;
      if (!msg) {
        el.textContent = '';
        el.classList.remove('is-error');
        el.hidden = true;
        return;
      }
      el.textContent = msg;
      el.classList.toggle('is-error', !!isError);
      el.hidden = false;
    };

    const syncObserverUI = () => {
      $('in-obs-lat').value = String(state.obsLatDeg);
      $('in-obs-lat-hemi').value = state.obsLatHemi;
      $('in-obs-lon').value = String(state.obsLonDeg);
      $('in-obs-lon-hemi').value = state.obsLonHemi;
      $('obs-loc-name').textContent = state.obsLocLabel;
      const sel = $('sel-obs-preset');
      const customOpt = sel.querySelector('option[value="custom"]');
      if (customOpt) customOpt.hidden = state.obsPresetId !== 'custom';
      sel.value = state.obsPresetId;
      $('btn-obs-geo-refresh').hidden = state.obsPresetId !== 'current';
    };

    const requestCurrentLocation = () => {
      const prevPresetId = state.obsPresetId;
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setObserverStatus('Geolocation unavailable', true);
        syncObserverUI();
        return;
      }
      const token = ++geoRequestToken;
      setObserverStatus('Locating…', false);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (token !== geoRequestToken) return;
          const rawLat = pos && pos.coords ? pos.coords.latitude : NaN;
          const rawLon = pos && pos.coords ? pos.coords.longitude : NaN;
          if (!Number.isFinite(rawLat) || !Number.isFinite(rawLon)) {
            setObserverStatus('Invalid GPS coordinates', true);
            state.obsPresetId = prevPresetId;
            syncObserverUI();
            return;
          }
          state.obsLatHemi = rawLat < 0 ? 'S' : 'N';
          state.obsLonHemi = rawLon < 0 ? 'W' : 'E';
          state.obsLatDeg = Math.min(89.5, Math.round(Math.abs(rawLat) * 100) / 100);
          state.obsLonDeg = Math.min(180, Math.round(Math.abs(rawLon) * 100) / 100);
          state.obsPresetId = 'current';
          state.obsLocLabel = 'Current Location';
          setObserverStatus('');
          syncObserverUI();
          if (state.showObserver) recomputeAndRender();
        },
        (err) => {
          if (token !== geoRequestToken) return;
          let msg = 'Unable to get location';
          if (err && err.code === 1) msg = 'Location permission denied';
          else if (err && err.code === 2) msg = 'Location unavailable';
          else if (err && err.code === 3) msg = 'Location request timed out';
          setObserverStatus(msg, true);
          state.obsPresetId = prevPresetId;
          syncObserverUI();
        },
        { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }
      );
    };

    const applyObserverPreset = (presetId) => {
      if (presetId === 'current') {
        requestCurrentLocation();
        return;
      }
      geoRequestToken++;
      const presets = Data.OBSERVER_PRESETS || [];
      const found = presets.find((p) => p.id === presetId);
      if (!found) return;
      state.obsPresetId = found.id;
      state.obsLocLabel = found.label;
      state.obsLatDeg = found.latDeg;
      state.obsLatHemi = found.latHemi;
      state.obsLonDeg = found.lonDeg;
      state.obsLonHemi = found.lonHemi;
      setObserverStatus('');
      syncObserverUI();
      if (state.showObserver) recomputeAndRender();
    };

    $('sel-obs-preset').addEventListener('change', (e) => applyObserverPreset(e.target.value));
    $('btn-obs-geo-refresh').addEventListener('click', requestCurrentLocation);

    const onObsChange = () => {
      geoRequestToken++;
      const rawLat = parseFloat($('in-obs-lat').value);
      const rawLon = parseFloat($('in-obs-lon').value);
      let latHemi = $('in-obs-lat-hemi').value;
      let lonHemi = $('in-obs-lon-hemi').value;
      let latVal = Number.isFinite(rawLat) ? rawLat : 0;
      let lonVal = Number.isFinite(rawLon) ? rawLon : 0;
      if (latVal < 0) { latVal = Math.abs(latVal); latHemi = 'S'; }
      if (lonVal < 0) { lonVal = Math.abs(lonVal); lonHemi = 'W'; }
      state.obsLatDeg = Math.min(89.5, latVal);
      state.obsLatHemi = latHemi;
      state.obsLonDeg = Math.min(180, lonVal);
      state.obsLonHemi = lonHemi;

      const presets = Data.OBSERVER_PRESETS || [];
      const matched = presets.find((p) =>
        p.latHemi === state.obsLatHemi
        && p.lonHemi === state.obsLonHemi
        && Math.abs(p.latDeg - state.obsLatDeg) < 0.005
        && Math.abs(p.lonDeg - state.obsLonDeg) < 0.005
      );
      if (matched) {
        state.obsPresetId = matched.id;
        state.obsLocLabel = matched.label;
      } else {
        state.obsPresetId = 'custom';
        state.obsLocLabel = 'Custom DR';
      }
      setObserverStatus('');
      syncObserverUI();
      if (state.showObserver) recomputeAndRender();
    };
    ['in-obs-lat', 'in-obs-lat-hemi', 'in-obs-lon', 'in-obs-lon-hemi'].forEach((id) => {
      $(id).addEventListener('change', onObsChange);
    });
    syncObserverUI();

    // Theme toggle (Auto system | USNO Paper | Night Sky)
    $('theme-auto').addEventListener('click', () => applyTheme('auto'));
    $('theme-paper').addEventListener('click', () => applyTheme('paper'));
    $('theme-night').addEventListener('click', () => applyTheme('night'));
    if (prefersDarkMql) {
      const onSystemThemeChange = () => {
        if (state.themePref === 'auto') applyTheme('auto');
      };
      if (prefersDarkMql.addEventListener) prefersDarkMql.addEventListener('change', onSystemThemeChange);
      else if (prefersDarkMql.addListener) prefersDarkMql.addListener(onSystemThemeChange);
    }

    // Zoom toolbar buttons
    $('btn-zoom-in').addEventListener('click', () => {
      zoomAroundPoint(1.45, viewFrame.ml + viewFrame.skyW / 2, viewFrame.mt + viewFrame.skyH / 2);
    });
    $('btn-zoom-out').addEventListener('click', () => {
      zoomAroundPoint(1 / 1.45, viewFrame.ml + viewFrame.skyW / 2, viewFrame.mt + viewFrame.skyH / 2);
    });
    $('btn-zoom-reset').addEventListener('click', () => {
      state.activeRegion = 'full';
      updateRegionHighlight();
      animateCameraTo(state.centerSha, 0, 1.0);
    });

    // Circular horizontal sky rotation controls
    $('btn-rot-dec').addEventListener('click', () => {
      animateRotateTo(M.wrap360(state.centerSha - 30), state.cam.zoom, null, 240);
    });
    $('btn-rot-inc').addEventListener('click', () => {
      animateRotateTo(M.wrap360(state.centerSha + 30), state.cam.zoom, null, 240);
    });
    $('in-center-sha').addEventListener('input', (e) => {
      if (animRafId) { cancelAnimationFrame(animRafId); animRafId = null; }
      setCenterShaImmediate(parseFloat(e.target.value) || 0);
    });
    const centerOnHorizon = () => {
      if (state.isMobile && state.mobileDrawerOpen) closeMobileDrawer();
      if (!state.showObserver) {
        state.showObserver = true;
        $('opt-observer').checked = true;
        $('observer-bar').hidden = false;
        recomputeAndRender();
      }
      if (snapshot && snapshot.observer) {
        animateRotateTo(snapshot.observer.zenithSha, state.cam.zoom, null, 320);
      }
    };
    $('btn-center-moon').addEventListener('click', startLunarSightMode);
    $('btn-center-sun').addEventListener('click', startSunSightMode);
    $('btn-center-zenith').addEventListener('click', centerOnHorizon);
    $('btn-center-usno').addEventListener('click', () => {
      if (state.isMobile && state.mobileDrawerOpen) closeMobileDrawer();
      animateRotateTo(180, state.cam.zoom, null, 300);
    });

    // Pretend Sextant Panel & Settings Controls
    $('btn-sext-close').addEventListener('click', closeSextantMode);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.sextantMode !== 'off') closeSextantMode();
    });
    $('btn-sext-settings').addEventListener('click', () => {
      state.sextantSettingsOpen = !state.sextantSettingsOpen;
      renderSextantPanel();
    });
    const onSextCfgChange = () => {
      readSextantSettingsInputs();
      renderSextantOverlay();
      renderSextantPanel();
      renderInspector();
    };
    [
      'in-sext-he', 'in-sext-he-unit', 'in-sext-ic-sign', 'in-sext-ic',
      'in-sext-we-sign', 'in-sext-we-m', 'in-sext-we-s',
      'in-sext-sun-limb', 'in-sext-dist-limb', 'in-sext-moon-alt-limb',
      'in-sext-temp', 'in-sext-press'
    ].forEach((id) => {
      const el = $(id);
      if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', onSextCfgChange);
    });

    // Mobile Rail & Drawer Controls
    $('btn-mobile-menu').addEventListener('click', () => {
      if (state.mobileDrawerOpen) closeMobileDrawer();
      else openMobileDrawer();
    });
    $('btn-mobile-close').addEventListener('click', closeMobileDrawer);
    $('mobile-drawer-backdrop').addEventListener('click', closeMobileDrawer);
    document.querySelectorAll('.mob-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchMobileTab(btn.dataset.mobTab));
    });
    $('btn-mob-moon').addEventListener('click', startLunarSightMode);
    $('btn-mob-sun').addEventListener('click', startSunSightMode);
    $('btn-mob-time-fwd').addEventListener('click', () => {
      stopAnimation();
      stepUTCMinutes(10);
    });
    $('btn-mob-time-now').addEventListener('click', () => {
      stopAnimation();
      state.presetId = 'now';
      updatePresetHighlight();
      setUTCFromDateObj(new Date());
      recomputeAndRender();
    });
    $('btn-mob-time-back').addEventListener('click', () => {
      stopAnimation();
      stepUTCMinutes(-10);
    });
    $('btn-mob-fs').addEventListener('click', toggleMobileFullscreen);
    $('btn-mob-sel-details').addEventListener('click', () => openMobileDrawer('bodies'));
    $('btn-mob-sel-close').addEventListener('click', () => { $('mobile-sel-bar').hidden = true; });
    $('btn-force-desktop').addEventListener('click', () => {
      state.mobileOverride = false;
      syncLayoutMode();
    });
    $('btn-return-mobile').addEventListener('click', () => {
      state.mobileOverride = true;
      syncLayoutMode();
    });
    window.addEventListener('resize', syncLayoutMode);
    window.addEventListener('orientationchange', () => setTimeout(syncLayoutMode, 80));

    // Center on selected body
    $('btn-center-selected').addEventListener('click', () => {
      if (state.isMobile && state.mobileDrawerOpen) closeMobileDrawer();
      focusBodyOnChart(findBodyById(state.selectedId), 3.2);
    });

    // Figure 4 Star Index search / filter / sort
    $('in-star-search').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderStarIndexTable();
    });
    $('sel-star-filter').addEventListener('change', (e) => {
      state.starFilter = e.target.value;
      renderStarIndexTable();
    });
    $('sel-star-sort').addEventListener('change', (e) => {
      state.starSort = e.target.value;
      renderStarIndexTable();
    });

    // Print
    $('btn-print').addEventListener('click', () => window.print());
  }

  // ── Bootstrap ──────────────────────────────────────────────────────────────
  function init() {
    initFontScale();
    loadSextantCfg();
    syncSextantSettingsInputs();
    renderPresetButtons();
    renderRegionButtons();
    bindChartInteractions();
    bindControls();
    applyTheme('auto');
    syncLayoutMode();
    if (typeof ResizeObserver !== 'undefined') {
      const vp = $('chart-viewport');
      if (vp) {
        const ro = new ResizeObserver(() => {
          if (state.isMobile && snapshot) applyCameraTransform();
        });
        ro.observe(vp);
      }
    }
    // Initialize with current UTC date/time
    loadEpochPreset('now');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
