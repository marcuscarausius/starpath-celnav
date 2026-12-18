/**
 * starChartData.js — Constellation stick-figure geometry, verified SIMBAD J2000.0
 * companion stars, label layout offsets, and sky region presets modeled directly on
 * the U.S. Naval Observatory (USNO) Navigational Star Chart (navstarchart.pdf).
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});

  /** Companion stars used in USNO constellation stick figures & isolated chart labels (ICRS J2000). */
  const COMPANION_STARS = {
    gamCep   : { raDeg: 354.8371, decDeg:  77.6324, mag:  3.21, tier: 3, label: 'γ', dx: 6, dy: -3, anchor: 'start' },
    betCep   : { raDeg: 322.1650, decDeg:  70.5607, mag:  3.23, tier: 3 },
    alfCep   : { raDeg: 319.6449, decDeg:  62.5856, mag:  2.46, tier: 3, label: 'α', dx: 6, dy: 4, anchor: 'start' },
    delUMi   : { raDeg: 263.0542, decDeg:  86.5865, mag:  4.34, tier: 4 },
    epsUMi   : { raDeg: 251.4927, decDeg:  82.0373, mag:  4.21, tier: 4 },
    zetUMi   : { raDeg: 236.0147, decDeg:  77.7945, mag:  4.27, tier: 4 },
    gamUMi   : { raDeg: 230.1821, decDeg:  71.8340, mag:  3.00, tier: 3, label: 'γ', dx: 6, dy: 5, anchor: 'start' },
    etaUMi   : { raDeg: 244.3761, decDeg:  75.7553, mag:  4.95, tier: 5 },
    alfDra   : { raDeg: 211.0973, decDeg:  64.3759, mag:  3.68, tier: 4 },
    iotDra   : { raDeg: 231.2324, decDeg:  58.9661, mag:  3.29, tier: 3 },
    etaDra   : { raDeg: 245.9979, decDeg:  61.5142, mag:  2.74, tier: 3, label: 'η', dx: 4, dy: -6, anchor: 'start' },
    zetDra   : { raDeg: 257.1966, decDeg:  65.7146, mag:  3.17, tier: 3 },
    chiDra   : { raDeg: 275.2641, decDeg:  72.7328, mag:  3.58, tier: 4 },
    delDra   : { raDeg: 288.1388, decDeg:  67.6615, mag:  3.07, tier: 3 },
    omiDra   : { raDeg: 282.8004, decDeg:  59.3884, mag:  4.64, tier: 5 },
    dDra     : { raDeg: 278.1438, decDeg:  57.0456, mag:  4.76, tier: 5 },
    xiDra    : { raDeg: 268.3822, decDeg:  56.8726, mag:  3.75, tier: 4 },
    betDra   : { raDeg: 262.6082, decDeg:  52.3014, mag:  2.81, tier: 3, label: 'β', dx: 6, dy: 5, anchor: 'start' },
    gamCyg   : { raDeg: 305.5571, decDeg:  40.2567, mag:  2.23, tier: 2, label: 'γ', dx: 7, dy: 4, anchor: 'start' },
    delCyg   : { raDeg: 296.2437, decDeg:  45.1308, mag:  2.87, tier: 3, label: 'δ', dx: 6, dy: 4, anchor: 'start' },
    epsCyg   : { raDeg: 311.5528, decDeg:  33.9703, mag:  2.48, tier: 3, label: 'ε', dx: 6, dy: 4, anchor: 'start' },
    betCyg   : { raDeg: 292.6803, decDeg:  27.9597, mag:  3.08, tier: 3, label: 'β', dx: 6, dy: 4, anchor: 'start' },
    zetCyg   : { raDeg: 318.2341, decDeg:  30.2269, mag:  3.21, tier: 3 },
    tauCyg   : { raDeg: 318.6979, decDeg:  38.0453, mag:  3.73, tier: 4 },
    betLyr   : { raDeg: 282.5200, decDeg:  33.3627, mag:  3.42, tier: 3 },
    gamLyr   : { raDeg: 284.7359, decDeg:  32.6896, mag:  3.25, tier: 3 },
    delLyr   : { raDeg: 283.6262, decDeg:  36.8986, mag:  4.30, tier: 4 },
    zetLyr   : { raDeg: 281.1932, decDeg:  37.6051, mag:  4.36, tier: 4 },
    betPeg   : { raDeg: 345.9436, decDeg:  28.0828, mag:  2.42, tier: 3, label: 'β', dx: 6, dy: 5, anchor: 'start' },
    gamPeg   : { raDeg:   3.3090, decDeg:  15.1836, mag:  2.84, tier: 3, label: 'γ Pegasi', dx: -5, dy: 11, anchor: 'end' },
    etaPeg   : { raDeg: 340.7505, decDeg:  30.2212, mag:  2.95, tier: 3 },
    zetPeg   : { raDeg: 340.3655, decDeg:  10.8314, mag:  3.41, tier: 3 },
    tetPeg   : { raDeg: 332.5500, decDeg:   6.1979, mag:  3.55, tier: 4 },
    alfDel   : { raDeg: 309.9095, decDeg:  15.9122, mag:  3.80, tier: 4 },
    betDel   : { raDeg: 309.3873, decDeg:  14.5951, mag:  3.63, tier: 4 },
    gamDel   : { raDeg: 311.6646, decDeg:  16.1243, mag:  4.25, tier: 4 },
    delDel   : { raDeg: 310.8647, decDeg:  15.0746, mag:  4.42, tier: 4 },
    epsDel   : { raDeg: 308.3032, decDeg:  11.3033, mag:  4.03, tier: 4 },
    gamAql   : { raDeg: 296.5649, decDeg:  10.6133, mag:  2.72, tier: 3, label: 'γ', dx: 6, dy: -2, anchor: 'start' },
    betAql   : { raDeg: 298.8283, decDeg:   6.4068, mag:  3.71, tier: 4 },
    zetAql   : { raDeg: 286.3525, decDeg:  13.8635, mag:  2.99, tier: 3, label: 'ζ', dx: 6, dy: 2, anchor: 'start' },
    delAql   : { raDeg: 291.3746, decDeg:   3.1148, mag:  3.36, tier: 3 },
    tetAql   : { raDeg: 302.8262, decDeg:  -0.8215, mag:  3.22, tier: 3 },
    lamAql   : { raDeg: 286.5622, decDeg:  -4.8826, mag:  3.43, tier: 3 },
    alfHer   : { raDeg: 258.6619, decDeg:  14.3904, mag:  3.33, tier: 3, label: 'α', dx: 6, dy: 3, anchor: 'start' },
    betHer   : { raDeg: 247.5550, decDeg:  21.4896, mag:  2.77, tier: 3, label: 'β', dx: 6, dy: 4, anchor: 'start' },
    delHer   : { raDeg: 258.7580, decDeg:  24.8392, mag:  3.13, tier: 3 },
    epsHer   : { raDeg: 255.0724, decDeg:  30.9264, mag:  3.92, tier: 4 },
    zetHer   : { raDeg: 250.3215, decDeg:  31.6027, mag:  2.80, tier: 3, label: 'ζ', dx: 6, dy: 3, anchor: 'start' },
    etaHer   : { raDeg: 250.7240, decDeg:  38.9223, mag:  3.50, tier: 4 },
    piHer    : { raDeg: 258.7618, decDeg:  36.8092, mag:  3.18, tier: 3 },
    iotHer   : { raDeg: 264.8662, decDeg:  46.0063, mag:  3.80, tier: 4 },
    sigHer   : { raDeg: 248.5258, decDeg:  42.4370, mag:  4.20, tier: 4 },
    tauHer   : { raDeg: 244.9352, decDeg:  46.3134, mag:  3.87, tier: 4 },
    tetCrB   : { raDeg: 233.2324, decDeg:  31.3591, mag:  4.13, tier: 4 },
    betCrB   : { raDeg: 231.9573, decDeg:  29.1057, mag:  3.68, tier: 4 },
    gamCrB   : { raDeg: 235.6857, decDeg:  26.2956, mag:  3.84, tier: 4 },
    delCrB   : { raDeg: 237.3985, decDeg:  26.0684, mag:  4.63, tier: 5 },
    epsCrB   : { raDeg: 239.3969, decDeg:  26.8779, mag:  4.13, tier: 4 },
    epsBoo   : { raDeg: 221.2467, decDeg:  27.0742, mag:  2.45, tier: 3, label: 'ε', dx: 6, dy: 3, anchor: 'start' },
    gamBoo   : { raDeg: 218.0195, decDeg:  38.3082, mag:  3.02, tier: 3, label: 'γ', dx: 6, dy: 2, anchor: 'start' },
    betBoo   : { raDeg: 225.4865, decDeg:  40.3906, mag:  3.52, tier: 4 },
    delBoo   : { raDeg: 228.8757, decDeg:  33.3148, mag:  3.49, tier: 3 },
    etaBoo   : { raDeg: 208.6712, decDeg:  18.3977, mag:  2.68, tier: 3, label: 'η', dx: 6, dy: 4, anchor: 'start' },
    alfSer   : { raDeg: 236.0670, decDeg:   6.4256, mag:  2.63, tier: 3, label: 'α Serpentis', dx: 0, dy: -7, anchor: 'middle' },
    alfCVn   : { raDeg: 194.0069, decDeg:  38.3184, mag:  2.88, tier: 3, label: 'α Canum Venaticorum', dx: 0, dy: 12, anchor: 'middle' },
    alfLyn   : { raDeg: 140.2638, decDeg:  34.3926, mag:  3.14, tier: 3 },
    alfDor   : { raDeg:  68.4991, decDeg: -55.0450, mag:  3.28, tier: 3 },
    alfInd   : { raDeg: 309.3918, decDeg: -47.2915, mag:  3.11, tier: 3, label: 'α Indi', dx: 0, dy: -7, anchor: 'middle' },
    alfTuc   : { raDeg: 334.6255, decDeg: -60.2596, mag:  2.82, tier: 3, label: 'α Tucanae', dx: 0, dy: 11, anchor: 'middle' },
    alfMus   : { raDeg: 189.2959, decDeg: -69.1356, mag:  2.65, tier: 3, label: 'α Muscae', dx: 0, dy: 11, anchor: 'middle' },
    betOph   : { raDeg: 265.8681, decDeg:   4.5673, mag:  2.75, tier: 3, label: 'β', dx: 6, dy: 3, anchor: 'start' },
    kapOph   : { raDeg: 254.4171, decDeg:   9.3750, mag:  3.20, tier: 3 },
    delOph   : { raDeg: 243.5864, decDeg:  -3.6943, mag:  2.75, tier: 3, label: 'δ', dx: 5, dy: -6, anchor: 'start' },
    epsOph   : { raDeg: 244.5804, decDeg:  -4.6925, mag:  3.23, tier: 3 },
    zetOph   : { raDeg: 249.2898, decDeg: -10.5671, mag:  2.56, tier: 3, label: 'ζ', dx: 6, dy: 4, anchor: 'start' },
    nuOph    : { raDeg: 269.7566, decDeg:  -9.7736, mag:  3.34, tier: 3 },
    gamOph   : { raDeg: 266.9732, decDeg:   2.7073, mag:  3.75, tier: 4 },
    zetUMa   : { raDeg: 200.9814, decDeg:  54.9254, mag:  2.22, tier: 2, label: 'ζ', dx: -6, dy: -5, anchor: 'end' },
    delUMa   : { raDeg: 183.8565, decDeg:  57.0326, mag:  3.32, tier: 3 },
    gamUMa   : { raDeg: 178.4577, decDeg:  53.6948, mag:  2.44, tier: 3, label: 'γ', dx: 5, dy: 8, anchor: 'start' },
    betUMa   : { raDeg: 165.4603, decDeg:  56.3824, mag:  2.37, tier: 2, label: 'β', dx: 6, dy: -4, anchor: 'start' },
    chiUMa   : { raDeg: 176.5126, decDeg:  47.7794, mag:  3.72, tier: 4 },
    psiUMa   : { raDeg: 167.4159, decDeg:  44.4985, mag:  3.01, tier: 3, label: 'ψ', dx: 5, dy: -4, anchor: 'start' },
    muUMa    : { raDeg: 155.5822, decDeg:  41.4995, mag:  3.05, tier: 3 },
    iotUMa   : { raDeg: 134.8019, decDeg:  48.0418, mag:  3.14, tier: 3, label: 'ι', dx: 5, dy: 9, anchor: 'start' },
    tetUMa   : { raDeg: 143.2143, decDeg:  51.6773, mag:  3.18, tier: 3 },
    upsUMa   : { raDeg: 147.7473, decDeg:  59.0387, mag:  3.81, tier: 4 },
    hUMa     : { raDeg: 142.8821, decDeg:  63.0619, mag:  3.67, tier: 4 },
    omiUMa   : { raDeg: 127.5661, decDeg:  60.7182, mag:  3.42, tier: 3 },
    delLeo   : { raDeg: 168.5271, decDeg:  20.5237, mag:  2.53, tier: 3, label: 'δ', dx: -6, dy: -5, anchor: 'end' },
    tetLeo   : { raDeg: 168.5600, decDeg:  15.4296, mag:  3.35, tier: 3 },
    gamLeo   : { raDeg: 154.9931, decDeg:  19.8415, mag:  2.23, tier: 2, label: 'γ', dx: 6, dy: 3, anchor: 'start' },
    zetLeo   : { raDeg: 154.1726, decDeg:  23.4173, mag:  3.41, tier: 3 },
    muLeo    : { raDeg: 148.1909, decDeg:  26.0070, mag:  3.88, tier: 4 },
    epsLeo   : { raDeg: 146.4628, decDeg:  23.7743, mag:  2.98, tier: 3, label: 'ε', dx: 6, dy: 4, anchor: 'start' },
    etaLeo   : { raDeg: 151.8331, decDeg:  16.7627, mag:  3.41, tier: 3 },
    alfGem   : { raDeg: 113.6495, decDeg:  31.8883, mag:  1.58, tier: 2, label: 'α', dx: 6, dy: -4, anchor: 'start' },
    gamGem   : { raDeg:  99.4280, decDeg:  16.3993, mag:  1.92, tier: 2, label: 'γ', dx: 6, dy: 4, anchor: 'start' },
    delGem   : { raDeg: 110.0307, decDeg:  21.9823, mag:  3.53, tier: 4 },
    zetGem   : { raDeg: 106.0272, decDeg:  20.5703, mag:  3.79, tier: 4 },
    epsGem   : { raDeg: 100.9830, decDeg:  25.1311, mag:  2.98, tier: 3 },
    muGem    : { raDeg:  95.7401, decDeg:  22.5136, mag:  2.87, tier: 3 },
    xiGem    : { raDeg: 101.3224, decDeg:  12.8956, mag:  3.36, tier: 3 },
    betCMi   : { raDeg: 111.7877, decDeg:   8.2893, mag:  2.89, tier: 3, label: 'β', dx: 6, dy: 3, anchor: 'start' },
    betAur   : { raDeg:  89.8822, decDeg:  44.9474, mag:  1.90, tier: 2, label: 'β', dx: 5, dy: -6, anchor: 'start' },
    tetAur   : { raDeg:  89.9303, decDeg:  37.2126, mag:  2.62, tier: 3, label: 'θ', dx: 6, dy: 5, anchor: 'start' },
    iotAur   : { raDeg:  74.2484, decDeg:  33.1661, mag:  2.69, tier: 3, label: 'ι', dx: 6, dy: 4, anchor: 'start' },
    epsAur   : { raDeg:  75.4922, decDeg:  43.8233, mag:  2.99, tier: 3 },
    etaAur   : { raDeg:  76.6287, decDeg:  41.2345, mag:  3.18, tier: 3 },
    zetTau   : { raDeg:  84.4112, decDeg:  21.1425, mag:  3.03, tier: 3, label: 'ζ', dx: -6, dy: 3, anchor: 'end' },
    gamTau   : { raDeg:  64.9483, decDeg:  15.6276, mag:  3.65, tier: 4 },
    delTau   : { raDeg:  65.7337, decDeg:  17.5425, mag:  3.76, tier: 4 },
    epsTau   : { raDeg:  67.1542, decDeg:  19.1804, mag:  3.53, tier: 4 },
    etaTau   : { raDeg:  56.8712, decDeg:  24.1051, mag:  2.87, tier: 3, label: 'η', dx: 4, dy: -6, anchor: 'start' },
    tauTau   : { raDeg:  70.5612, decDeg:  22.9569, mag:  4.26, tier: 4 },
    '17Tau'  : { raDeg:  56.2189, decDeg:  24.1133, mag:  3.70, tier: 4 },
    '27Tau'  : { raDeg:  57.2906, decDeg:  24.0534, mag:  3.63, tier: 4 },
    delOri   : { raDeg:  83.0017, decDeg:  -0.2991, mag:  2.41, tier: 3, label: 'δ', dx: 5, dy: -5, anchor: 'start' },
    zetOri   : { raDeg:  85.1897, decDeg:  -1.9426, mag:  1.77, tier: 2, label: 'ζ', dx: -6, dy: 5, anchor: 'end' },
    kapOri   : { raDeg:  86.9391, decDeg:  -9.6696, mag:  2.06, tier: 2, label: 'κ', dx: -6, dy: 6, anchor: 'end' },
    lamOri   : { raDeg:  83.7845, decDeg:   9.9342, mag:  3.66, tier: 4 },
    iotOri   : { raDeg:  83.8583, decDeg:  -5.9099, mag:  2.77, tier: 3, label: 'ι', dx: 5, dy: 7, anchor: 'start' },
    sigOri   : { raDeg:  84.6865, decDeg:  -2.6001, mag:  3.79, tier: 4 },
    betPer   : { raDeg:  47.0422, decDeg:  40.9556, mag:  2.12, tier: 2, label: 'β', dx: 6, dy: 3, anchor: 'start' },
    gamPer   : { raDeg:  46.1993, decDeg:  53.5065, mag:  2.93, tier: 3 },
    delPer   : { raDeg:  55.7312, decDeg:  47.7875, mag:  3.01, tier: 3 },
    epsPer   : { raDeg:  59.4635, decDeg:  40.0102, mag:  2.89, tier: 3, label: 'ε', dx: 6, dy: 3, anchor: 'start' },
    zetPer   : { raDeg:  58.5330, decDeg:  31.8836, mag:  2.85, tier: 3, label: 'ζ', dx: 6, dy: 3, anchor: 'start' },
    etaPer   : { raDeg:  42.6742, decDeg:  55.8955, mag:  3.79, tier: 4 },
    betCas   : { raDeg:   2.2945, decDeg:  59.1498, mag:  2.27, tier: 2, label: 'β', dx: 0, dy: 10, anchor: 'middle' },
    gamCas   : { raDeg:  14.1772, decDeg:  60.7167, mag:  2.39, tier: 2, label: 'γ', dx: 5, dy: -5, anchor: 'start' },
    delCas   : { raDeg:  21.4540, decDeg:  60.2353, mag:  2.68, tier: 3, label: 'δ', dx: 0, dy: 10, anchor: 'middle' },
    epsCas   : { raDeg:  28.5989, decDeg:  63.6701, mag:  3.37, tier: 3 },
    betAnd   : { raDeg:  17.4330, decDeg:  35.6206, mag:  2.05, tier: 2, label: 'β', dx: 6, dy: 3, anchor: 'start' },
    gamAnd   : { raDeg:  30.9748, decDeg:  42.3297, mag:  2.10, tier: 2, label: 'γ', dx: 6, dy: 2, anchor: 'start' },
    delAnd   : { raDeg:   9.8317, decDeg:  30.8610, mag:  3.28, tier: 3 },
    alfTri   : { raDeg:  28.2704, decDeg:  29.5788, mag:  3.42, tier: 3 },
    betTri   : { raDeg:  32.3859, decDeg:  34.9873, mag:  3.00, tier: 3, label: 'β', dx: -6, dy: -4, anchor: 'end' },
    gamTri   : { raDeg:  34.3286, decDeg:  33.8472, mag:  4.00, tier: 4 },
    betAri   : { raDeg:  28.6600, decDeg:  20.8080, mag:  2.65, tier: 3, label: 'β', dx: 6, dy: 5, anchor: 'start' },
    gamAri   : { raDeg:  28.3826, decDeg:  19.2960, mag:  4.59, tier: 5 },
    gamCet   : { raDeg:  40.8252, decDeg:   3.2358, mag:  3.47, tier: 3 },
    delCet   : { raDeg:  39.8707, decDeg:   0.3285, mag:  4.07, tier: 4 },
    omiCet   : { raDeg:  34.8366, decDeg:  -2.9776, mag:  6.53, tier: 5 },
    zetCet   : { raDeg:  27.8651, decDeg: -10.3350, mag:  3.72, tier: 4 },
    tauCet   : { raDeg:  26.0170, decDeg: -15.9375, mag:  3.50, tier: 4 },
    etaCet   : { raDeg:  17.1475, decDeg: -10.1823, mag:  3.45, tier: 3 },
    tetCet   : { raDeg:  21.0058, decDeg:  -8.1833, mag:  3.59, tier: 4 },
    alfAqr   : { raDeg: 331.4460, decDeg:  -0.3199, mag:  2.94, tier: 3 },
    betAqr   : { raDeg: 322.8897, decDeg:  -5.5712, mag:  2.89, tier: 3, label: 'β', dx: 0, dy: 11, anchor: 'middle' },
    delCap   : { raDeg: 326.7602, decDeg: -16.1273, mag:  2.83, tier: 3, label: 'δ', dx: -4, dy: 10, anchor: 'middle' },
    betCap   : { raDeg: 305.2528, decDeg: -14.7814, mag:  3.08, tier: 3 },
    alfCap   : { raDeg: 304.5136, decDeg: -12.5449, mag:  3.58, tier: 4 },
    betGru   : { raDeg: 340.6669, decDeg: -46.8846, mag:  2.11, tier: 2, label: 'β', dx: -6, dy: 4, anchor: 'end' },
    gamGru   : { raDeg: 328.4822, decDeg: -37.3649, mag:  3.01, tier: 3 },
    lamSgr   : { raDeg: 276.9927, decDeg: -25.4217, mag:  2.81, tier: 3, label: 'λ', dx: 6, dy: -3, anchor: 'start' },
    delSgr   : { raDeg: 275.2485, decDeg: -29.8281, mag:  2.67, tier: 3, label: 'δ', dx: 6, dy: -2, anchor: 'start' },
    gamSgr   : { raDeg: 271.4520, decDeg: -30.4241, mag:  2.99, tier: 3, label: 'γ', dx: 6, dy: 5, anchor: 'start' },
    zetSgr   : { raDeg: 285.6530, decDeg: -29.8801, mag:  2.59, tier: 3, label: 'ζ', dx: 6, dy: 5, anchor: 'start' },
    piSgr    : { raDeg: 287.4410, decDeg: -21.0236, mag:  2.88, tier: 3, label: 'π', dx: 6, dy: -3, anchor: 'start' },
    phiSgr   : { raDeg: 281.4141, decDeg: -26.9908, mag:  3.14, tier: 3 },
    betSco   : { raDeg: 241.3593, decDeg: -19.8055, mag:  2.62, tier: 3, label: 'β', dx: -6, dy: -3, anchor: 'end' },
    delSco   : { raDeg: 240.0834, decDeg: -22.6217, mag:  2.32, tier: 2, label: 'δ', dx: 6, dy: 2, anchor: 'start' },
    piSco    : { raDeg: 239.7130, decDeg: -26.1141, mag:  2.91, tier: 3 },
    tauSco   : { raDeg: 248.9706, decDeg: -28.2160, mag:  2.81, tier: 3, label: 'τ', dx: -6, dy: 4, anchor: 'end' },
    epsSco   : { raDeg: 252.5409, decDeg: -34.2932, mag:  2.29, tier: 2, label: 'ε', dx: 6, dy: 3, anchor: 'start' },
    muSco    : { raDeg: 252.9676, decDeg: -38.0474, mag:  2.98, tier: 3 },
    zetSco   : { raDeg: 253.6459, decDeg: -42.3613, mag:  3.62, tier: 4 },
    etaSco   : { raDeg: 258.0383, decDeg: -43.2392, mag:  3.33, tier: 3 },
    tetSco   : { raDeg: 264.3297, decDeg: -42.9978, mag:  1.85, tier: 2, label: 'θ', dx: -6, dy: 6, anchor: 'end' },
    iotSco   : { raDeg: 266.8962, decDeg: -40.1270, mag:  2.99, tier: 3 },
    kapSco   : { raDeg: 265.6220, decDeg: -39.0300, mag:  2.39, tier: 2, label: 'κ', dx: 6, dy: 3, anchor: 'start' },
    upsSco   : { raDeg: 262.6910, decDeg: -37.2958, mag:  2.65, tier: 3, label: 'υ', dx: 6, dy: 3, anchor: 'start' },
    alfAra   : { raDeg: 262.9604, decDeg: -49.8761, mag:  2.95, tier: 3, label: 'α', dx: -6, dy: 3, anchor: 'end' },
    betAra   : { raDeg: 261.3249, decDeg: -55.5299, mag:  2.85, tier: 3, label: 'β', dx: -6, dy: 5, anchor: 'end' },
    zetAra   : { raDeg: 254.6551, decDeg: -55.9901, mag:  3.08, tier: 3, label: 'ζ', dx: 6, dy: 4, anchor: 'start' },
    betTrA   : { raDeg: 238.7857, decDeg: -63.4307, mag:  2.85, tier: 3, label: 'β', dx: 6, dy: 2, anchor: 'start' },
    gamTrA   : { raDeg: 229.7274, decDeg: -68.6795, mag:  2.89, tier: 3, label: 'γ', dx: 6, dy: -3, anchor: 'start' },
    betLib   : { raDeg: 229.2517, decDeg:  -9.3829, mag:  2.62, tier: 3, label: 'β', dx: 4, dy: -6, anchor: 'start' },
    gamLib   : { raDeg: 233.8816, decDeg: -14.7895, mag:  3.91, tier: 4 },
    sigLib   : { raDeg: 226.0176, decDeg: -25.2820, mag:  3.21, tier: 3 },
    alfLup   : { raDeg: 220.4823, decDeg: -47.3882, mag:  2.29, tier: 2, label: 'α', dx: 6, dy: 5, anchor: 'start' },
    betLup   : { raDeg: 224.6330, decDeg: -43.1340, mag:  2.68, tier: 3, label: 'β', dx: -6, dy: 5, anchor: 'end' },
    gamLup   : { raDeg: 233.7852, decDeg: -41.1668, mag:  2.77, tier: 3, label: 'γ', dx: 0, dy: -7, anchor: 'middle' },
    delLup   : { raDeg: 230.3430, decDeg: -40.6475, mag:  3.19, tier: 3 },
    epsLup   : { raDeg: 230.6703, decDeg: -44.6896, mag:  3.37, tier: 3 },
    gamCen   : { raDeg: 190.3793, decDeg: -48.9599, mag:  2.17, tier: 2, label: 'γ', dx: 0, dy: -7, anchor: 'middle' },
    delCen   : { raDeg: 182.0896, decDeg: -50.7224, mag:  2.52, tier: 3, label: 'δ', dx: 5, dy: -5, anchor: 'start' },
    epsCen   : { raDeg: 204.9719, decDeg: -53.4664, mag:  2.30, tier: 2, label: 'ε', dx: 5, dy: 8, anchor: 'start' },
    zetCen   : { raDeg: 208.8849, decDeg: -47.2884, mag:  2.55, tier: 3, label: 'ζ', dx: 6, dy: 3, anchor: 'start' },
    etaCen   : { raDeg: 218.8768, decDeg: -42.1578, mag:  2.31, tier: 2, label: 'η', dx: 4, dy: 9, anchor: 'start' },
    iotCen   : { raDeg: 200.1492, decDeg: -36.7123, mag:  2.73, tier: 3, label: 'ι', dx: 6, dy: -3, anchor: 'start' },
    nuCen    : { raDeg: 207.3762, decDeg: -41.6877, mag:  3.39, tier: 3 },
    muCen    : { raDeg: 207.4041, decDeg: -42.4737, mag:  3.43, tier: 3 },
    phiCen   : { raDeg: 209.5678, decDeg: -42.1008, mag:  3.80, tier: 4 },
    betCru   : { raDeg: 191.9303, decDeg: -59.6888, mag:  1.25, tier: 1, label: 'β', dx: -7, dy: -4, anchor: 'end' },
    delCru   : { raDeg: 183.7863, decDeg: -58.7489, mag:  2.75, tier: 3 },
    gamVir   : { raDeg: 190.4151, decDeg:  -1.4494, mag:  2.74, tier: 3, label: 'γ', dx: 6, dy: 3, anchor: 'start' },
    epsVir   : { raDeg: 195.5442, decDeg:  10.9591, mag:  2.79, tier: 3, label: 'ε', dx: 5, dy: -6, anchor: 'start' },
    delVir   : { raDeg: 193.9009, decDeg:   3.3975, mag:  3.38, tier: 3 },
    zetVir   : { raDeg: 203.6733, decDeg:  -0.5958, mag:  3.38, tier: 3 },
    etaVir   : { raDeg: 184.9764, decDeg:  -0.6668, mag:  3.90, tier: 4 },
    betCrv   : { raDeg: 188.5968, decDeg: -23.3968, mag:  2.64, tier: 3, label: 'β', dx: -6, dy: 3, anchor: 'end' },
    delCrv   : { raDeg: 187.4661, decDeg: -16.5154, mag:  2.94, tier: 3 },
    epsCrv   : { raDeg: 182.5312, decDeg: -22.6198, mag:  2.98, tier: 3 },
    zetHya   : { raDeg: 133.8484, decDeg:   5.9456, mag:  3.10, tier: 3 },
    gamHya   : { raDeg: 199.7304, decDeg: -23.1715, mag:  3.00, tier: 3 },
    piHya    : { raDeg: 211.5929, decDeg: -26.6824, mag:  3.28, tier: 3 },
    nuHya    : { raDeg: 162.4062, decDeg: -16.1936, mag:  3.11, tier: 3 },
    lamHya   : { raDeg: 152.6470, decDeg: -12.3541, mag:  3.61, tier: 4 },
    muHya    : { raDeg: 156.5226, decDeg: -16.8363, mag:  3.81, tier: 4 },
    betCMa   : { raDeg:  95.6749, decDeg: -17.9559, mag:  1.97, tier: 2, label: 'β', dx: 6, dy: 3, anchor: 'start' },
    delCMa   : { raDeg: 107.0979, decDeg: -26.3932, mag:  1.84, tier: 2, label: 'δ', dx: -6, dy: -3, anchor: 'end' },
    etaCMa   : { raDeg: 111.0238, decDeg: -29.3031, mag:  2.45, tier: 3, label: 'η', dx: -6, dy: -3, anchor: 'end' },
    omi2CMa  : { raDeg: 105.7561, decDeg: -23.8333, mag:  3.02, tier: 3, label: 'ο', dx: 6, dy: 4, anchor: 'start' },
    zetCMa   : { raDeg:  95.0783, decDeg: -30.0634, mag:  2.99, tier: 3 },
    alfLep   : { raDeg:  83.1826, decDeg: -17.8223, mag:  2.57, tier: 3, label: 'α', dx: 6, dy: -3, anchor: 'start' },
    betLep   : { raDeg:  82.0613, decDeg: -20.7594, mag:  2.84, tier: 3, label: 'β', dx: -6, dy: 6, anchor: 'end' },
    gamLep   : { raDeg:  86.1158, decDeg: -22.4484, mag:  3.60, tier: 4 },
    epsLep   : { raDeg:  76.3653, decDeg: -22.3710, mag:  3.18, tier: 3 },
    muLep    : { raDeg:  78.2329, decDeg: -16.2055, mag:  3.29, tier: 3 },
    zetLep   : { raDeg:  86.7389, decDeg: -14.8220, mag:  3.52, tier: 4 },
    alfCol   : { raDeg:  84.9123, decDeg: -34.0741, mag:  2.65, tier: 3, label: 'α', dx: 6, dy: -2, anchor: 'start' },
    betCol   : { raDeg:  87.7400, decDeg: -35.7683, mag:  3.12, tier: 3 },
    epsCol   : { raDeg:  82.8031, decDeg: -35.4705, mag:  3.87, tier: 4 },
    zetPup   : { raDeg: 120.8960, decDeg: -40.0031, mag:  2.25, tier: 2, label: 'ζ', dx: -6, dy: 2, anchor: 'end' },
    piPup    : { raDeg: 109.2857, decDeg: -37.0975, mag:  2.70, tier: 3, label: 'π', dx: 6, dy: -2, anchor: 'start' },
    rhoPup   : { raDeg: 121.8860, decDeg: -24.3043, mag:  2.81, tier: 3, label: 'ρ', dx: -6, dy: 3, anchor: 'end' },
    sigPup   : { raDeg: 112.3076, decDeg: -43.3014, mag:  3.25, tier: 3, label: 'σ', dx: 6, dy: 4, anchor: 'start' },
    tauPup   : { raDeg: 102.4840, decDeg: -50.6145, mag:  2.93, tier: 3, label: 'τ', dx: 6, dy: -2, anchor: 'start' },
    nuPup    : { raDeg:  99.4403, decDeg: -43.1959, mag:  3.17, tier: 3 },
    xiPup    : { raDeg: 117.3236, decDeg: -24.8598, mag:  3.30, tier: 3 },
    gamVel   : { raDeg: 122.3831, decDeg: -47.3366, mag:  1.83, tier: 2, label: 'γ', dx: 6, dy: 5, anchor: 'start' },
    delVel   : { raDeg: 131.1759, decDeg: -54.7088, mag:  1.96, tier: 2, label: 'δ', dx: 6, dy: 4, anchor: 'start' },
    kapVel   : { raDeg: 140.5284, decDeg: -55.0107, mag:  2.47, tier: 3, label: 'κ', dx: 2, dy: -7, anchor: 'middle' },
    muVel    : { raDeg: 161.6924, decDeg: -49.4203, mag:  2.69, tier: 3, label: 'μ', dx: -6, dy: -3, anchor: 'end' },
    psiVel   : { raDeg: 142.6750, decDeg: -40.4667, mag:  3.60, tier: 4 },
    NVel     : { raDeg: 142.8055, decDeg: -57.0344, mag:  3.14, tier: 3, label: 'N', dx: -7, dy: 6, anchor: 'end' },
    iotCar   : { raDeg: 139.2725, decDeg: -59.2752, mag:  2.26, tier: 2, label: 'ι', dx: 6, dy: -4, anchor: 'start' },
    tetCar   : { raDeg: 160.7392, decDeg: -64.3945, mag:  2.76, tier: 3, label: 'θ', dx: -6, dy: 4, anchor: 'end' },
    upsCar   : { raDeg: 146.7755, decDeg: -65.0720, mag:  2.99, tier: 3 },
    omeCar   : { raDeg: 153.4343, decDeg: -70.0379, mag:  3.33, tier: 3 },
    qCar     : { raDeg: 154.2707, decDeg: -61.3323, mag:  3.35, tier: 3 },
    pCar     : { raDeg: 158.0061, decDeg: -61.6853, mag:  3.27, tier: 3 },
    betEri   : { raDeg:  76.9624, decDeg:  -5.0865, mag:  2.79, tier: 3, label: 'β', dx: 6, dy: 2, anchor: 'start' },
    gamEri   : { raDeg:  59.5074, decDeg: -13.5085, mag:  2.94, tier: 3, label: 'γ', dx: 5, dy: 9, anchor: 'start' },
    delEri   : { raDeg:  55.8121, decDeg:  -9.7634, mag:  3.54, tier: 4 },
    epsEri   : { raDeg:  53.2327, decDeg:  -9.4583, mag:  3.73, tier: 4 },
    zetEri   : { raDeg:  48.9584, decDeg:  -8.8197, mag:  4.80, tier: 5 },
    etaEri   : { raDeg:  44.1069, decDeg:  -8.8981, mag:  3.87, tier: 4 },
    tau4Eri  : { raDeg:  49.8792, decDeg: -21.7579, mag:  3.70, tier: 4 },
    ups4Eri  : { raDeg:  64.4736, decDeg: -33.7983, mag:  3.56, tier: 4 },
    phiEri   : { raDeg:  34.1274, decDeg: -51.5122, mag:  3.57, tier: 4 },
    omi1Eri  : { raDeg:  62.9664, decDeg:  -6.8376, mag:  4.03, tier: 4 },
    betPhe   : { raDeg:  16.5210, decDeg: -46.7184, mag:  3.30, tier: 3 },
    gamPhe   : { raDeg:  22.0914, decDeg: -43.3182, mag:  3.42, tier: 3 },
    kapPhe   : { raDeg:   6.5508, decDeg: -43.6798, mag:  3.94, tier: 4 },
    alfHyi   : { raDeg:  29.6922, decDeg: -61.5698, mag:  2.84, tier: 3, label: 'α', dx: 6, dy: 5, anchor: 'start' },
    betHyi   : { raDeg:   6.4378, decDeg: -77.2542, mag:  2.79, tier: 3, label: 'β', dx: 6, dy: 3, anchor: 'start' },
    gamHyi   : { raDeg:  56.8098, decDeg: -74.2390, mag:  3.26, tier: 3 }
  };

  /** Hand-tuned label placement [dx, dy, textAnchor] for the 57 navigational stars + Polaris (#0). */
  const NAV_LABEL_LAYOUT = {
    "0": [
      -7,
      12,
      "end"
    ],
    "1": [
      -6,
      11,
      "end"
    ],
    "2": [
      0,
      -9,
      "middle"
    ],
    "3": [
      4,
      13,
      "middle"
    ],
    "4": [
      2,
      13,
      "middle"
    ],
    "5": [
      9,
      3,
      "start"
    ],
    "6": [
      7,
      -2,
      "start"
    ],
    "7": [
      6,
      -5,
      "start"
    ],
    "8": [
      0,
      -8,
      "middle"
    ],
    "9": [
      8,
      2,
      "start"
    ],
    "10": [
      -8,
      12,
      "end"
    ],
    "11": [
      9,
      11,
      "start"
    ],
    "12": [
      9,
      -5,
      "start"
    ],
    "13": [
      8,
      0,
      "start"
    ],
    "14": [
      7,
      2,
      "start"
    ],
    "15": [
      8,
      5,
      "start"
    ],
    "16": [
      -9,
      8,
      "end"
    ],
    "17": [
      -2,
      14,
      "middle"
    ],
    "18": [
      -10,
      -7,
      "end"
    ],
    "19": [
      8,
      -4,
      "start"
    ],
    "20": [
      0,
      14,
      "middle"
    ],
    "21": [
      -8,
      11,
      "end"
    ],
    "22": [
      0,
      13,
      "middle"
    ],
    "23": [
      7,
      -6,
      "start"
    ],
    "24": [
      4,
      13,
      "middle"
    ],
    "25": [
      8,
      10,
      "start"
    ],
    "26": [
      8,
      8,
      "start"
    ],
    "27": [
      0,
      -10,
      "middle"
    ],
    "28": [
      -8,
      -7,
      "end"
    ],
    "29": [
      7,
      -5,
      "start"
    ],
    "30": [
      0,
      15,
      "middle"
    ],
    "31": [
      0,
      -9,
      "middle"
    ],
    "32": [
      6,
      13,
      "middle"
    ],
    "33": [
      7,
      10,
      "start"
    ],
    "34": [
      8,
      11,
      "start"
    ],
    "35": [
      2,
      14,
      "middle"
    ],
    "36": [
      -7,
      -7,
      "end"
    ],
    "37": [
      -10,
      8,
      "end"
    ],
    "38": [
      -10,
      -8,
      "end"
    ],
    "39": [
      8,
      7,
      "start"
    ],
    "40": [
      8,
      -7,
      "start"
    ],
    "41": [
      6,
      13,
      "middle"
    ],
    "42": [
      -8,
      -7,
      "end"
    ],
    "43": [
      0,
      13,
      "middle"
    ],
    "44": [
      7,
      4,
      "start"
    ],
    "45": [
      7,
      -7,
      "start"
    ],
    "46": [
      -9,
      -5,
      "end"
    ],
    "47": [
      -8,
      3,
      "end"
    ],
    "48": [
      -8,
      11,
      "end"
    ],
    "49": [
      2,
      -10,
      "middle"
    ],
    "50": [
      -8,
      2,
      "end"
    ],
    "51": [
      9,
      6,
      "start"
    ],
    "52": [
      8,
      3,
      "start"
    ],
    "53": [
      0,
      -10,
      "middle"
    ],
    "54": [
      7,
      -5,
      "start"
    ],
    "55": [
      8,
      4,
      "start"
    ],
    "56": [
      2,
      -10,
      "middle"
    ],
    "57": [
      7,
      -4,
      "start"
    ]
  };

  /** USNO dashed constellation stick-figure polylines & printed constellation name locations. */
  const CONSTELLATIONS = [
    {
      "name": "CEPHEUS",
      "labelPos": [
        23,
        69.5
      ],
      "lines": [
        [
          "gamCep",
          "betCep",
          "alfCep"
        ]
      ]
    },
    {
      "name": "URSA MINOR",
      "labelPos": [
        108,
        78.5
      ],
      "lines": [
        [
          "delUMi",
          "epsUMi",
          "zetUMi",
          "nav:40",
          "gamUMi",
          "etaUMi",
          "zetUMi"
        ]
      ]
    },
    {
      "name": "DRACO",
      "labelPos": [
        98,
        62.5
      ],
      "lines": [
        [
          "alfDra",
          "iotDra",
          "etaDra",
          "zetDra",
          "chiDra",
          "delDra",
          "omiDra",
          "dDra",
          "xiDra",
          "betDra",
          "nav:47",
          "xiDra"
        ]
      ]
    },
    {
      "name": "CYGNUS",
      "labelPos": [
        45.5,
        41
      ],
      "lines": [
        [
          "nav:53",
          "gamCyg",
          "betCyg"
        ],
        [
          "delCyg",
          "gamCyg",
          "epsCyg",
          "zetCyg"
        ],
        [
          "epsCyg",
          "tauCyg"
        ]
      ]
    },
    {
      "name": "LYRA",
      "labelPos": [
        84.5,
        34.5
      ],
      "lines": [
        [
          "nav:49",
          "zetLyr",
          "delLyr",
          "gamLyr",
          "betLyr",
          "zetLyr"
        ]
      ]
    },
    {
      "name": "PEGASUS",
      "labelPos": [
        8,
        22
      ],
      "lines": [
        [
          "nav:1",
          "betPeg",
          "nav:57",
          "gamPeg",
          "nav:1"
        ],
        [
          "betPeg",
          "etaPeg"
        ],
        [
          "nav:57",
          "zetPeg",
          "tetPeg",
          "nav:54"
        ]
      ]
    },
    {
      "name": "DELPHINUS",
      "labelPos": [
        51.5,
        18.5
      ],
      "lines": [
        [
          "alfDel",
          "betDel",
          "delDel",
          "gamDel",
          "alfDel"
        ],
        [
          "betDel",
          "epsDel"
        ]
      ]
    },
    {
      "name": "AQUILA",
      "labelPos": [
        65.5,
        13.8
      ],
      "lines": [
        [
          "gamAql",
          "nav:51",
          "betAql"
        ],
        [
          "nav:51",
          "delAql",
          "zetAql"
        ],
        [
          "delAql",
          "tetAql"
        ],
        [
          "delAql",
          "lamAql"
        ]
      ]
    },
    {
      "name": "HERCULES",
      "labelPos": [
        103.5,
        27.5
      ],
      "lines": [
        [
          "alfHer",
          "delHer",
          "epsHer",
          "piHer",
          "etaHer",
          "zetHer",
          "betHer"
        ],
        [
          "epsHer",
          "zetHer"
        ],
        [
          "piHer",
          "iotHer"
        ],
        [
          "etaHer",
          "sigHer",
          "tauHer"
        ]
      ]
    },
    {
      "name": "CORONA BOREALIS",
      "labelPos": [
        126.5,
        34
      ],
      "lines": [
        [
          "tetCrB",
          "betCrB",
          "nav:41",
          "gamCrB",
          "delCrB",
          "epsCrB"
        ]
      ]
    },
    {
      "name": "BOOTES",
      "labelPos": [
        142.5,
        32.8
      ],
      "lines": [
        [
          "nav:37",
          "etaBoo"
        ],
        [
          "nav:37",
          "epsBoo",
          "gamBoo",
          "betBoo",
          "delBoo"
        ]
      ]
    },
    {
      "name": "OPHIUCHUS",
      "labelPos": [
        104.5,
        -3
      ],
      "lines": [
        [
          "nav:46",
          "betOph",
          "nuOph",
          "nav:44",
          "zetOph",
          "epsOph",
          "delOph",
          "kapOph",
          "nav:46"
        ],
        [
          "betOph",
          "gamOph"
        ]
      ]
    },
    {
      "name": "URSA MAJOR",
      "labelPos": [
        198,
        50.5
      ],
      "lines": [
        [
          "nav:34",
          "zetUMa",
          "nav:32",
          "delUMa",
          "gamUMa",
          "betUMa",
          "nav:27"
        ],
        [
          "gamUMa",
          "chiUMa",
          "psiUMa",
          "muUMa"
        ],
        [
          "betUMa",
          "tetUMa",
          "iotUMa",
          "omiUMa"
        ],
        [
          "tetUMa",
          "upsUMa",
          "hUMa"
        ]
      ]
    },
    {
      "name": "LYNX",
      "labelPos": [
        224,
        37.5
      ],
      "lines": []
    },
    {
      "name": "LEO",
      "labelPos": [
        198.5,
        19.5
      ],
      "lines": [
        [
          "nav:28",
          "delLeo",
          "gamLeo",
          "etaLeo",
          "nav:26",
          "tetLeo",
          "nav:28"
        ],
        [
          "gamLeo",
          "zetLeo",
          "muLeo",
          "epsLeo"
        ]
      ]
    },
    {
      "name": "GEMINI",
      "labelPos": [
        253.5,
        25
      ],
      "lines": [
        [
          "nav:21",
          "delGem",
          "zetGem",
          "gamGem",
          "xiGem"
        ],
        [
          "alfGem",
          "epsGem",
          "muGem",
          "gamGem"
        ]
      ]
    },
    {
      "name": "CANIS MINOR",
      "labelPos": [
        240.5,
        9.5
      ],
      "lines": [
        [
          "nav:20",
          "betCMi"
        ]
      ]
    },
    {
      "name": "AURIGA",
      "labelPos": [
        278.5,
        39.5
      ],
      "lines": [
        [
          "nav:12",
          "betAur",
          "tetAur"
        ],
        [
          "nav:12",
          "epsAur",
          "etaAur",
          "iotAur"
        ]
      ]
    },
    {
      "name": "TAURUS",
      "labelPos": [
        293,
        25.5
      ],
      "lines": [
        [
          "nav:14",
          "tauTau",
          "epsTau",
          "delTau",
          "gamTau",
          "nav:10",
          "zetTau"
        ]
      ]
    },
    {
      "name": "ORION",
      "labelPos": [
        275,
        2.3
      ],
      "lines": [
        [
          "nav:16",
          "lamOri",
          "nav:13",
          "delOri",
          "nav:15",
          "zetOri",
          "nav:16"
        ],
        [
          "delOri",
          "nav:11",
          "kapOri",
          "zetOri"
        ],
        [
          "nav:15",
          "iotOri"
        ]
      ]
    },
    {
      "name": "PERSEUS",
      "labelPos": [
        309.5,
        38.5
      ],
      "lines": [
        [
          "etaPer",
          "gamPer",
          "nav:9",
          "delPer",
          "epsPer",
          "zetPer"
        ],
        [
          "nav:9",
          "betPer"
        ]
      ]
    },
    {
      "name": "CASSIOPEIA",
      "labelPos": [
        342.5,
        64.5
      ],
      "lines": [
        [
          "epsCas",
          "delCas",
          "gamCas",
          "nav:3",
          "betCas"
        ]
      ]
    },
    {
      "name": "ANDROMEDA",
      "labelPos": [
        347.5,
        40
      ],
      "lines": [
        [
          "nav:1",
          "delAnd",
          "betAnd",
          "gamAnd"
        ]
      ]
    },
    {
      "name": "TRIANGULUM",
      "labelPos": [
        320,
        31.8
      ],
      "lines": [
        [
          "alfTri",
          "betTri",
          "gamTri",
          "alfTri"
        ]
      ]
    },
    {
      "name": "ARIES",
      "labelPos": [
        325.5,
        21
      ],
      "lines": [
        [
          "nav:6",
          "betAri",
          "gamAri"
        ]
      ]
    },
    {
      "name": "CETUS",
      "labelPos": [
        335,
        -6.5
      ],
      "lines": [
        [
          "nav:8",
          "gamCet",
          "delCet",
          "omiCet",
          "zetCet",
          "tauCet",
          "nav:4",
          "etaCet",
          "tetCet",
          "zetCet"
        ]
      ]
    },
    {
      "name": "AQUARIUS",
      "labelPos": [
        39,
        -2.5
      ],
      "lines": [
        [
          "alfAqr",
          "betAqr"
        ]
      ]
    },
    {
      "name": "CAPRICORNUS",
      "labelPos": [
        45.5,
        -13.5
      ],
      "lines": [
        [
          "alfCap",
          "betCap",
          "delCap"
        ]
      ]
    },
    {
      "name": "GRUS",
      "labelPos": [
        23.5,
        -43.5
      ],
      "lines": [
        [
          "gamGru",
          "nav:55",
          "betGru"
        ]
      ]
    },
    {
      "name": "SAGITTARIUS",
      "labelPos": [
        74.5,
        -33.5
      ],
      "lines": [
        [
          "piSgr",
          "nav:50",
          "lamSgr",
          "delSgr",
          "gamSgr",
          "nav:48",
          "zetSgr",
          "nav:50"
        ],
        [
          "nav:50",
          "phiSgr",
          "delSgr"
        ]
      ]
    },
    {
      "name": "SCORPIUS",
      "labelPos": [
        113.5,
        -40
      ],
      "lines": [
        [
          "betSco",
          "delSco",
          "piSco"
        ],
        [
          "delSco",
          "nav:42",
          "tauSco",
          "epsSco",
          "muSco",
          "zetSco",
          "etaSco",
          "tetSco",
          "iotSco",
          "kapSco",
          "nav:45",
          "upsSco"
        ]
      ]
    },
    {
      "name": "ARA",
      "labelPos": [
        104,
        -52.5
      ],
      "lines": [
        [
          "alfAra",
          "betAra",
          "zetAra"
        ]
      ]
    },
    {
      "name": "TRIANGULUM AUSTRALE",
      "labelPos": [
        135.5,
        -72
      ],
      "lines": [
        [
          "nav:43",
          "betTrA",
          "gamTrA",
          "nav:43"
        ]
      ]
    },
    {
      "name": "LIBRA",
      "labelPos": [
        139.5,
        -11.5
      ],
      "lines": [
        [
          "nav:39",
          "betLib",
          "gamLib",
          "sigLib",
          "nav:39"
        ]
      ]
    },
    {
      "name": "LUPUS",
      "labelPos": [
        129,
        -46.5
      ],
      "lines": [
        [
          "gamLup",
          "delLup",
          "betLup",
          "alfLup"
        ],
        [
          "delLup",
          "epsLup"
        ]
      ]
    },
    {
      "name": "CENTAURUS",
      "labelPos": [
        164.5,
        -43.5
      ],
      "lines": [
        [
          "nav:38",
          "nav:35",
          "epsCen",
          "zetCen",
          "nuCen",
          "nav:36",
          "iotCen",
          "phiCen"
        ],
        [
          "epsCen",
          "gamCen",
          "delCen"
        ],
        [
          "nav:36",
          "etaCen",
          "nav:38"
        ]
      ]
    },
    {
      "name": "CRUX",
      "labelPos": [
        168.5,
        -62.5
      ],
      "lines": [
        [
          "nav:31",
          "nav:30"
        ],
        [
          "betCru",
          "delCru"
        ]
      ]
    },
    {
      "name": "VIRGO",
      "labelPos": [
        166.5,
        -3.5
      ],
      "lines": [
        [
          "nav:33",
          "gamVir",
          "etaVir"
        ],
        [
          "gamVir",
          "delVir",
          "epsVir",
          "zetVir",
          "nav:33"
        ]
      ]
    },
    {
      "name": "CORVUS",
      "labelPos": [
        175,
        -25.5
      ],
      "lines": [
        [
          "nav:29",
          "delCrv",
          "betCrv",
          "epsCrv",
          "nav:29"
        ]
      ]
    },
    {
      "name": "HYDRA",
      "labelPos": [
        158,
        -27
      ],
      "lines": [
        [
          "zetHya",
          "nav:25",
          "lamHya",
          "muHya",
          "nuHya",
          "gamHya",
          "piHya"
        ]
      ]
    },
    {
      "name": "CANIS MAJOR",
      "labelPos": [
        248.5,
        -20.5
      ],
      "lines": [
        [
          "nav:18",
          "betCMa",
          "nav:19",
          "zetCMa"
        ],
        [
          "nav:18",
          "omi2CMa",
          "delCMa",
          "etaCMa"
        ],
        [
          "delCMa",
          "nav:19"
        ]
      ]
    },
    {
      "name": "LEPUS",
      "labelPos": [
        286.5,
        -19.5
      ],
      "lines": [
        [
          "alfLep",
          "betLep",
          "epsLep"
        ],
        [
          "alfLep",
          "muLep"
        ],
        [
          "betLep",
          "gamLep"
        ],
        [
          "alfLep",
          "zetLep"
        ]
      ]
    },
    {
      "name": "COLUMBA",
      "labelPos": [
        281,
        -37.5
      ],
      "lines": [
        [
          "alfCol",
          "betCol",
          "epsCol"
        ]
      ]
    },
    {
      "name": "PUPPIS",
      "labelPos": [
        246,
        -35.5
      ],
      "lines": [
        [
          "rhoPup",
          "xiPup",
          "piPup",
          "sigPup",
          "zetPup"
        ],
        [
          "sigPup",
          "tauPup"
        ],
        [
          "piPup",
          "nuPup"
        ]
      ]
    },
    {
      "name": "VELA",
      "labelPos": [
        218,
        -49
      ],
      "lines": [
        [
          "nav:23",
          "gamVel",
          "delVel",
          "kapVel",
          "NVel",
          "muVel",
          "psiVel",
          "nav:23"
        ]
      ]
    },
    {
      "name": "CARINA",
      "labelPos": [
        222,
        -63.5
      ],
      "lines": [
        [
          "nav:17",
          "nav:22",
          "iotCar",
          "upsCar",
          "tetCar",
          "omeCar",
          "nav:24",
          "nav:22"
        ]
      ]
    },
    {
      "name": "DORADO",
      "labelPos": [
        293,
        -53.5
      ],
      "lines": []
    },
    {
      "name": "ERIDANUS",
      "labelPos": [
        313,
        -26
      ],
      "lines": [
        [
          "betEri",
          "omi1Eri",
          "gamEri",
          "delEri",
          "epsEri",
          "zetEri",
          "etaEri",
          "tau4Eri",
          "ups4Eri",
          "nav:7",
          "phiEri",
          "nav:5"
        ]
      ]
    },
    {
      "name": "PHOENIX",
      "labelPos": [
        353,
        -48
      ],
      "lines": [
        [
          "nav:2",
          "betPhe",
          "gamPhe"
        ],
        [
          "nav:2",
          "kapPhe"
        ]
      ]
    },
    {
      "name": "HYDRUS",
      "labelPos": [
        346,
        -70
      ],
      "lines": [
        [
          "alfHyi",
          "betHyi",
          "gamHyi",
          "alfHyi"
        ]
      ]
    }
  ];

  /** Quick zoom region views for exploring key navigational star groups. */
  const REGION_PRESETS = [
    {
      "id": "full",
      "label": "Full Sky",
      "shaCenter": 180,
      "decCenter": 0,
      "zoom": 1
    },
    {
      "id": "orion",
      "label": "Orion & Winter",
      "shaCenter": 270,
      "decCenter": 6,
      "zoom": 3.2
    },
    {
      "id": "dipper",
      "label": "Big Dipper & North",
      "shaCenter": 170,
      "decCenter": 62,
      "zoom": 2.8
    },
    {
      "id": "scorpius",
      "label": "Scorpius & Sgr",
      "shaCenter": 100,
      "decCenter": -28,
      "zoom": 3.4
    },
    {
      "id": "crux",
      "label": "Crux & Carina",
      "shaCenter": 195,
      "decCenter": -58,
      "zoom": 3
    },
    {
      "id": "summer",
      "label": "Summer Triangle",
      "shaCenter": 68,
      "decCenter": 28,
      "zoom": 3
    },
    {
      "id": "pegasus",
      "label": "Pegasus & Cas",
      "shaCenter": 340,
      "decCenter": 35,
      "zoom": 2.8
    }
  ];

  const OBSERVER_PRESETS = [
    { id: 'st-thomas',     label: 'St. Thomas, USVI',  latDeg: 18.3, latHemi: 'N', lonDeg: 64.9,  lonHemi: 'W' },
    { id: 'san-diego',     label: 'San Diego, CA',     latDeg: 32.7, latHemi: 'N', lonDeg: 117.2, lonHemi: 'W' },
    { id: 'san-francisco', label: 'San Francisco, CA', latDeg: 37.8, latHemi: 'N', lonDeg: 122.4, lonHemi: 'W' },
    { id: 'tahiti',        label: 'Tahiti',            latDeg: 17.5, latHemi: 'S', lonDeg: 149.6, lonHemi: 'W' }
  ];

  CelNav.StarChartData = {
    COMPANION_STARS,
    NAV_LABEL_LAYOUT,
    CONSTELLATIONS,
    REGION_PRESETS,
    OBSERVER_PRESETS
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
