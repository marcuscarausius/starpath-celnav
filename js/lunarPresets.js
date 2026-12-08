/**
 * lunarPresets.js — Six physically consistent, real-sky 2026 worked Lunar Distance presets
 * synthesized strictly backwards from true orbital ephemerides (including dip, refraction,
 * parallax, Moon augmented SD, Sun orbital SD, Table 6 low-altitude oblique contraction,
 * and a realistic deliberate chronometer Watch Error so learners watch Stark's form recover
 * the true GMT & longitude!).
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const Eph = CelNav.Ephemeris;
  const Cor = CelNav.Corrections;
  const SR = CelNav.SightReduction;
  const LE = CelNav.LunarEngine;

  /**
   * Backward physical synthesizer: given a true UTC date/time, true ship position, companion body,
   * limb conventions, height of eye, and sextant errors, synthesize exact realistic sextant readings:
   *   Hs_Moon, Hs_Other, and Ds (sextant lunar distance)!
   */
  function synthesizeLunarSight(spec) {
    const {
      utcYear, utcMonth, utcDay, trueH, trueM, trueS,
      trueLatDeg, trueLonEastDeg,
      otherBodyId,
      heVal = 10, heUnit = 'ft',
      icMin = 0, instErrMin = 0,
      moonAltLimb = 'LL', otherAltLimb = 'LL',
      moonDistLimb = 'near',
      tempC = 10, pressureMb = 1010
    } = spec;

    const dT = Eph.deltaT(utcYear, utcMonth);
    const jdTrue = Eph.julianDate(utcYear, utcMonth, utcDay, trueH, trueM, trueS);
    const moon = LE.getBodyAtJD('moon', jdTrue, dT);
    const other = LE.getBodyAtJD(otherBodyId, jdTrue, dT);

    // True geocentric altitudes & azimuths at true ship position
    const pzxM = SR.solvePZX(trueLatDeg, moon.dec, M.wrap360(moon.gha + trueLonEastDeg));
    const pzxO = SR.solvePZX(trueLatDeg, other.dec, M.wrap360(other.gha + trueLonEastDeg));
    const znM = pzxM.znDeg;
    const znO = pzxO.znDeg;

    // Invert geocentric Hc -> apparent center altitudes Ma, Sa
    const wwM = LE.computeWrongWay({ kind: 'moon', hcDeg: pzxM.hcDeg, hpMin: moon.hp, tempC, pressureMb });
    const wwO = LE.computeWrongWay({ kind: other.kind, hcDeg: pzxO.hcDeg, hpMin: other.hp, tempC, pressureMb });
    const maTrue = wwM.appAltDeg;
    const saTrue = wwO.appAltDeg;

    // Exact apparent center-to-center distance Da using identical zenith azimuth difference dZ!
    const dZ = Math.abs(M.wrap180(znM - znO));
    const cosDa = Math.max(-1, Math.min(1, M.sinD(maTrue) * M.sinD(saTrue) + M.cosD(maTrue) * M.cosD(saTrue) * M.cosD(dZ)));
    const daTrue = M.acosD(cosDa);

    // Exact limb corrections (Tables 4, 5, 6) to invert Da -> raw sextant Ds
    const t4 = LE.computeMoonAugSD(maTrue, moon.hp, tempC, pressureMb);
    const t5 = other.kind === 'sun' ? other.sd : 0;
    const t6M = LE.computeObliqueContraction(maTrue, saTrue, daTrue, t4.sdAug, tempC, pressureMb);
    const t6S = other.kind === 'sun'
      ? LE.computeObliqueContraction(saTrue, maTrue, daTrue, t5, tempC, pressureMb)
      : { contractionMin: 0 };
    const netSdMin = t4.sdAug + t5 - (t6M.contractionMin + t6S.contractionMin);
    const limbSign = moonDistLimb === 'far' ? -1 : 1;
    // Da = Ds + icMin + instErrMin + limbSign * netSdMin => Ds = Da - icMin - instErrMin - limbSign * netSdMin
    const dsTrue = daTrue - (icMin + instErrMin + limbSign * netSdMin) / 60;

    // Invert Ma, Sa -> measured sextant limb altitudes Hs_Moon, Hs_Other
    const dipMin = Cor.computeDip(heVal, heUnit).dipArcmin;
    const sdMoonAlt = (moonAltLimb === 'UL' ? -1 : 1) * t4.sdAug;
    const sdOtherAlt = other.kind === 'sun' ? ((otherAltLimb === 'UL' ? -1 : 1) * other.sd) : 0;
    const hsMoon = maTrue - (icMin - dipMin + sdMoonAlt) / 60;
    const hsOther = saTrue - (icMin - dipMin + sdOtherAlt) / 60;

    // Helper for Page 3 bracketed altitudes (1st alt before, last alt after)
    const hsMoonAtOffset = (dtSec) => {
      const jd = jdTrue + dtSec / 86400;
      const mP = LE.getBodyAtJD('moon', jd, dT);
      const pzx = SR.solvePZX(trueLatDeg, mP.dec, M.wrap360(mP.gha + trueLonEastDeg));
      const ww = LE.computeWrongWay({ kind: 'moon', hcDeg: pzx.hcDeg, hpMin: mP.hp, tempC, pressureMb });
      const sdA = (moonAltLimb === 'UL' ? -1 : 1) * LE.computeMoonAugSD(ww.appAltDeg, mP.hp, tempC, pressureMb).sdAug;
      return ww.appAltDeg - (icMin - dipMin + sdA) / 60;
    };

    return {
      dsDeg: M.roundTo(dsTrue * 60, 1) / 60,
      hsMoonDeg: M.roundTo(hsMoon * 60, 1) / 60,
      hsOtherDeg: M.roundTo(hsOther * 60, 1) / 60,
      trueDistDeg: LE.exactAngularDistance(moon.gha, moon.dec, other.gha, other.dec),
      hsMoonAtOffset
    };
  }

  function makeDM(degVal) {
    const dm = M.degToDM(Math.abs(degVal), 1);
    return { deg: dm.deg, min: dm.min };
  }

  function getPresets() {
    const specs = [
      {
        id: 'sun-moon-classic',
        badge: '☀☾ Sun–Moon (Near)',
        title: 'Classic Afternoon Sun–Moon Lunar (Measured Hs, Ma > Sa)',
        subtitle: 'North Pacific · Watch slow by +1m 24s · Right (+) column',
        story: 'You are mid-Pacific with a drifting ship’s watch (actually 1m 24s slow). You measure Moon–Sun Near Limbs (Ds) and both sea-horizon altitudes (Option 1 · Table 1). Watch Stark’s Tables 2–8 clear the distance and catch the exact +1m 24s watch error!',
        trueSpec: {
          utcYear: 2026, utcMonth: 1, utcDay: 23, trueH: 22, trueM: 34, trueS: 18,
          trueLatDeg: 34.2, trueLonEastDeg: -128.8, otherBodyId: 'sun',
          heVal: 12, heUnit: 'ft', icMin: 1.4, instErrMin: 0.0,
          moonAltLimb: 'LL', otherAltLimb: 'LL', moonDistLimb: 'near',
          tempC: 14, pressureMb: 1016
        },
        watchOffsetSec: -84, // watch reads 22:32:54 (84s slow -> Lunar GMT - Watch GMT = +1m 24s!)
        altSource: 'measured',
        drLatDeg: 34.2, drLonEastDeg: -128.45 // slightly East due to unknown slow watch
      },
      {
        id: 'regulus-star-ww',
        badge: '★ Regulus (No Horizon · WW)',
        title: 'Night Moon–Regulus Lunar (Far Limb · Computed Hc / Wrong-Way)',
        subtitle: 'No Horizon · Star SHA + GHA ♈︎ · Left (−) column',
        story: 'At night with no visible sea horizon, you measure Moon Far Limb to Regulus (Ds) and switch to Option 2 (Computed Hc + Stark’s “Wrong Way” WWP & WWRef tables). Notice Sa > Ma routes into the left (−) column and Page 2 activates the Star SHA + GHA ♈︎ block!',
        trueSpec: {
          utcYear: 2026, utcMonth: 1, utcDay: 3, trueH: 12, trueM: 34, trueS: 18,
          trueLatDeg: 28.5, trueLonEastDeg: -145.3, otherBodyId: 'star:Regulus',
          heVal: 10, heUnit: 'ft', icMin: -1.2, instErrMin: 0.0,
          moonAltLimb: 'LL', otherAltLimb: 'center', moonDistLimb: 'far',
          tempC: 18, pressureMb: 1014
        },
        watchOffsetSec: 112, // watch reads 12:36:10 (1m 52s fast -> Watch Error = -1m 52s!)
        altSource: 'computed',
        drLatDeg: 28.45, drLonEastDeg: -145.75
      },
      {
        id: 'jupiter-decr',
        badge: '♃ Moon–Jupiter (Decr.)',
        title: 'Moon–Jupiter Lunar (Rapidly Decreasing Distance · −37.5′/hr)',
        subtitle: 'Perigee Moon (HP 60.8′) · Fast −37.5′/hr lunar clock',
        story: 'Near lunar perigee (HP = 60.8′), the Moon closes on bright Jupiter at a brisk 37.5′ per hour (D#2 < D#1). Higher lunar speed means higher timing precision: 0.1′ of distance error is only 9.6 seconds of GMT!',
        trueSpec: {
          utcYear: 2026, utcMonth: 1, utcDay: 1, trueH: 4, trueM: 34, trueS: 18,
          trueLatDeg: 36.4, trueLonEastDeg: -125.5, otherBodyId: 'jupiter',
          heVal: 11, heUnit: 'ft', icMin: 0.8, instErrMin: -0.2,
          moonAltLimb: 'UL', otherAltLimb: 'center', moonDistLimb: 'near',
          tempC: 11, pressureMb: 1012
        },
        watchOffsetSec: -55, // watch slow by 55s
        altSource: 'measured',
        drLatDeg: 36.4, drLonEastDeg: -125.27
      },
      {
        id: 'low-moon-table6',
        badge: '⚠ Low Moon (Table 6!)',
        title: 'Low-Altitude Moon–Sun Lunar — Stark Table 6 Oblique Contraction',
        subtitle: 'Bermuda · Moon at 6.1° directly under Sun · Table 6 = −0.36′',
        story: 'With the Moon barely 6° above the horizon directly beneath the Sun (θ ≈ 2° from vertical), differential atmospheric refraction visibly flattens the Moon’s vertical radius by 0.36′. Without Table 6, your computed GMT would be off by 44 seconds (11 nm of longitude)!',
        trueSpec: {
          utcYear: 2026, utcMonth: 3, utcDay: 15, trueH: 18, trueM: 34, trueS: 18,
          trueLatDeg: 32.0, trueLonEastDeg: -64.5, otherBodyId: 'sun',
          heVal: 9, heUnit: 'ft', icMin: 0.5, instErrMin: 0.0,
          moonAltLimb: 'UL', otherAltLimb: 'LL', moonDistLimb: 'near',
          tempC: 18, pressureMb: 1018
        },
        watchOffsetSec: -38, // watch slow by 38s
        altSource: 'measured',
        drLatDeg: 32.0, drLonEastDeg: -64.34
      },
      {
        id: 'venus-daylight',
        badge: '♀ Daylight Venus (p)',
        title: 'Daylight Moon–Venus Lunar (Table 3 Planet Parallax p = 0.30′)',
        subtitle: 'Hawaii · Venus HP p active in Table 3',
        story: 'Venus at gibbous elongation shines bright enough to spot in daylight and has a measurable Horizontal Parallax (p = 0.30′) that enters Table 3’s Venus/Mars column. Watch Table 3 adjust both c_S and Q_3 automatically!',
        trueSpec: {
          utcYear: 2026, utcMonth: 9, utcDay: 9, trueH: 0, trueM: 34, trueS: 18,
          trueLatDeg: 22.4, trueLonEastDeg: -158.2, otherBodyId: 'venus',
          heVal: 14, heUnit: 'ft', icMin: -0.6, instErrMin: 0.0,
          moonAltLimb: 'LL', otherAltLimb: 'center', moonDistLimb: 'near',
          tempC: 24, pressureMb: 1015
        },
        watchOffsetSec: 68, // watch fast by 1m 08s
        altSource: 'measured',
        drLatDeg: 22.4, drLonEastDeg: -158.48
      },
      {
        id: 'aldebaran-page3',
        badge: '⏱ Solo Bracketed (p.3)',
        title: 'Single-Observer Bracketed Altitudes (Page 3 Form + Moon–Aldebaran)',
        subtitle: 'North Atlantic · Uses Robert Eno’s Page 3 Table 8 & Table 7 form',
        story: 'Shooting solo at sea, you measured Moon altitude 4m 12s BEFORE and 5m 08s AFTER your Moon–Aldebaran distance. Scroll to Section 5 (Stark Form Page 3) to see Table 8 and Table 7 interpolate Moon Hs to the exact common time!',
        trueSpec: {
          utcYear: 2026, utcMonth: 1, utcDay: 3, trueH: 22, trueM: 34, trueS: 18,
          trueLatDeg: 41.2, trueLonEastDeg: -42.6, otherBodyId: 'star:Aldebaran',
          heVal: 10, heUnit: 'ft', icMin: 1.0, instErrMin: 0.0,
          moonAltLimb: 'LL', otherAltLimb: 'center', moonDistLimb: 'near',
          tempC: 8, pressureMb: 1006
        },
        watchOffsetSec: -96, // watch slow by 1m 36s
        altSource: 'measured',
        drLatDeg: 41.2, drLonEastDeg: -42.2,
        page3Bracket: { beforeSec: -252, afterSec: 308 } // -4m 12s, +5m 08s
      }
    ];

    return specs.map((sp) => {
      const ts = sp.trueSpec;
      const synth = synthesizeLunarSight(ts);
      const watchSecTotal = ts.trueH * 3600 + ts.trueM * 60 + ts.trueS + sp.watchOffsetSec;
      const wgH = Math.floor(watchSecTotal / 3600);
      const wgM = Math.floor((watchSecTotal % 3600) / 60);
      const wgS = Math.round(watchSecTotal % 60);

      const drLatDM = makeDM(sp.drLatDeg);
      const drLonDM = makeDM(sp.drLonEastDeg);
      const dsDM = makeDM(synth.dsDeg);
      const hsMDM = makeDM(synth.hsMoonDeg);
      const hsODM = makeDM(synth.hsOtherDeg);

      // Page 3 bracketed times/altitudes (use preset's bracket if given, else sensible default)
      const bBefore = sp.page3Bracket ? sp.page3Bracket.beforeSec : -240;
      const bAfter = sp.page3Bracket ? sp.page3Bracket.afterSec : 300;
      const t1Sec = watchSecTotal + bBefore;
      const t2Sec = watchSecTotal + bAfter;
      const h1DM = makeDM(synth.hsMoonAtOffset(bBefore));
      const h2DM = makeDM(synth.hsMoonAtOffset(bAfter));

      return {
        id: sp.id,
        badge: sp.badge,
        title: sp.title,
        subtitle: sp.subtitle,
        story: sp.story,
        trueGmtStr: `${M.pad2(ts.trueH)}h ${M.pad2(ts.trueM)}m ${M.pad2(ts.trueS)}s`,
        expectedWatchErrSec: -sp.watchOffsetSec,
        openPage3: Boolean(sp.page3Bracket),
        data: {
          date: `${ts.utcYear}-${M.pad2(ts.utcMonth)}-${M.pad2(ts.utcDay)}`,
          watchGmtH: wgH,
          watchGmtM: wgM,
          watchGmtS: wgS,
          precedingHourAuto: true,
          otherBodyId: ts.otherBodyId,
          altSource: sp.altSource,
          drLatDeg: drLatDM.deg, drLatMin: drLatDM.min, drLatHemi: sp.drLatDeg < 0 ? 'S' : 'N',
          drLonDeg: drLonDM.deg, drLonMin: drLonDM.min, drLonHemi: sp.drLonEastDeg < 0 ? 'W' : 'E',
          heVal: ts.heVal, heUnit: ts.heUnit,
          icSign: ts.icMin < 0 ? -1 : 1, icMin: Math.abs(ts.icMin),
          instSign: ts.instErrMin < 0 ? -1 : 1, instErrMin: Math.abs(ts.instErrMin),
          moonAltLimb: ts.moonAltLimb,
          otherAltLimb: ts.otherAltLimb,
          moonDistLimb: ts.moonDistLimb,
          hsMoonDeg: hsMDM.deg, hsMoonMin: hsMDM.min,
          hsOtherDeg: hsODM.deg, hsOtherMin: hsODM.min,
          dsDeg: dsDM.deg, dsMin: dsDM.min,
          tempC: ts.tempC, pressureMb: ts.pressureMb,
          p3: {
            bodyTarget: 'moon',
            t1H: Math.floor(t1Sec / 3600), t1M: Math.floor((t1Sec % 3600) / 60), t1S: Math.round(t1Sec % 60),
            tObsH: wgH, tObsM: wgM, tObsS: wgS,
            t2H: Math.floor(t2Sec / 3600), t2M: Math.floor((t2Sec % 3600) / 60), t2S: Math.round(t2Sec % 60),
            h1D: h1DM.deg, h1M: h1DM.min,
            h2D: h2DM.deg, h2M: h2DM.min
          }
        }
      };
    });
  }

  CelNav.LunarPresets = {
    synthesizeLunarSight,
    getPresets
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
