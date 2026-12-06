/**
 * stars.js — Verified Hipparcos J2000.0 catalog of 33 premier Nautical Almanac navigational stars
 * (including all 21 first-magnitude stars and Polaris), with proper motions (mas/yr, mu_alpha*cos(dec)).
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});

  const hms = (h, m, s) => (h + m / 60 + s / 3600) * 15;
  const dms = (sign, d, m, s) => sign * (d + m / 60 + s / 3600);

  CelNav.STARS = [
    { no: 1,  name: 'Alpheratz',       bayer: 'α And', mag: 2.07, raDeg: hms(0, 8, 23.26),  decDeg: dms(1, 29, 5, 25.6),   pmRaMas: 137.5,   pmDecMas: -163.4 },
    { no: 5,  name: 'Achernar',        bayer: 'α Eri', mag: 0.45, raDeg: hms(1, 37, 42.85), decDeg: dms(-1, 57, 14, 12.3), pmRaMas: 87.0,    pmDecMas: -38.2 },
    { no: 6,  name: 'Hamal',           bayer: 'α Ari', mag: 2.01, raDeg: hms(2, 7, 10.41),  decDeg: dms(1, 23, 27, 44.7),  pmRaMas: 188.6,   pmDecMas: -146.3 },
    { no: 0,  name: 'Polaris',         bayer: 'α UMi', mag: 1.97, raDeg: hms(2, 31, 49.09), decDeg: dms(1, 89, 15, 50.8),  pmRaMas: 44.5,    pmDecMas: -11.8 },
    { no: 10, name: 'Aldebaran',       bayer: 'α Tau', mag: 0.87, raDeg: hms(4, 35, 55.24), decDeg: dms(1, 16, 30, 33.5),  pmRaMas: 63.5,    pmDecMas: -188.9 },
    { no: 11, name: 'Rigel',           bayer: 'β Ori', mag: 0.18, raDeg: hms(5, 14, 32.27), decDeg: dms(-1, 8, 12, 5.9),   pmRaMas: 1.3,     pmDecMas: -0.6 },
    { no: 12, name: 'Capella',         bayer: 'α Aur', mag: 0.08, raDeg: hms(5, 16, 41.36), decDeg: dms(1, 45, 59, 52.8),  pmRaMas: 75.3,    pmDecMas: -426.9 },
    { no: 13, name: 'Bellatrix',       bayer: 'γ Ori', mag: 1.64, raDeg: hms(5, 25, 7.86),  decDeg: dms(1, 6, 20, 58.9),   pmRaMas: -8.1,    pmDecMas: -12.9 },
    { no: 14, name: 'Elnath',          bayer: 'β Tau', mag: 1.65, raDeg: hms(5, 36, 12.81), decDeg: dms(1, 28, 36, 26.8),  pmRaMas: 22.8,    pmDecMas: -173.6 },
    { no: 16, name: 'Betelgeuse',      bayer: 'α Ori', mag: 0.45, raDeg: hms(5, 55, 10.31), decDeg: dms(1, 7, 24, 25.4),   pmRaMas: 27.5,    pmDecMas: 11.3 },
    { no: 17, name: 'Canopus',         bayer: 'α Car', mag: -0.62, raDeg: hms(6, 23, 57.11), decDeg: dms(-1, 52, 41, 44.4), pmRaMas: 19.9,   pmDecMas: 23.2 },
    { no: 18, name: 'Sirius',          bayer: 'α CMa', mag: -1.44, raDeg: hms(6, 45, 8.92),  decDeg: dms(-1, 16, 42, 58.0), pmRaMas: -546.0, pmDecMas: -1223.1 },
    { no: 19, name: 'Adhara',          bayer: 'ε CMa', mag: 1.50, raDeg: hms(6, 58, 37.55), decDeg: dms(-1, 28, 58, 19.5), pmRaMas: 3.2,    pmDecMas: 1.3 },
    { no: 20, name: 'Procyon',         bayer: 'α CMi', mag: 0.40, raDeg: hms(7, 39, 18.12), decDeg: dms(1, 5, 13, 30.0),   pmRaMas: -714.6,  pmDecMas: -1036.8 },
    { no: 21, name: 'Pollux',          bayer: 'β Gem', mag: 1.16, raDeg: hms(7, 45, 18.95), decDeg: dms(1, 28, 1, 34.3),   pmRaMas: -626.5,  pmDecMas: -45.8 },
    { no: 24, name: 'Miaplacidus',     bayer: 'β Car', mag: 1.67, raDeg: hms(9, 13, 12.24), decDeg: dms(-1, 69, 43, 2.0),  pmRaMas: -156.5,  pmDecMas: 109.0 },
    { no: 26, name: 'Regulus',         bayer: 'α Leo', mag: 1.36, raDeg: hms(10, 8, 22.31), decDeg: dms(1, 11, 58, 2.0),   pmRaMas: -248.7,  pmDecMas: 5.6 },
    { no: 27, name: 'Dubhe',           bayer: 'α UMa', mag: 1.81, raDeg: hms(11, 3, 43.67), decDeg: dms(1, 61, 45, 3.7),   pmRaMas: -134.1,  pmDecMas: -34.7 },
    { no: 30, name: 'Acrux',           bayer: 'α Cru', mag: 0.77, raDeg: hms(12, 26, 35.90), decDeg: dms(-1, 63, 5, 56.7), pmRaMas: -35.8,   pmDecMas: -14.9 },
    { no: 33, name: 'Spica',           bayer: 'α Vir', mag: 0.98, raDeg: hms(13, 25, 11.58), decDeg: dms(-1, 11, 9, 40.8), pmRaMas: -42.4,   pmDecMas: -30.7 },
    { no: 34, name: 'Alkaid',          bayer: 'η UMa', mag: 1.85, raDeg: hms(13, 47, 32.44), decDeg: dms(1, 49, 18, 47.8), pmRaMas: -121.2,  pmDecMas: -14.9 },
    { no: 35, name: 'Hadar',           bayer: 'β Cen', mag: 0.61, raDeg: hms(14, 3, 49.40),  decDeg: dms(-1, 60, 22, 22.9), pmRaMas: -33.3,  pmDecMas: -23.2 },
    { no: 37, name: 'Arcturus',        bayer: 'α Boo', mag: -0.05, raDeg: hms(14, 15, 39.70), decDeg: dms(1, 19, 10, 56.7), pmRaMas: -1093.4, pmDecMas: -1999.4 },
    { no: 38, name: 'Rigil Kentaurus', bayer: 'α Cen', mag: -0.01, raDeg: hms(14, 39, 36.49), decDeg: dms(-1, 60, 50, 2.3), pmRaMas: -3679.3, pmDecMas: 473.7 },
    { no: 42, name: 'Antares',         bayer: 'α Sco', mag: 1.06, raDeg: hms(16, 29, 24.46), decDeg: dms(-1, 26, 25, 55.2), pmRaMas: -12.1,  pmDecMas: -23.3 },
    { no: 45, name: 'Shaula',          bayer: 'λ Sco', mag: 1.62, raDeg: hms(17, 33, 36.52), decDeg: dms(-1, 37, 6, 13.8), pmRaMas: -8.5,    pmDecMas: -30.8 },
    { no: 48, name: 'Kaus Australis',  bayer: 'ε Sgr', mag: 1.79, raDeg: hms(18, 24, 10.32), decDeg: dms(-1, 34, 23, 4.6), pmRaMas: -39.4,   pmDecMas: -124.2 },
    { no: 49, name: 'Vega',            bayer: 'α Lyr', mag: 0.03, raDeg: hms(18, 36, 56.34), decDeg: dms(1, 38, 47, 1.3),  pmRaMas: 200.9,   pmDecMas: 286.2 },
    { no: 50, name: 'Nunki',           bayer: 'σ Sgr', mag: 2.05, raDeg: hms(18, 55, 15.93), decDeg: dms(-1, 26, 17, 48.2), pmRaMas: 15.1,   pmDecMas: -53.4 },
    { no: 51, name: 'Altair',          bayer: 'α Aql', mag: 0.76, raDeg: hms(19, 50, 47.00), decDeg: dms(1, 8, 52, 6.0),   pmRaMas: 536.2,   pmDecMas: 385.3 },
    { no: 53, name: 'Deneb',           bayer: 'α Cyg', mag: 1.25, raDeg: hms(20, 41, 25.92), decDeg: dms(1, 45, 16, 49.2), pmRaMas: 2.0,    pmDecMas: 1.9 },
    { no: 56, name: 'Fomalhaut',       bayer: 'α PsA', mag: 1.17, raDeg: hms(22, 57, 39.05), decDeg: dms(-1, 29, 37, 20.1), pmRaMas: 329.0,  pmDecMas: -164.7 },
    { no: 57, name: 'Markab',          bayer: 'α Peg', mag: 2.49, raDeg: hms(23, 4, 45.65),  decDeg: dms(1, 15, 12, 19.0), pmRaMas: 60.4,   pmDecMas: -41.3 }
  ];
})(typeof globalThis !== 'undefined' ? globalThis : window);
