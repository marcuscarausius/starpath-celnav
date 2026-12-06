/**
 * mathUtils.js — Angle, time, and Nautical Almanac formatting utilities.
 * Attaches to globalThis.CelNav.MathUtil so it runs identically in browsers (file:// or http://) and Node.
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  const sinD = (d) => Math.sin(d * DEG);
  const cosD = (d) => Math.cos(d * DEG);
  const tanD = (d) => Math.tan(d * DEG);
  const asinD = (x) => Math.asin(Math.max(-1, Math.min(1, x))) * RAD;
  const acosD = (x) => Math.acos(Math.max(-1, Math.min(1, x))) * RAD;
  const atan2D = (y, x) => Math.atan2(y, x) * RAD;

  /** Wrap angle in degrees into [0, 360). */
  function wrap360(deg) {
    const r = deg % 360;
    return r < 0 ? r + 360 : r;
  }

  /** Wrap angle in degrees into (-180, 180]. */
  function wrap180(deg) {
    let r = wrap360(deg);
    if (r > 180) r -= 360;
    return r;
  }

  /** Round value to fixed number of decimals, avoiding -0. */
  function roundTo(val, decimals) {
    const p = Math.pow(10, decimals);
    const r = Math.round((val + Number.EPSILON * (val >= 0 ? 1 : -1)) * p) / p;
    return Object.is(r, -0) ? 0 : r;
  }

  /** Split decimal degrees into { sign, deg, min } where min is rounded to `decimals` (default 1), handling 60.0' carry. */
  function degToDM(value, decimals = 1) {
    const sign = value < 0 ? -1 : 1;
    const abs = Math.abs(value);
    let deg = Math.floor(abs);
    let min = roundTo((abs - deg) * 60, decimals);
    if (min >= 60) {
      min = roundTo(min - 60, decimals);
      deg += 1;
    }
    return { sign, deg, min };
  }

  /** Split decimal degrees (unsigned [0, 360)) into { deg, min } with carry wrapping 360 -> 0. */
  function degToDM360(value, decimals = 1) {
    const dm = degToDM(wrap360(value), decimals);
    if (dm.deg >= 360) dm.deg -= 360;
    return { deg: dm.deg, min: dm.min };
  }

  /** Combine degrees and minutes (both magnitude) with sign (+1 or -1). */
  function dmToDeg(deg, min, sign = 1) {
    const d = Number(deg) || 0;
    const m = Number(min) || 0;
    return sign * (Math.abs(d) + m / 60);
  }

  /** Format minutes with fixed decimals, optionally zero-padded to 2 integer digits. */
  function fmtMin(min, decimals = 1, padInt = true) {
    const r = roundTo(Math.abs(min), decimals);
    const str = r.toFixed(decimals);
    if (!padInt) return str;
    const parts = str.split('.');
    parts[0] = parts[0].padStart(2, '0');
    return parts.join('.');
  }

  /** Format signed minutes like "+14.2'" or "−0.8'". */
  function fmtSignedMin(min, decimals = 1) {
    const r = roundTo(min, decimals);
    const sign = r > 0 ? '+' : r < 0 ? '−' : '±';
    return `${sign}${Math.abs(r).toFixed(decimals)}′`;
  }

  /** Format degree-minute string like "142° 08.4′" or "37° 48.2′ N". */
  function fmtDM(value, decimals = 1, hemiPos = '', hemiNeg = '', padDeg = 0) {
    const { sign, deg, min } = degToDM(value, decimals);
    const dStr = padDeg > 0 ? String(deg).padStart(padDeg, '0') : String(deg);
    const mStr = fmtMin(min, decimals, true);
    if (hemiPos || hemiNeg) {
      const h = sign < 0 ? hemiNeg : hemiPos;
      return `${dStr}° ${mStr}′ ${h}`;
    }
    const prefix = sign < 0 && (deg !== 0 || min !== 0) ? '−' : '';
    return `${prefix}${dStr}° ${mStr}′`;
  }

  /** Format decimal degrees [0,360) as "045° 12.3′". */
  function fmtDM360(value, decimals = 1, padDeg = 3) {
    const { deg, min } = degToDM360(value, decimals);
    return `${String(deg).padStart(padDeg, '0')}° ${fmtMin(min, decimals, true)}′`;
  }

  /** Format hours-minutes-seconds for RA display. */
  function fmtHMS(deg) {
    const totalSec = wrap360(deg) * 240; // 1 deg = 4 min = 240 s
    let h = Math.floor(totalSec / 3600);
    let m = Math.floor((totalSec % 3600) / 60);
    let s = roundTo(totalSec % 60, 1);
    if (s >= 60) { s -= 60; m += 1; }
    if (m >= 60) { m -= 60; h = (h + 1) % 24; }
    return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${s.toFixed(1).padStart(4, '0')}s`;
  }

  /** Parse signed time arithmetic: WT + WE (+S/-F) + ZD (+W/-E) => UTC date & h/m/s. */
  function computeUTC(dateStr, wtH, wtM, wtS, weSecSigned, zdHoursSigned) {
    // dateStr: 'YYYY-MM-DD'
    const parts = (dateStr || '2026-06-15').split('-').map(Number);
    const y = parts[0] || 2026;
    const mo = parts[1] || 6;
    const da = parts[2] || 15;

    const wtTotalSec = (Number(wtH) || 0) * 3600 + (Number(wtM) || 0) * 60 + (Number(wtS) || 0);
    const rawUtcSec = wtTotalSec + (Number(weSecSigned) || 0) + (Number(zdHoursSigned) || 0) * 3600;
    const dayShift = Math.floor(rawUtcSec / 86400);
    const modSec = ((rawUtcSec % 86400) + 86400) % 86400;

    const h = Math.floor(modSec / 3600);
    const m = Math.floor((modSec % 3600) / 60);
    const s = roundTo(modSec % 60, 1);

    const dt = new Date(Date.UTC(y, mo - 1, da + dayShift, 0, 0, 0));
    const utcYear = dt.getUTCFullYear();
    const utcMonth = dt.getUTCMonth() + 1;
    const utcDay = dt.getUTCDate();
    const utcDateStr = `${utcYear}-${String(utcMonth).padStart(2, '0')}-${String(utcDay).padStart(2, '0')}`;

    return {
      utcYear,
      utcMonth,
      utcDay,
      utcDateStr,
      dayShift,
      h: s >= 60 ? (h + (m + 1 >= 60 ? 1 : 0)) % 24 : h,
      m: s >= 60 ? (m + 1) % 60 : m,
      s: s >= 60 ? 0 : s,
      rawHourSum: Math.floor(rawUtcSec / 3600),
      fractionalHour: modSec / 3600
    };
  }

  /** Split a signed number of seconds into { sign, h, m, s }. */
  function secToHMS(totalSec) {
    const sign = totalSec < 0 ? -1 : 1;
    const abs = Math.abs(totalSec);
    const h = Math.floor(abs / 3600);
    const m = Math.floor((abs % 3600) / 60);
    const s = roundTo(abs % 60, 1);
    return { sign, h, m, s };
  }

  /** Parse a flexible numeric input safely. */
  function num(val, fallback = 0) {
    if (val === '' || val === null || val === undefined) return fallback;
    const parsed = parseFloat(String(val).replace('−', '-'));
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  /** Pad 2 digits. */
  function pad2(n) {
    return String(Math.floor(Math.abs(n))).padStart(2, '0');
  }

  /** Month short names. */
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function formatReadableDate(y, m, d) {
    return `${String(d).padStart(2, '0')} ${MONTHS_SHORT[(m - 1) % 12]} ${y}`;
  }

  CelNav.MathUtil = {
    DEG, RAD, sinD, cosD, tanD, asinD, acosD, atan2D,
    wrap360, wrap180, roundTo,
    degToDM, degToDM360, dmToDeg,
    fmtMin, fmtSignedMin, fmtDM, fmtDM360, fmtHMS,
    computeUTC, secToHMS, num, pad2, MONTHS_SHORT, formatReadableDate
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
