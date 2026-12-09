/**
 * stars.js — Complete ICRS / Hipparcos J2000.0 catalog of all 57 Nautical Almanac
 * Selected Navigational Stars (#1–#57) plus Polaris (#0).
 *
 * Coordinates & proper motions (mas/yr, mu_alpha*cos(dec) and mu_delta) verified
 * against CDS SIMBAD / Hipparcos J2000.0. Magnitudes follow the Nautical Almanac
 * "Index to Selected Stars" (David Burch Figure 4); `pub249` marks the 41 stars
 * underlined on the USNO Navigational Star Chart (Pub. 249 Vol. 1 Selected Stars);
 * `magTier` (1–3) matches the USNO chart magnitude glyphs.
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});

  const hms = (h, m, s) => (h + m / 60 + s / 3600) * 15;
  const dms = (sign, d, m, s) => sign * (d + m / 60 + s / 3600);

  CelNav.STARS = [
    { no:  1, name: 'Alpheratz'       , bayer: 'α And'  , constellation: 'Andromeda'          , mag:  2.1, magTier: 2, pub249: true , raDeg: hms( 0,  8, 23.26), decDeg: dms( 1, 29,  5, 25.6), pmRaMas:   137.5, pmDecMas:  -163.4 },
    { no:  2, name: 'Ankaa'           , bayer: 'α Phe'  , constellation: 'Phoenix'            , mag:  2.4, magTier: 2, pub249: false, raDeg: hms( 0, 26, 17.05), decDeg: dms(-1, 42, 18, 21.6), pmRaMas:   233.1, pmDecMas:  -356.3 },
    { no:  3, name: 'Schedar'         , bayer: 'α Cas'  , constellation: 'Cassiopeia'         , mag:  2.2, magTier: 2, pub249: true , raDeg: hms( 0, 40, 30.44), decDeg: dms( 1, 56, 32, 14.4), pmRaMas:    49.1, pmDecMas:   -31.6 },
    { no:  4, name: 'Diphda'          , bayer: 'β Cet'  , constellation: 'Cetus'              , mag:  2.0, magTier: 2, pub249: true , raDeg: hms( 0, 43, 35.37), decDeg: dms(-1, 17, 59, 11.8), pmRaMas:   232.6, pmDecMas:    32.0 },
    { no:  5, name: 'Achernar'        , bayer: 'α Eri'  , constellation: 'Eridanus'           , mag:  0.5, magTier: 1, pub249: true , raDeg: hms( 1, 37, 42.85), decDeg: dms(-1, 57, 14, 12.3), pmRaMas:    87.0, pmDecMas:   -38.2 },
    { no:  6, name: 'Hamal'           , bayer: 'α Ari'  , constellation: 'Aries'              , mag:  2.0, magTier: 2, pub249: true , raDeg: hms( 2,  7, 10.41), decDeg: dms( 1, 23, 27, 44.7), pmRaMas:   188.6, pmDecMas:  -148.1 },
    { no:  7, name: 'Acamar'          , bayer: 'θ¹ Eri' , constellation: 'Eridanus'           , mag:  3.2, magTier: 3, pub249: true , raDeg: hms( 2, 58, 15.68), decDeg: dms(-1, 40, 18, 16.8), pmRaMas:   -52.3, pmDecMas:    23.1 },
    { no:  8, name: 'Menkar'          , bayer: 'α Cet'  , constellation: 'Cetus'              , mag:  2.5, magTier: 3, pub249: true , raDeg: hms( 3,  2, 16.77), decDeg: dms( 1,  4,  5, 23.1), pmRaMas:   -10.4, pmDecMas:   -76.8 },
    { no:  9, name: 'Mirfak'          , bayer: 'α Per'  , constellation: 'Perseus'            , mag:  1.8, magTier: 2, pub249: true , raDeg: hms( 3, 24, 19.37), decDeg: dms( 1, 49, 51, 40.2), pmRaMas:    23.8, pmDecMas:   -26.2 },
    { no: 10, name: 'Aldebaran'       , bayer: 'α Tau'  , constellation: 'Taurus'             , mag:  0.9, magTier: 1, pub249: true , raDeg: hms( 4, 35, 55.24), decDeg: dms( 1, 16, 30, 33.5), pmRaMas:    63.5, pmDecMas:  -188.9 },
    { no: 11, name: 'Rigel'           , bayer: 'β Ori'  , constellation: 'Orion'              , mag:  0.1, magTier: 1, pub249: true , raDeg: hms( 5, 14, 32.27), decDeg: dms(-1,  8, 12,  5.9), pmRaMas:     1.3, pmDecMas:     0.5 },
    { no: 12, name: 'Capella'         , bayer: 'α Aur'  , constellation: 'Auriga'             , mag:  0.1, magTier: 1, pub249: true , raDeg: hms( 5, 16, 41.36), decDeg: dms( 1, 45, 59, 52.8), pmRaMas:    75.3, pmDecMas:  -426.9 },
    { no: 13, name: 'Bellatrix'       , bayer: 'γ Ori'  , constellation: 'Orion'              , mag:  1.6, magTier: 2, pub249: false, raDeg: hms( 5, 25,  7.86), decDeg: dms( 1,  6, 20, 58.9), pmRaMas:    -8.1, pmDecMas:   -12.9 },
    { no: 14, name: 'Elnath'          , bayer: 'β Tau'  , constellation: 'Taurus'             , mag:  1.7, magTier: 2, pub249: false, raDeg: hms( 5, 26, 17.51), decDeg: dms( 1, 28, 36, 26.8), pmRaMas:    22.8, pmDecMas:  -173.6 },
    { no: 15, name: 'Alnilam'         , bayer: 'ε Ori'  , constellation: 'Orion'              , mag:  1.7, magTier: 2, pub249: false, raDeg: hms( 5, 36, 12.81), decDeg: dms(-1,  1, 12,  6.9), pmRaMas:     1.4, pmDecMas:    -0.8 },
    { no: 16, name: 'Betelgeuse'      , bayer: 'α Ori'  , constellation: 'Orion'              , mag:  0.5, magTier: 1, pub249: true , raDeg: hms( 5, 55, 10.31), decDeg: dms( 1,  7, 24, 25.4), pmRaMas:    27.5, pmDecMas:    11.3, magLabel: 'Var.* (0.1–1.2)' },
    { no: 17, name: 'Canopus'         , bayer: 'α Car'  , constellation: 'Carina'             , mag: -0.7, magTier: 1, pub249: true , raDeg: hms( 6, 23, 57.11), decDeg: dms(-1, 52, 41, 44.4), pmRaMas:    19.9, pmDecMas:    23.2 },
    { no: 18, name: 'Sirius'          , bayer: 'α CMa'  , constellation: 'Canis Major'        , mag: -1.5, magTier: 1, pub249: true , raDeg: hms( 6, 45,  8.92), decDeg: dms(-1, 16, 42, 58.0), pmRaMas:  -546.0, pmDecMas: -1223.1 },
    { no: 19, name: 'Adhara'          , bayer: 'ε CMa'  , constellation: 'Canis Major'        , mag:  1.5, magTier: 2, pub249: false, raDeg: hms( 6, 58, 37.55), decDeg: dms(-1, 28, 58, 19.5), pmRaMas:     3.2, pmDecMas:     1.3 },
    { no: 20, name: 'Procyon'         , bayer: 'α CMi'  , constellation: 'Canis Minor'        , mag:  0.4, magTier: 1, pub249: true , raDeg: hms( 7, 39, 18.12), decDeg: dms( 1,  5, 13, 30.0), pmRaMas:  -714.6, pmDecMas: -1036.8 },
    { no: 21, name: 'Pollux'          , bayer: 'β Gem'  , constellation: 'Gemini'             , mag:  1.1, magTier: 1, pub249: true , raDeg: hms( 7, 45, 18.95), decDeg: dms( 1, 28,  1, 34.3), pmRaMas:  -626.5, pmDecMas:   -45.8 },
    { no: 22, name: 'Avior'           , bayer: 'ε Car'  , constellation: 'Carina'             , mag:  1.9, magTier: 2, pub249: false, raDeg: hms( 8, 22, 30.84), decDeg: dms(-1, 59, 30, 34.1), pmRaMas:   -25.5, pmDecMas:    22.1 },
    { no: 23, name: 'Suhail'          , bayer: 'λ Vel'  , constellation: 'Vela'               , mag:  2.2, magTier: 2, pub249: true , raDeg: hms( 9,  7, 59.76), decDeg: dms(-1, 43, 25, 57.3), pmRaMas:   -24.0, pmDecMas:    13.5 },
    { no: 24, name: 'Miaplacidus'     , bayer: 'β Car'  , constellation: 'Carina'             , mag:  1.7, magTier: 2, pub249: true , raDeg: hms( 9, 13, 11.98), decDeg: dms(-1, 69, 43,  1.9), pmRaMas:  -156.5, pmDecMas:   109.0 },
    { no: 25, name: 'Alphard'         , bayer: 'α Hya'  , constellation: 'Hydra'              , mag:  2.0, magTier: 2, pub249: true , raDeg: hms( 9, 27, 35.24), decDeg: dms(-1,  8, 39, 31.0), pmRaMas:   -15.2, pmDecMas:    34.4 },
    { no: 26, name: 'Regulus'         , bayer: 'α Leo'  , constellation: 'Leo'                , mag:  1.4, magTier: 1, pub249: true , raDeg: hms(10,  8, 22.31), decDeg: dms( 1, 11, 58,  2.0), pmRaMas:  -248.7, pmDecMas:     5.6 },
    { no: 27, name: 'Dubhe'           , bayer: 'α UMa'  , constellation: 'Ursa Major'         , mag:  1.8, magTier: 2, pub249: true , raDeg: hms(11,  3, 43.67), decDeg: dms( 1, 61, 45,  3.7), pmRaMas:  -134.1, pmDecMas:   -34.7 },
    { no: 28, name: 'Denebola'        , bayer: 'β Leo'  , constellation: 'Leo'                , mag:  2.1, magTier: 2, pub249: true , raDeg: hms(11, 49,  3.58), decDeg: dms( 1, 14, 34, 19.4), pmRaMas:  -497.7, pmDecMas:  -114.7 },
    { no: 29, name: 'Gienah'          , bayer: 'γ Crv'  , constellation: 'Corvus'             , mag:  2.6, magTier: 3, pub249: true , raDeg: hms(12, 15, 48.37), decDeg: dms(-1, 17, 32, 30.9), pmRaMas:  -158.6, pmDecMas:    21.9 },
    { no: 30, name: 'Acrux'           , bayer: 'α Cru'  , constellation: 'Crux'               , mag:  1.3, magTier: 1, pub249: true , raDeg: hms(12, 26, 35.90), decDeg: dms(-1, 63,  5, 56.7), pmRaMas:   -35.8, pmDecMas:   -14.9 },
    { no: 31, name: 'Gacrux'          , bayer: 'γ Cru'  , constellation: 'Crux'               , mag:  1.6, magTier: 2, pub249: false, raDeg: hms(12, 31,  9.96), decDeg: dms(-1, 57,  6, 47.6), pmRaMas:    28.2, pmDecMas:  -265.1 },
    { no: 32, name: 'Alioth'          , bayer: 'ε UMa'  , constellation: 'Ursa Major'         , mag:  1.8, magTier: 2, pub249: true , raDeg: hms(12, 54,  1.75), decDeg: dms( 1, 55, 57, 35.4), pmRaMas:   111.9, pmDecMas:    -8.2 },
    { no: 33, name: 'Spica'           , bayer: 'α Vir'  , constellation: 'Virgo'              , mag:  1.0, magTier: 1, pub249: true , raDeg: hms(13, 25, 11.58), decDeg: dms(-1, 11,  9, 40.8), pmRaMas:   -42.4, pmDecMas:   -30.7 },
    { no: 34, name: 'Alkaid'          , bayer: 'η UMa'  , constellation: 'Ursa Major'         , mag:  1.9, magTier: 2, pub249: true , raDeg: hms(13, 47, 32.44), decDeg: dms( 1, 49, 18, 47.8), pmRaMas:  -121.2, pmDecMas:   -14.9 },
    { no: 35, name: 'Hadar'           , bayer: 'β Cen'  , constellation: 'Centaurus'          , mag:  0.6, magTier: 1, pub249: false, raDeg: hms(14,  3, 49.41), decDeg: dms(-1, 60, 22, 22.9), pmRaMas:   -33.3, pmDecMas:   -23.2 },
    { no: 36, name: 'Menkent'         , bayer: 'θ Cen'  , constellation: 'Centaurus'          , mag:  2.1, magTier: 2, pub249: false, raDeg: hms(14,  6, 40.95), decDeg: dms(-1, 36, 22, 11.8), pmRaMas:  -520.5, pmDecMas:  -518.1 },
    { no: 37, name: 'Arcturus'        , bayer: 'α Boo'  , constellation: 'Boötes'             , mag:  0.0, magTier: 1, pub249: true , raDeg: hms(14, 15, 39.67), decDeg: dms( 1, 19, 10, 56.7), pmRaMas: -1093.4, pmDecMas: -2000.1 },
    { no: 38, name: 'Rigil Kentaurus' , bayer: 'α Cen'  , constellation: 'Centaurus'          , mag: -0.3, magTier: 1, pub249: true , raDeg: hms(14, 39, 36.50), decDeg: dms(-1, 60, 50,  2.3), pmRaMas: -3608.0, pmDecMas:   686.0 },
    { no: 39, name: 'Zubenelgenubi'   , bayer: 'α² Lib' , constellation: 'Libra'              , mag:  2.8, magTier: 3, pub249: false, raDeg: hms(14, 50, 52.71), decDeg: dms(-1, 16,  2, 30.4), pmRaMas:  -105.7, pmDecMas:   -68.4 },
    { no: 40, name: 'Kochab'          , bayer: 'β UMi'  , constellation: 'Ursa Minor'         , mag:  2.1, magTier: 2, pub249: true , raDeg: hms(14, 50, 42.33), decDeg: dms( 1, 74,  9, 19.8), pmRaMas:   -32.6, pmDecMas:    11.4 },
    { no: 41, name: 'Alphecca'        , bayer: 'α CrB'  , constellation: 'Corona Borealis'    , mag:  2.2, magTier: 2, pub249: true , raDeg: hms(15, 34, 41.27), decDeg: dms( 1, 26, 42, 52.9), pmRaMas:   118.9, pmDecMas:   -87.7 },
    { no: 42, name: 'Antares'         , bayer: 'α Sco'  , constellation: 'Scorpius'           , mag:  1.0, magTier: 1, pub249: true , raDeg: hms(16, 29, 24.46), decDeg: dms(-1, 26, 25, 55.2), pmRaMas:   -12.1, pmDecMas:   -23.3 },
    { no: 43, name: 'Atria'           , bayer: 'α TrA'  , constellation: 'Triangulum Australe', mag:  1.9, magTier: 2, pub249: false, raDeg: hms(16, 48, 39.90), decDeg: dms(-1, 69,  1, 39.8), pmRaMas:    18.0, pmDecMas:   -31.6 },
    { no: 44, name: 'Sabik'           , bayer: 'η Oph'  , constellation: 'Ophiuchus'          , mag:  2.4, magTier: 3, pub249: false, raDeg: hms(17, 10, 22.69), decDeg: dms(-1, 15, 43, 29.7), pmRaMas:    40.1, pmDecMas:    99.2 },
    { no: 45, name: 'Shaula'          , bayer: 'λ Sco'  , constellation: 'Scorpius'           , mag:  1.6, magTier: 2, pub249: true , raDeg: hms(17, 33, 36.52), decDeg: dms(-1, 37,  6, 13.8), pmRaMas:    -8.5, pmDecMas:   -30.8 },
    { no: 46, name: 'Rasalhague'      , bayer: 'α Oph'  , constellation: 'Ophiuchus'          , mag:  2.1, magTier: 2, pub249: true , raDeg: hms(17, 34, 56.07), decDeg: dms( 1, 12, 33, 36.1), pmRaMas:   108.1, pmDecMas:  -221.6 },
    { no: 47, name: 'Eltanin'         , bayer: 'γ Dra'  , constellation: 'Draco'              , mag:  2.2, magTier: 2, pub249: false, raDeg: hms(17, 56, 36.37), decDeg: dms( 1, 51, 29, 20.0), pmRaMas:    -8.5, pmDecMas:   -22.8 },
    { no: 48, name: 'Kaus Australis'  , bayer: 'ε Sgr'  , constellation: 'Sagittarius'        , mag:  1.9, magTier: 2, pub249: false, raDeg: hms(18, 24, 10.32), decDeg: dms(-1, 34, 23,  4.6), pmRaMas:   -39.4, pmDecMas:  -124.2 },
    { no: 49, name: 'Vega'            , bayer: 'α Lyr'  , constellation: 'Lyra'               , mag:  0.0, magTier: 1, pub249: true , raDeg: hms(18, 36, 56.34), decDeg: dms( 1, 38, 47,  1.3), pmRaMas:   200.9, pmDecMas:   286.2 },
    { no: 50, name: 'Nunki'           , bayer: 'σ Sgr'  , constellation: 'Sagittarius'        , mag:  2.0, magTier: 2, pub249: true , raDeg: hms(18, 55, 15.93), decDeg: dms(-1, 26, 17, 48.2), pmRaMas:    15.1, pmDecMas:   -53.4 },
    { no: 51, name: 'Altair'          , bayer: 'α Aql'  , constellation: 'Aquila'             , mag:  0.8, magTier: 1, pub249: true , raDeg: hms(19, 50, 47.00), decDeg: dms( 1,  8, 52,  6.0), pmRaMas:   536.2, pmDecMas:   385.3 },
    { no: 52, name: 'Peacock'         , bayer: 'α Pav'  , constellation: 'Pavo'               , mag:  1.9, magTier: 2, pub249: true , raDeg: hms(20, 25, 38.86), decDeg: dms(-1, 56, 44,  6.3), pmRaMas:     6.9, pmDecMas:   -86.0 },
    { no: 53, name: 'Deneb'           , bayer: 'α Cyg'  , constellation: 'Cygnus'             , mag:  1.3, magTier: 1, pub249: true , raDeg: hms(20, 41, 25.92), decDeg: dms( 1, 45, 16, 49.2), pmRaMas:     2.0, pmDecMas:     1.9 },
    { no: 54, name: 'Enif'            , bayer: 'ε Peg'  , constellation: 'Pegasus'            , mag:  2.4, magTier: 3, pub249: true , raDeg: hms(21, 44, 11.16), decDeg: dms( 1,  9, 52, 30.0), pmRaMas:    26.9, pmDecMas:     0.4 },
    { no: 55, name: "Al Na'ir"        , bayer: 'α Gru'  , constellation: 'Grus'               , mag:  1.7, magTier: 2, pub249: false, raDeg: hms(22,  8, 13.98), decDeg: dms(-1, 46, 57, 39.5), pmRaMas:   126.7, pmDecMas:  -147.5 },
    { no: 56, name: 'Fomalhaut'       , bayer: 'α PsA'  , constellation: 'Piscis Austrinus'   , mag:  1.2, magTier: 1, pub249: true , raDeg: hms(22, 57, 39.05), decDeg: dms(-1, 29, 37, 20.1), pmRaMas:   328.9, pmDecMas:  -164.7 },
    { no: 57, name: 'Markab'          , bayer: 'α Peg'  , constellation: 'Pegasus'            , mag:  2.5, magTier: 3, pub249: false, raDeg: hms(23,  4, 45.65), decDeg: dms( 1, 15, 12, 19.0), pmRaMas:    60.4, pmDecMas:   -41.3 },
    { no:  0, name: 'Polaris'         , bayer: 'α UMi'  , constellation: 'Ursa Minor'         , mag:  2.0, magTier: 2, pub249: false, raDeg: hms( 2, 31, 49.09), decDeg: dms( 1, 89, 15, 50.8), pmRaMas:    44.5, pmDecMas:   -11.8 }
  ];
})(typeof globalThis !== 'undefined' ? globalThis : window);
