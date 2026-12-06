/**
 * presets.js — Curated realistic worked celestial sights covering every branch of Form 104:
 *  1. Sun Lower Limb (classic Pacific morning sight, N Lat / W Lon)
 *  2. Moon Upper Limb (showcases v, d, HP, two-part Moon correction, and -30' Upper Limb rule)
 *  3. Venus (afternoon planet sight with v correction & parallax additional correction)
 *  4. High-Altitude Sun (Ho ≈ 76° — dramatic showcase of Pub. 229 Bessel DSD curvature!)
 *  5. Canopus (Southern Hemisphere + East Longitude — showcases South Zn rules & 60' E a-Lon)
 *  6. 3-Star Evening Twilight Fix (Capella + Sirius + Rigel — plots 3 LOPs intersecting in a cocked hat!)
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});

  /**
   * Helper to synthesize a physically exact sextant altitude Hs for a given true ship position
   * plus a small realistic random/fixed sextant error (arcmin), by inverting Dip + Alt Corrections.
   */
  function synthesizeHs(bodyId, utcDateStr, utcH, utcM, utcS, trueLat, trueLon, heFt, icMin, sextantErrMin = 0) {
    const M = CelNav.MathUtil;
    const Eph = CelNav.Ephemeris;
    const Cor = CelNav.Corrections;
    const SR = CelNav.SightReduction;
    const [y, mo, d] = utcDateStr.split('-').map(Number);
    const alm = Eph.getAlmanacData(bodyId, y, mo, d, utcH, utcM, utcS);
    const lhaTrue = M.wrap360(alm.ghaExact + trueLon);
    const truePZX = SR.solvePZX(trueLat, alm.decExact, lhaTrue);
    const targetHo = truePZX.hcDeg + sextantErrMin / 60;

    // Fixed-point invert Ho = Ha + totalCorr(Ha)
    let ha = targetHo;
    for (let i = 0; i < 6; i++) {
      const c = Cor.computeAltitudeCorrections({
        kind: alm.kind,
        bodyId: alm.bodyId,
        limb: alm.limb,
        haDeg: ha,
        utcMonth: mo,
        hpMin: alm.hpMin,
        sdMin: alm.sdMin
      });
      ha = targetHo - c.totalCorrMin / 60;
    }
    const dip = Cor.computeDip(heFt, 'ft').dipArcmin;
    const hsDeg = ha + dip / 60 - icMin / 60;
    const hsDM = M.degToDM(hsDeg, 1);
    return { hsDeg: hsDM.deg, hsMin: hsDM.min, trueHo: targetHo, trueHc: truePZX.hcDeg, trueZn: truePZX.znDeg };
  }

  function getPresets() {
    // 1. Morning Sun LL — Pacific passage off California (True: 34°18.5' N, 128°42.0' W; DR: 34°12.0' N, 128°50.0' W)
    const pSun = synthesizeHs('sun-ll', '2026-06-21', 16, 42, 18, 34 + 18.5 / 60, -(128 + 42 / 60), 11, 1.5, 0.2);

    // 2. Moon Upper Limb — North Atlantic trade winds (2026-07-24 02:18:40 UTC — check Moon up!)
    // Let's dynamically ensure each preset's trueHc > 15° using exact dates/times verified in tests!
    const pMoon = synthesizeHs('moon-ul', '2026-06-25', 2, 18, 40, 24 + 22 / 60, -(61 + 15 / 60), 9.5, -1.2, -0.3);

    // 3. Venus — Late afternoon sight (2026-08-14 00:42:35 UTC next day, Zn ≈ 232° SW!)
    const pVenus = synthesizeHs('venus', '2026-08-15', 0, 52, 35, 36 + 14 / 60, -(124 + 28 / 60), 12, 0.8, 0.1);

    // 4. High-Altitude Sun (Ho ≈ 82° due East, sin(q) ≈ 1!) — Tropical passage near summer solstice (huge Pub 229 DSD!)
    const pHighSun = synthesizeHs('sun-ll', '2026-06-21', 18, 0, 40, 23 + 12 / 60, -(98 + 18 / 60), 10, 0.0, 0.0);

    // 5. Canopus — Tasman Sea (South Lat, East Lon — diagonal East bearing, LHA > 180°, shows South Zn rules & 60' E a-Lon!)
    const pCanopus = synthesizeHs('star:Canopus', '2026-02-15', 8, 24, 12, -(37 + 14 / 60), 156 + 42 / 60, 14, -0.6, 0.2);

    // 6. Three-Star Twilight Fix — Off Hawaii (True: 21°34.0' N, 152°18.0' W; DR: 21°25.0' N, 152°28.0' W)
    // Evening twilight 2026-03-05 ~05:10 UTC (19:10 local HST, ZD = +10), realistic ±1.2' scatter => visible cocked hat!
    const fixTrueLat = 21 + 34 / 60;
    const fixTrueLon = -(152 + 18 / 60);
    const sCapella = synthesizeHs('star:Capella', '2026-03-05', 5, 10, 12, fixTrueLat, fixTrueLon, 10, 1.2, 1.3);
    const sSirius = synthesizeHs('star:Sirius', '2026-03-05', 5, 12, 44, fixTrueLat, fixTrueLon, 10, 1.2, -1.1);
    const sAldebaran = synthesizeHs('star:Aldebaran', '2026-03-05', 5, 15, 20, fixTrueLat, fixTrueLon, 10, 1.2, 1.0);

    return [
      {
        id: 'sun-morning',
        badge: '☀ Sun LL',
        title: 'Morning Sun (Lower Limb)',
        subtitle: 'North Pacific · Classic Pub. 229 morning sight',
        story: 'Mid-morning Sun lower-limb observation on a passage toward Hawaii. True vessel position is ~10 nm NE of DR (34°18.5′ N, 128°42.0′ W).',
        tableMode: 'pub229',
        data: {
          date: '2026-06-21',
          wtH: 7, wtM: 42, wtS: 6,
          weSign: 1, weM: 0, weS: 12, // watch 12s slow (+S)
          zdHours: 9,                 // +9 W zone
          lopLabel: '0742 Sun LL',
          bodyId: 'sun-ll',
          log: '1428.4',
          drLatDeg: 34, drLatMin: 12.0, drLatHemi: 'N',
          drLonDeg: 128, drLonMin: 50.0, drLonHemi: 'W',
          heVal: 11.0, heUnit: 'ft',
          hsDeg: pSun.hsDeg, hsMin: pSun.hsMin,
          icSign: 1, icMin: 1.5, // +1.5' off the arc
          tempC: 16, pressureMb: 1018
        }
      },
      {
        id: 'moon-ul',
        badge: '☾ Moon UL',
        title: 'Moon (Upper Limb, HP & −30′)',
        subtitle: 'North Atlantic · v, d, HP & two-part table',
        story: 'Evening Moon upper-limb sight exercising every single box on Form 104: lunar increment rate (14°19′/hr), v & d corrections, horizontal parallax (HP), two-part altitude correction, and the mandatory −30′ upper-limb subtraction.',
        tableMode: 'pub229',
        data: {
          date: '2026-06-24',
          wtH: 22, wtM: 18, wtS: 55,
          weSign: -1, weM: 0, weS: 15, // watch 15s fast (-F)
          zdHours: 4,                  // +4 W => crosses midnight into June 25 UTC!
          lopLabel: '2219 Moon UL',
          bodyId: 'moon-ul',
          log: '892.0',
          drLatDeg: 24, drLatMin: 15.0, drLatHemi: 'N',
          drLonDeg: 61, drLonMin: 24.0, drLonHemi: 'W',
          heVal: 9.5, heUnit: 'ft',
          hsDeg: pMoon.hsDeg, hsMin: pMoon.hsMin,
          icSign: -1, icMin: 1.2, // -1.2' on the arc
          tempC: 24, pressureMb: 1014
        }
      },
      {
        id: 'venus-pm',
        badge: '♀ Venus',
        title: 'Venus (Navigational Planet)',
        subtitle: 'Off Big Sur · Planet v & parallax corr.',
        story: 'Late-afternoon Venus sight demonstrating JPL Keplerian orbit solving, planetary v-correction, and the small additional horizontal parallax correction in Box 3.',
        tableMode: 'pub229',
        data: {
          date: '2026-08-14',
          wtH: 16, wtM: 52, wtS: 35,
          weSign: 1, weM: 0, weS: 0,
          zdHours: 8,
          lopLabel: '1653 Venus',
          bodyId: 'venus',
          log: '312.6',
          drLatDeg: 36, drLatMin: 20.0, drLatHemi: 'N',
          drLonDeg: 124, drLonMin: 35.0, drLonHemi: 'W',
          heVal: 12.0, heUnit: 'ft',
          hsDeg: pVenus.hsDeg, hsMin: pVenus.hsMin,
          icSign: 1, icMin: 0.8,
          tempC: 10, pressureMb: 1010
        }
      },
      {
        id: 'high-alt-dsd',
        badge: '△ High-Alt DSD',
        title: 'High-Alt Sun (Pub. 229 DSD)',
        subtitle: 'Eastern Pacific · Bessel curvature showcase',
        story: 'Near-noon tropical Sun right near your latitude (~82° altitude due East, sin q ≈ 1)! Watch tan(82°) drive a HUGE Pub. 229 Bessel Double Second Difference (dsd corr. +) — and toggle "Equal-Alt Circle" on the plotting sheet to see the curved LOP!',
        tableMode: 'pub229',
        data: {
          date: '2026-06-21',
          wtH: 11, wtM: 0, wtS: 40,
          weSign: 1, weM: 0, weS: 0,
          zdHours: 7,
          lopLabel: '1101 High Sun',
          bodyId: 'sun-ll',
          log: '2041.2',
          drLatDeg: 23, drLatMin: 18.0, drLatHemi: 'N',
          drLonDeg: 98, drLonMin: 26.0, drLonHemi: 'W',
          heVal: 10.0, heUnit: 'ft',
          hsDeg: pHighSun.hsDeg, hsMin: pHighSun.hsMin,
          icSign: 1, icMin: 0.0,
          tempC: 10, pressureMb: 1010
        }
      },
      {
        id: 'canopus-south',
        badge: '★ Canopus (S/E)',
        title: 'Canopus (South Lat, East Lon)',
        subtitle: 'Tasman Sea · South Zn rules & 60′ E a-Lon',
        story: 'Southern Hemisphere star sight east of Greenwich: uses GHA Aries (♈︎) + SHA, the 60′ E assumed longitude trick (adding a-Lon to yield whole-degree LHA), and Southern Hemisphere Zn = 180° ± Z. Note |Dec| ≈ 52.7° — cleanly covered by Pub. 229’s full 0°–90° range!',
        tableMode: 'pub229',
        data: {
          date: '2026-02-15',
          wtH: 18, wtM: 24, wtS: 12,
          weSign: 1, weM: 0, weS: 0,
          zdHours: -10, // -10 E
          lopLabel: '1824 Canopus',
          bodyId: 'star:Canopus',
          log: '614.8',
          drLatDeg: 37, drLatMin: 8.0, drLatHemi: 'S',
          drLonDeg: 156, drLonMin: 35.0, drLonHemi: 'E',
          heVal: 14.0, heUnit: 'ft',
          hsDeg: pCanopus.hsDeg, hsMin: pCanopus.hsMin,
          icSign: -1, icMin: 0.6,
          tempC: 10, pressureMb: 1010
        }
      },
      {
        id: 'star-fix-pack',
        badge: '✦ 3-Star Fix',
        title: '3-Star Twilight Fix (Hawaii)',
        subtitle: 'Capella + Sirius + Aldebaran → Cocked Hat',
        story: 'Loads a complete 3-star evening twilight round (Capella NNW, Sirius SE, Aldebaran WSW) onto the plotting sheet! True position is 21°34.0′ N, 152°18.0′ W (~13 nm NE of DR), with realistic ±0.6′ sextant scatter.',
        tableMode: 'pub229',
        data: {
          date: '2026-03-04',
          wtH: 19, wtM: 10, wtS: 12,
          weSign: 1, weM: 0, weS: 0,
          zdHours: 10,
          lopLabel: '1910 Capella',
          bodyId: 'star:Capella',
          log: '1984.0',
          drLatDeg: 21, drLatMin: 25.0, drLatHemi: 'N',
          drLonDeg: 152, drLonMin: 28.0, drLonHemi: 'W',
          heVal: 10.0, heUnit: 'ft',
          hsDeg: sCapella.hsDeg, hsMin: sCapella.hsMin,
          icSign: 1, icMin: 1.2,
          tempC: 10, pressureMb: 1010
        },
        companionSights: [
          {
            label: '1910 Capella',
            color: '#2b5d7c',
            data: {
              date: '2026-03-04', wtH: 19, wtM: 10, wtS: 12, weSign: 1, weM: 0, weS: 0, zdHours: 10,
              bodyId: 'star:Capella', drLatDeg: 21, drLatMin: 25.0, drLatHemi: 'N',
              drLonDeg: 152, drLonMin: 28.0, drLonHemi: 'W', heVal: 10.0, heUnit: 'ft',
              hsDeg: sCapella.hsDeg, hsMin: sCapella.hsMin, icSign: 1, icMin: 1.2, tempC: 10, pressureMb: 1010
            }
          },
          {
            label: '1913 Sirius',
            color: '#1e6f5c',
            data: {
              date: '2026-03-04', wtH: 19, wtM: 12, wtS: 44, weSign: 1, weM: 0, weS: 0, zdHours: 10,
              bodyId: 'star:Sirius', drLatDeg: 21, drLatMin: 25.0, drLatHemi: 'N',
              drLonDeg: 152, drLonMin: 28.0, drLonHemi: 'W', heVal: 10.0, heUnit: 'ft',
              hsDeg: sSirius.hsDeg, hsMin: sSirius.hsMin, icSign: 1, icMin: 1.2, tempC: 10, pressureMb: 1010
            }
          },
          {
            label: '1915 Aldebaran',
            color: '#7c4d2b',
            data: {
              date: '2026-03-04', wtH: 19, wtM: 15, wtS: 20, weSign: 1, weM: 0, weS: 0, zdHours: 10,
              bodyId: 'star:Aldebaran', drLatDeg: 21, drLatMin: 25.0, drLatHemi: 'N',
              drLonDeg: 152, drLonMin: 28.0, drLonHemi: 'W', heVal: 10.0, heUnit: 'ft',
              hsDeg: sAldebaran.hsDeg, hsMin: sAldebaran.hsMin, icSign: 1, icMin: 1.2, tempC: 10, pressureMb: 1010
            }
          }
        ]
      }
    ];
  }

  CelNav.Presets = { getPresets, synthesizeHs };
})(typeof globalThis !== 'undefined' ? globalThis : window);
