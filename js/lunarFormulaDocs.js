/**
 * lunarFormulaDocs.js — Live-substituted inline Formula & Mini-Table cards placed directly
 * beneath each section of the Stark Lunar Distance worksheet (Sections 1–5), visually linked
 * via callout tags (L1a–L5a) with synchronized hover/click coral highlighting.
 */
(function (root) {
  'use strict';
  const CelNav = (root.CelNav = root.CelNav || {});
  const M = CelNav.MathUtil;
  const LE = CelNav.LunarEngine;
  const LTG = CelNav.LunarTableGen;

  const frac = (num, den) =>
    `<span class="mfrac"><span class="mnum">${num}</span><span class="mden">${den}</span></span>`;

  function card(linkId, sourceKind, title, subtitle, bodyHtml, extraClass = '') {
    const kindMeta = {
      calc: { icon: '=', lbl: 'Calculation' },
      table: { icon: 'ƒ', lbl: 'Table Formula' },
      copy: { icon: '↳', lbl: 'Carried' }
    }[sourceKind] || { icon: 'ƒ', lbl: 'Formula' };

    return `
      <section class="fcard fcard-${sourceKind} ${extraClass}" data-flink="${linkId}">
        <header class="fcard-head">
          <span class="ftag ftag-${sourceKind}">${linkId}</span>
          <div class="fcard-titles">
            <h4>${title}</h4>
            ${subtitle ? `<div class="fcard-sub">${subtitle}</div>` : ''}
          </div>
          <span class="fcard-kind kind-${sourceKind}">${kindMeta.icon} ${kindMeta.lbl}</span>
        </header>
        <div class="fcard-body">${bodyHtml}</div>
      </section>`;
  }

  /** SECTION 1 FORMULAE: [L1a] Table 1 or WWP/WWRef, [L1b] Tables 2 & 3 + Q zero-shift, [L1c] Ma~Sa -> H~H */
  function renderSec1Formulas(ctx) {
    const { params, otherWatch, t1Moon, t1Other, wwMoon, wwOther } = ctx;
    const isComp = params.altSource === 'computed';

    const c1aBody = isComp
      ? `
        <p class="f-prose">No sea horizon needed! Starting from <strong>computed true altitudes</strong> <code>H<sub>c</sub></code> (at approximate DR Lat/Lon &amp; Watch GMT), Stark’s <strong>“Wrong Way” tables</strong> invert normal altitude corrections to recover apparent center altitudes <code>M<sub>a</sub></code> and <code>S<sub>a</sub></code>.</p>
        <div class="eq-box">
          <div class="eq-label">Option 2: Wrong-Way Parallax (WWP) &amp; Refraction (WWRef)</div>
          <div class="eq-main">H<sub>1</sub> + arcsin(sin HP&thinsp;cos H<sub>1</sub>) = H<sub>c</sub> &nbsp;⇒&nbsp; WWP = H<sub>1</sub> − H<sub>c</sub> &lt; 0</div>
          <div class="eq-main">H<sub>app</sub> − R(H<sub>app</sub>) = H<sub>1</sub> &nbsp;⇒&nbsp; WWRef = H<sub>app</sub> − H<sub>1</sub> &gt; 0</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>Moon H<sub>c</sub></strong> = ${M.fmtDM(ctx.pzxMoon.hcDeg, 1)} &nbsp;→&nbsp; WWP = <strong>${M.fmtSignedMin(wwMoon.wwpMin, 1)}</strong>, WWRef = <strong>${M.fmtSignedMin(wwMoon.wwrefMin, 1)}</strong> ⇒ <strong>M<sub>a</sub> = ${M.fmtDM(ctx.maDeg, 1)}</strong></div>
            <div class="eq-row"><strong>${otherWatch.label} H<sub>c</sub></strong> = ${M.fmtDM(ctx.pzxOther.hcDeg, 1)} &nbsp;→&nbsp; WWRef${ctx.pOtherUsed > 0 ? ' (net −PA)' : ''} = <strong>${M.fmtSignedMin(wwOther.wwrefMin, 1)}</strong> ⇒ <strong>S<sub>a</sub> = ${M.fmtDM(ctx.saDeg, 1)}</strong></div>
          </div>
        </div>
        <p class="f-note"><strong>Why approximate DR suffices:</strong> Altitudes only control refraction &amp; parallax projection onto the distance arc. A 30′ altitude error shifts cleared <code>D</code> by only ~<code>0.05′</code>!</p>
        <details class="tbl-fold">
          <summary>Show generated Stark W.W.P. &amp; W.W.Ref Tables around H<sub>c</sub></summary>
          ${LTG.renderWrongWayMini(ctx)}
        </details>
      `
      : `
        <p class="f-prose">Converts raw sextant limb altitudes <code>H<sub>s</sub></code> into <strong>apparent altitudes of the centers</strong> (<code>S<sub>a</sub></code>, <code>M<sub>a</sub></code>) by removing Index Correction, Horizon Dip, and limb semidiameter — stopping <em>before</em> refraction and parallax (handled in Tables 2 &amp; 3).</p>
        <div class="eq-box">
          <div class="eq-label">Option 1: Measured Altitudes + Stark Table 1</div>
          <div class="eq-main">H<sub>app</sub> = H<sub>s</sub> + IC − 0.97′√h<sub>ft</sub> ± SD<sub>limb</sub></div>
          <div class="eq-sub">
            <div class="eq-row"><strong>DIP</strong> (HE = ${params.heVal} ${params.heUnit}) = −${t1Moon.dip.dipArcmin.toFixed(2)}′ &nbsp;·&nbsp; <strong>IC</strong> = ${M.fmtSignedMin(params.icMin, 1)}</div>
            <div class="eq-row"><strong>${otherWatch.label}</strong>: ${M.fmtDM(params.hsOtherDeg, 1)} ${M.fmtSignedMin(ctx.saCorrUsedMin, 1)} (${t1Other.sdNote}) = <strong>S<sub>a</sub> ${M.fmtDM(ctx.saDeg, 1)}</strong></div>
            <div class="eq-row"><strong>Moon (${params.moonAltLimb})</strong>: ${M.fmtDM(params.hsMoonDeg, 1)} ${M.fmtSignedMin(ctx.maCorrUsedMin, 1)} (${t1Moon.sdNote}) = <strong>M<sub>a</sub> ${M.fmtDM(ctx.maDeg, 1)}</strong></div>
          </div>
        </div>
        <details class="tbl-fold">
          <summary>Show generated Stark Table 1 around HE = ${params.heVal} ${params.heUnit}</summary>
          ${LTG.renderTable1Mini(ctx)}
        </details>
      `;

    const c1a = card(
      'L1a',
      'table',
      isComp ? 'Computed Hc → Sa, Ma (WWP & WWRef)' : 'Measured Hs → Sa, Ma (Table 1)',
      isComp ? 'Applies to: Hc, WWP, WWRef → Sa & Ma' : 'Applies to: Hs, Table 1 → Sa & Ma',
      c1aBody
    );

    const { t2, t3 } = ctx;
    const c1b = card(
      'L1b',
      'table',
      'Refraction, Parallax & Zero-Shifted Q (Tables 2 & 3)',
      'Applies to: HP, Table 2 (main + sidebar), Table 3 → Sum & Q',
      `
        <p class="f-prose">Every body’s vertical shift alters both <code>H~H</code> and the spherical cosine scaling factor <code>Q = −log<sub>10</sub>(cos M·cos S / cos M<sub>a</sub>·cos S<sub>a</sub>)</code>. Stark splits <code>Q</code> cleanly into Table 2 (Moon) and Table 3 (Other Body) with a sixth decimal place after a comma.</p>
        <div class="eq-box">
          <div class="eq-main">c<sub>M</sub> = PA<sub>M</sub> − R(M<sub>a</sub>) &gt; 0, &nbsp;&nbsp; c<sub>S</sub> = R(S<sub>a</sub>) − PA<sub>S</sub> ≥ 0</div>
          <div class="eq-main">Q<sub>2</sub> = −log<sub>10</sub>${frac('cos M', 'cos M<sub>a</sub>')} − 0.000127, &nbsp;&nbsp; Q<sub>3</sub> = −log<sub>10</sub>${frac('cos S', 'cos S<sub>a</sub>')} + 0.000127</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>Table 2 (Moon, HP ${t2.hpBase}′ + ${t2.hpRem.toFixed(1)}′)</strong>: PA = +${t2.paMin.toFixed(2)}′, R = −${t2.refMin.toFixed(2)}′ ⇒ c<sub>M</sub> = <strong>${t2.mainCorrMin.toFixed(2)}′ + ${t2.remCorrMin.toFixed(2)}′ = ${t2.totalCorrMin.toFixed(2)}′</strong></div>
            <div class="eq-row"><strong>Table 2 Q<sub>2</sub></strong>: exact ${LE.fmtQStark(t2.qExactMoon)} − 12,7 = <strong>${LE.fmtQStark(ctx.t2MainQ)} + ${LE.fmtQStark(ctx.t2RemQ)}</strong> <span class="eq-ann">(×10⁻⁵)</span></div>
            <div class="eq-row"><strong>Table 3 (${otherWatch.label})</strong>: R = ${t3.refMin.toFixed(2)}′, PA = ${t3.paMin.toFixed(2)}′ ⇒ c<sub>S</sub> = <strong>${t3.corrMin.toFixed(2)}′</strong>, Q<sub>3</sub> = ${LE.fmtQStark(t3.qExactOther)} + 12,7 = <strong>${LE.fmtQStark(ctx.t3Q)}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>Sum c<sub>M</sub> + c<sub>S</sub></strong> = ${ctx.sumCMin.toFixed(2)}′ (round: <strong>${ctx.sumCRoundedMin.toFixed(1)}′</strong>) &nbsp;·&nbsp; <strong>Q = Q<sub>2</sub> + Q<sub>3</sub></strong> = <strong>${LE.fmtQStark(ctx.sumQ)}</strong> <span class="eq-ann">(±12,7 cancels identically!)</span></div>
          </div>
        </div>
        <p class="f-note"><strong>Stark’s 12,7 trick:</strong> Because <code>R(s) ≈ R<sub>0</sub> cot s</code>, <code>−log<sub>10</sub>(cos S / cos s) ≈ −R<sub>0</sub>/ln(10) ≈ −0.000127</code> is always negative but never deeper than <code>−12,7</code>. Shifting Table 3 by <code>+12,7</code> and Table 2 by <code>−12,7</code> makes every single entry positive so you only ever <em>add</em>!</p>
        <details class="tbl-fold">
          <summary>Show generated Table 2 (Moon + HP sidebar) &amp; Table 3 (${otherWatch.label})</summary>
          ${LTG.renderTable2Mini(ctx)}
          ${LTG.renderTable3Mini(ctx)}
        </details>
      `
    );

    const isRight = ctx.altCol === 'ma-greater';
    const c1c = card(
      'L1c',
      'calc',
      'Altitude Difference Shift: Ma ~ Sa → H ~ H',
      'Applies to: Subtract lesser, Ma~Sa, ± rounded Table 2+3 → H~H',
      `
        <p class="f-prose">Geocentric parallax lifts the <strong>Moon UP</strong> (<code>M = M<sub>a</sub> + c<sub>M</sub></code>), while atmospheric refraction drops the <strong>Other Body DOWN</strong> (<code>S = S<sub>a</sub> − c<sub>S</sub></code>). Both effects move the two bodies in <em>opposite</em> vertical directions, so their separation changes by the <strong>sum</strong> <code>C = c<sub>M</sub> + c<sub>S</sub></code>:</p>
        <div class="eq-box">
          <div class="eq-main">If M<sub>a</sub> &gt; S<sub>a</sub> (right col): &nbsp; H~H = (M<sub>a</sub> − S<sub>a</sub>) <strong>+</strong> (c<sub>M</sub> + c<sub>S</sub>)</div>
          <div class="eq-main">If S<sub>a</sub> &gt; M<sub>a</sub> (left col): &nbsp;&nbsp; H~H = |(S<sub>a</sub> − M<sub>a</sub>) <strong>−</strong> (c<sub>M</sub> + c<sub>S</sub>)|</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>Active branch:</strong> ${isRight ? 'Right column (<strong>M<sub>a</sub> &gt; S<sub>a</sub></strong> → Moon is higher, so lifting Moon &amp; lowering body <em>widens</em> gap: <strong>ADD +</strong>)' : 'Left column (<strong>S<sub>a</sub> ≥ M<sub>a</sub></strong> → Other body is higher, so lifting Moon &amp; lowering body <em>narrows</em> gap: <strong>SUBTRACT −</strong>)'}</div>
            <div class="eq-row"><strong>M<sub>a</sub> ~ S<sub>a</sub></strong> = |${M.fmtDM(ctx.maDeg, 1)} − ${M.fmtDM(ctx.saDeg, 1)}| = <strong>${M.fmtDM(ctx.maSimSaDeg, 1)}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>H ~ H</strong> = ${M.fmtDM(ctx.maSimSaDeg, 1)} ${isRight ? '+' : '−'} ${ctx.sumCRoundedMin.toFixed(1)}′ = <strong>${M.fmtDM(ctx.hhDeg, 1)}</strong>${ctx.moonOvertookOther ? ' <span class="eq-warn">(Moon overtook other body in true altitude!)</span>' : ''}</div>
          </div>
        </div>
        <div class="kv-mini">
          <span>True Moon M: <b>${M.fmtDM(t2.mTrueDeg, 1)}</b></span>
          <span>True ${otherWatch.label} S: <b>${M.fmtDM(t3.sTrueDeg, 1)}</b></span>
          <span>Exact |M−S|: <b>${M.fmtDM(Math.abs(t2.mTrueDeg - t3.sTrueDeg), 1)}</b></span>
        </div>
      `
    );

    return `<div class="fband-grid cols-3-equal">${c1a}${c1b}${c1c}</div>`;
  }

  /** SECTION 2 FORMULAE: [L2a] Tables 4,5,6 & Da, [L2b] Clearing Proof, [L2c] Table K & half+Q, [L2d] Gaussian & D */
  function renderSec2Formulas(ctx) {
    const { params, otherWatch, t4, t6Moon, t6Sun, clearGauss } = ctx;
    const isSun = otherWatch.kind === 'sun';

    const c2a = card(
      'L2a',
      'table',
      'Semidiameters, Low-Alt Contraction & Da (Tables 4–6)',
      'Applies to: Tables 4, 5, 6, IC, Instrument, Limb Near/Far, Ds → Da',
      `
        <p class="f-prose">A sextant measures limb-to-limb (or limb-to-star) distance <code>D<sub>s</sub></code>. To reach the center-to-center apparent distance <code>D<sub>a</sub></code>, we apply Index Error, Instrument Error, and the <strong>augmented semidiameter(s)</strong> — reduced by <strong>Table 6</strong> if differential refraction flattens a low Sun or Moon.</p>
        <div class="eq-box">
          <div class="eq-main">sin SD<sub>aug</sub> = ${frac('k&thinsp;sin HP', '√(1 + sin²HP − 2&thinsp;sin HP&thinsp;sin M)')} &nbsp;<span class="eq-note">(Table 4)</span></div>
          <div class="eq-main">Table 6 = ${frac('R(h − SD) − R(h + SD)', '2')}&thinsp;cos²θ &nbsp;<span class="eq-note">(oblique flattening)</span></div>
          <div class="eq-sub">
            <div class="eq-row"><strong>Table 4 (Moon Aug SD)</strong>: geo ${t4.sdGeo.toFixed(2)}′ + aug +${t4.augAmount.toFixed(2)}′ = <strong>${ctx.t4Used.toFixed(2)}′</strong></div>
            <div class="eq-row"><strong>Table 5 (Sun SD)</strong>: ${isSun ? `15.9939′ / R(${otherWatch.raw.R.toFixed(5)} AU) = <strong>${ctx.t5Used.toFixed(2)}′</strong>` : '<strong>0.00′</strong> (not Sun)'}</div>
            <div class="eq-row"><strong>Table 6 (Low contraction)</strong>: Moon ${t6Moon.contractionMin.toFixed(2)}′ (θ=${t6Moon.angleFromVertDeg.toFixed(0)}°)${isSun ? ` + Sun ${t6Sun.contractionMin.toFixed(2)}′ (θ=${t6Sun.angleFromVertDeg.toFixed(0)}°)` : ''} = <strong>−${ctx.t6Used.toFixed(2)}′</strong></div>
            <div class="eq-row"><strong>Net Limb Corr</strong> (${params.moonDistLimb === 'near' ? 'Near → off +' : 'Far → on −'}) = ${ctx.netSdBeforeRound.toFixed(2)}′ → round <strong>${ctx.netSdRounded.toFixed(1)}′</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>D<sub>a</sub></strong> = ${M.fmtDM(params.dsDeg, 1)} + ${ctx.offColSumMin.toFixed(1)}′ (off +) − ${ctx.onColSumMin.toFixed(1)}′ (on −) = <strong>${M.fmtDM(ctx.daDeg, 1)}</strong></div>
          </div>
        </div>
        <details class="tbl-fold">
          <summary>Show generated Tables 4 &amp; 6 (Moon Aug SD &amp; Oblique Contraction)</summary>
          ${LTG.renderTables456Mini(ctx)}
        </details>
      `
    );

    const c2b = card(
      'L2b',
      'calc',
      'Exact Spherical Clearing Identity (Borda / Stark)',
      'Applies to: Da − (Ma~Sa), Da + (Ma~Sa) — why clearing is exact',
      `
        <p class="f-prose">Because atmospheric refraction and geocentric parallax act purely in the <strong>vertical plane</strong>, the azimuth difference <code>ΔZ</code> at the Zenith is <em>identical</em> for both the apparent triangle <code>(Z–M<sub>a</sub>–S<sub>a</sub>)</code> and the true triangle <code>(Z–M–S)</code>. Equating <code>hav ΔZ</code> eliminates <code>ΔZ</code> with <strong>zero approximation</strong>:</p>
        <div class="eq-box">
          <div class="eq-main">hav D − hav(H~H) = ${frac('cos M&thinsp;cos S', 'cos M<sub>a</sub>&thinsp;cos S<sub>a</sub>')}&thinsp;[hav D<sub>a</sub> − hav(M<sub>a</sub>~S<sub>a</sub>)]</div>
          <div class="eq-main">hav D = 10<sup>−Q</sup>√(hav[D<sub>a</sub> − (M<sub>a</sub>~S<sub>a</sub>)]&thinsp;·&thinsp;hav[D<sub>a</sub> + (M<sub>a</sub>~S<sub>a</sub>)]) + hav(H~H)</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>D<sub>a</sub> − (M<sub>a</sub>~S<sub>a</sub>)</strong> = ${M.fmtDM(ctx.daDeg, 1)} − ${M.fmtDM(ctx.maSimSaDeg, 1)} = <strong>${M.fmtDM(ctx.daMinusAltDeg, 1)}</strong></div>
            <div class="eq-row"><strong>D<sub>a</sub> + (M<sub>a</sub>~S<sub>a</sub>)</strong> = ${M.fmtDM(ctx.daDeg, 1)} + ${M.fmtDM(ctx.maSimSaDeg, 1)} = <strong>${M.fmtDM(ctx.daPlusAltDeg, 1)}</strong></div>
            <div class="eq-row"><strong>Invariant Zenith ΔZ</strong> = <strong>${ctx.exactClear.deltaZDeg.toFixed(3)}°</strong> &nbsp;·&nbsp; Total clearing shift (D − D<sub>a</sub>) = <strong>${M.fmtSignedMin((ctx.dClearedDeg - ctx.daDeg) * 60, 1)}</strong></div>
          </div>
        </div>
        <p class="f-note">The classic identity <code>sin²(A/2) − sin²(B/2) = sin((A−B)/2)·sin((A+B)/2)</code> turns the subtraction inside the brackets into a <em>product</em> — making logarithms possible!</p>
      `
    );

    const c2c = card(
      'L2c',
      'table',
      'Negative Log-Haversine Table K & half + Q',
      'Applies to: K(Da − Ma~Sa), K(Da + Ma~Sa), half, Q → K₁',
      `
        <p class="f-prose">Taking <code>−log<sub>10</sub></code> of the first term turns the square root into <strong>“half the sum”</strong> and the cosine ratio into <strong>adding Q</strong>. Defining <code>K(θ) = −log<sub>10</sub>(hav θ) ≥ 0</code> keeps every number on the sheet positive!</p>
        <div class="eq-box">
          <div class="eq-main">K(θ) = −log<sub>10</sub>(sin²${frac('θ', '2')}) = −2&thinsp;log<sub>10</sub>(sin${frac('θ', '2')})</div>
          <div class="eq-main">K<sub>1</sub> = ${frac('K[D<sub>a</sub> − (M<sub>a</sub>~S<sub>a</sub>)] + K[D<sub>a</sub> + (M<sub>a</sub>~S<sub>a</sub>)]', '2')} + Q</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>K(D<sub>a</sub> − M<sub>a</sub>~S<sub>a</sub>)</strong> = <strong>${LE.fmtK(ctx.kDiffUsed)}</strong></div>
            <div class="eq-row"><strong>K(D<sub>a</sub> + M<sub>a</sub>~S<sub>a</sub>)</strong> = <strong>${LE.fmtK(ctx.kSumUsed)}</strong> &nbsp;→&nbsp; Sum = ${LE.fmtK(ctx.kTwoSum)}</div>
            <div class="eq-row"><strong>half</strong> = <strong>${LE.fmtK6(ctx.kHalf)}</strong> &nbsp;+&nbsp; <strong>Q</strong> = 0.00${LE.fmtQStark(ctx.sumQ).padStart(5, '0')}</div>
            <div class="eq-row eq-row-out">⇒ <strong>K<sub>1</sub> (rounded to 5 dec.)</strong> = ${LE.fmtK6(ctx.kHalfPlusQRaw)} → <strong>${LE.fmtK(ctx.kHalfPlusQ)}</strong></div>
          </div>
        </div>
        <details class="tbl-fold">
          <summary>Show generated Stark Table K around Cleared D (${M.fmtDM(ctx.dClearedDeg, 1)})</summary>
          ${LTG.renderTableKMini(ctx.dClearedDeg, 'Cleared Distance D')}
        </details>
      `
    );

    const isRightLess = clearGauss.branch === 'right-lesser';
    const c2d = card(
      'L2d',
      'table',
      'Gaussian Addition Log & Inverse Table K → Cleared D',
      'Applies to: K(H~H) vs K₁, subtract lesser, Gaussian, inverse K → D',
      `
        <p class="f-prose">Now we must add two numbers whose negative logs are <code>K(H~H)</code> and <code>K<sub>1</sub></code>: <code>hav D = 10<sup>−K₁</sup> + 10<sup>−K₂</sup></code>. Factoring out the <em>smaller</em> <code>K</code> (which is the <em>larger</em> haversine!) reduces addition to one lookup in Stark’s <strong>Gaussians Table</strong>:</p>
        <div class="eq-box">
          <div class="eq-main">K(D) = K<sub>min</sub> − G(K<sub>max</sub> − K<sub>min</sub>), &nbsp;&nbsp; G(ΔK) = log<sub>10</sub>(1 + 10<sup>−ΔK</sup>)</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>Compare:</strong> Left K(H~H) = <strong>${LE.fmtK(clearGauss.kLeft)}</strong> vs. Right K<sub>1</sub> = <strong>${LE.fmtK(clearGauss.kRight)}</strong></div>
            <div class="eq-row"><strong>Active routing:</strong> ${isRightLess ? 'Right is lesser → copy right under left, ΔK on left, subtract G on right' : 'Left is lesser → copy left under right, ΔK on right, subtract G on left'}</div>
            <div class="eq-row"><strong>ΔK = K<sub>max</sub> − K<sub>min</sub></strong> = ${LE.fmtK(clearGauss.kMax)} − ${LE.fmtK(clearGauss.kMin)} = <strong>${LE.fmtK(clearGauss.dK)}</strong> → Gaussian G = <strong>${LE.fmtK(clearGauss.gVal)}</strong></div>
            <div class="eq-row"><strong>K(D)</strong> = ${LE.fmtK(clearGauss.kMin)} − ${LE.fmtK(clearGauss.gVal)} = <strong>${LE.fmtK(clearGauss.kFinal)}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>Cleared D = K<sup>−1</sup>(${LE.fmtK(clearGauss.kFinal)})</strong> = <strong>${M.fmtDM(ctx.dClearedDeg, 1)}</strong> <span class="eq-ann">(exact trig: ${M.fmtDM(ctx.exactClear.dTrueDeg, 2)}, Δ = ${M.fmtSignedMin((ctx.dClearedDeg - ctx.exactClear.dTrueDeg) * 60, 2)})</span></div>
          </div>
        </div>
        <details class="tbl-fold">
          <summary>Show generated Stark Gaussians Table around ΔK = ${LE.fmtK(clearGauss.dK)}</summary>
          ${LTG.renderGaussianMini(clearGauss.dK, 'Cleared D')}
        </details>
      `
    );

    return `<div class="fband-grid cols-2">${c2a}${c2b}${c2c}${c2d}</div>`;
  }

  /** SECTION 3 FORMULAE: [L3a] Whole-Hour Almanac Ephemeris, [L3b] Equatorial Distance via K, log Dec & Gaussians */
  function renderSec3Formulas(ctx) {
    const { hr1Info, hr2Info, hr1Block, hr2Block, otherWatch } = ctx;
    const isStar = otherWatch.kind === 'star';

    const c3a = card(
      'L3a',
      'table',
      'Whole-Hour Nautical Almanac Coordinates (D#1 & D#2)',
      `Applies to: ${M.pad2(hr1Info.h)}h & ${M.pad2(hr2Info.h)}h GMT GHA, Dec${isStar ? ', Star SHA + GHA ♈︎' : ''}`,
      `
        <p class="f-prose">Because modern Nautical Almanacs no longer print precomputed 3-hour lunar distance tables (discontinued in 1907!), Bruce Stark’s Page 2 computes the exact geocentric lunar distance at the <strong>Preceding Hour (D#1)</strong> and <strong>Following Hour (D#2)</strong> directly from the Daily Page — with zero Yellow-Page increments!</p>
        <div class="eq-box">
          ${isStar ? `<div class="eq-main">GHA<sub>★</sub> = (SHA<sub>★</sub> + GHA ♈&#xFE0E;) mod 360°</div>` : ''}
          <div class="eq-main">ΔGHA = min(|GHA<sub>☾</sub> − GHA<sub>body</sub>|, 360° − |GHA<sub>☾</sub> − GHA<sub>body</sub>|)</div>
          <div class="eq-main">ΔDec = ${hr1Block.sameName ? '| |δ₁| − |δ₂| |  (Same N/S → subtract)' : '|δ₁| + |δ₂|  (Contrary N/S → add)'}</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>Prev ${M.pad2(hr1Info.h)}h GMT:</strong> ΔGHA = ${M.fmtDM(hr1Block.ghaDiff, 1)}, ΔDec = ${M.fmtDM(hr1Block.decDiff, 1)} (${hr1Block.sameName ? 'Same' : 'Contrary'}) ⇒ <strong>D#1 = ${M.fmtDM(ctx.d1Deg, 1)}</strong></div>
            <div class="eq-row"><strong>Foll ${M.pad2(hr2Info.h)}h GMT:</strong> ΔGHA = ${M.fmtDM(hr2Block.ghaDiff, 1)}, ΔDec = ${M.fmtDM(hr2Block.decDiff, 1)} (${hr2Block.sameName ? 'Same' : 'Contrary'}) ⇒ <strong>D#2 = ${M.fmtDM(ctx.d2Deg, 1)}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>Hourly lunar distance motion:</strong> ${ctx.dIncreasing ? 'Increasing (+)' : 'Decreasing (−)'} <strong>${ctx.d1ToD2Min.toFixed(1)}′ / hr</strong> <span class="eq-ann">(${ctx.secPerTenthArcmin.toFixed(1)} sec of GMT per 0.1′ of D)</span></div>
          </div>
        </div>
        <details class="tbl-fold">
          <summary>Show generated Nautical Almanac Daily Page (${hr1Info.readableDate}, ${M.pad2(hr1Info.h)}h–${M.pad2(hr2Info.h)}h GMT)</summary>
          ${LTG.renderDailyPageLunarMini(ctx)}
        </details>
      `
    );

    const c3b = card(
      'L3b',
      'table',
      'Celestial Separation via Table K, log Dec. & Gaussians',
      'Applies to: K(ΔGHA), log Dec., K(ΔDec), Gaussian addition → D#1 & D#2',
      `
        <p class="f-prose">In the spherical triangle <code>Pole–Moon–Other Body</code>, the polar angle is <code>ΔGHA</code> and the two sides are <code>90° − δ₁</code> and <code>90° − δ₂</code>. The haversine law uses the <strong>exact same Table K + Gaussians workflow</strong> as Page 1, replacing <code>half + Q</code> with <code>log Dec.</code>:</p>
        <div class="eq-box">
          <div class="eq-main">hav D<sub>hr</sub> = cos δ<sub>1</sub>&thinsp;cos δ<sub>2</sub>&thinsp;hav(ΔGHA) + hav(δ<sub>1</sub> − δ<sub>2</sub>)</div>
          <div class="eq-main">K<sub>R</sub> = K(ΔGHA) + log Dec(δ<sub>1</sub>) + log Dec(δ<sub>2</sub>), &nbsp;&nbsp; log Dec(δ) = −log<sub>10</sub>(cos δ) ≥ 0</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>D#1 (${M.pad2(hr1Info.h)}h):</strong> K<sub>R</sub> = ${LE.fmtK(hr1Block.kGha)} + ${LE.fmtK(hr1Block.logDec1)} + ${LE.fmtK(hr1Block.logDec2)} = <strong>${LE.fmtK(hr1Block.kRightSum)}</strong> vs. K(ΔDec) = <strong>${LE.fmtK(hr1Block.kLeft)}</strong></div>
            <div class="eq-row">&nbsp;&nbsp;→ ${hr1Block.gauss.branch === 'right-lesser' ? 'Possibility 1 (Right lesser)' : 'Possibility 2 (Left lesser)'}: ΔK = ${LE.fmtK(hr1Block.gauss.dK)}, G = ${LE.fmtK(hr1Block.gauss.gVal)} ⇒ K(D#1) = <strong>${LE.fmtK(hr1Block.gauss.kFinal)}</strong> → <strong>${M.fmtDM(ctx.d1Deg, 1)}</strong></div>
            <div class="eq-row"><strong>D#2 (${M.pad2(hr2Info.h)}h):</strong> K<sub>R</sub> = ${LE.fmtK(hr2Block.kGha)} + ${LE.fmtK(hr2Block.logDec1)} + ${LE.fmtK(hr2Block.logDec2)} = <strong>${LE.fmtK(hr2Block.kRightSum)}</strong> vs. K(ΔDec) = <strong>${LE.fmtK(hr2Block.kLeft)}</strong></div>
            <div class="eq-row">&nbsp;&nbsp;→ ${hr2Block.gauss.branch === 'right-lesser' ? 'Possibility 1 (Right lesser)' : 'Possibility 2 (Left lesser)'}: ΔK = ${LE.fmtK(hr2Block.gauss.dK)}, G = ${LE.fmtK(hr2Block.gauss.gVal)} ⇒ K(D#2) = <strong>${LE.fmtK(hr2Block.gauss.kFinal)}</strong> → <strong>${M.fmtDM(ctx.d2Deg, 1)}</strong></div>
          </div>
        </div>
        <details class="tbl-fold">
          <summary>Show generated Stark “log Dec.” Table around Moon &amp; ${otherWatch.label} declinations</summary>
          ${LTG.renderLogDecMini(hr1Block.moonDec, hr1Block.otherDec)}
        </details>
      `
    );

    return `<div class="fband-grid cols-2">${c3a}${c3b}</div>`;
  }

  /** SECTION 4 FORMULAE: [L4a] Tables 7 & 8 Proportional Logs, [L4b] Lunar Clock, 2nd Diff & Longitude */
  function renderSec4Formulas(ctx) {
    const { hr1Info, exactGmtSolve, computedGmtStark, computedGmtExact, params } = ctx;
    const weAbs = Math.abs(ctx.watchErrorSecStark);
    const weM = Math.floor(weAbs / 60);
    const weS = Math.round(weAbs % 60);
    const weDir = ctx.watchErrorSecStark >= 0 ? 'SLOW (add to watch)' : 'FAST (subtract from watch)';

    const c4a = card(
      'L4a',
      'table',
      'Proportional Logarithms: Tables 7 & 8 → GMT',
      'Applies to: D~D#1, D#2~D#1, Table 7 subtract, Table 8 → min. sec.',
      `
        <p class="f-prose">Nevil Maskelyne’s 1767 proportional logarithm trick turns <code>t = 3600 s × (D ~ D#1) / (D#2 ~ D#1)</code> into one subtraction. Stark bases <strong>Table 7</strong> on <code>240.0′</code> (4°) and <strong>Table 8</strong> on <code>3600 s</code> (60 min):</p>
        <div class="eq-box">
          <div class="eq-main">T<sub>7</sub>(Δ′) = log<sub>10</sub>${frac('240.0′', 'Δ′')}, &nbsp;&nbsp; T<sub>8</sub>(t<sub>s</sub>) = log<sub>10</sub>${frac('3600 s', 't<sub>s</sub>')}</div>
          <div class="eq-main">T<sub>7</sub>(D~D#1) − T<sub>7</sub>(D#2~D#1) = log<sub>10</sub>${frac('D#2~D#1', 'D~D#1')} = log<sub>10</sub>${frac('3600 s', 't<sub>s</sub>')} = T<sub>8</sub>(t<sub>s</sub>)</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>D ~ D#1</strong> = ${ctx.d1ToDMin.toFixed(1)}′ &nbsp;→&nbsp; Table 7 = <strong>${ctx.t7NumUsed.toFixed(4)}</strong></div>
            <div class="eq-row"><strong>D#2 ~ D#1</strong> = ${ctx.d1ToD2Min.toFixed(1)}′ &nbsp;→&nbsp; Table 7 = <strong>−${ctx.t7DenUsed.toFixed(4)}</strong></div>
            <div class="eq-row"><strong>Table 8 entry</strong> = ${ctx.t7NumUsed.toFixed(4)} − ${ctx.t7DenUsed.toFixed(4)} = <strong>${ctx.t8Val.toFixed(4)}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>Elapsed time</strong> = 3600 × 10<sup>−${ctx.t8Val.toFixed(4)}</sup> = <strong>${M.pad2(ctx.minPastHr1)}m ${M.pad2(ctx.secPastHr1)}s</strong> → <strong>GMT = ${M.pad2(computedGmtStark.h)}h ${M.pad2(computedGmtStark.m)}m ${M.pad2(computedGmtStark.s)}s</strong></div>
          </div>
        </div>
        <details class="tbl-fold">
          <summary>Show generated Stark Tables 7 &amp; 8 around active arc &amp; time</summary>
          ${LTG.renderTables78Mini(ctx)}
        </details>
      `
    );

    const adjLonAbs = Math.abs(ctx.adjustedLonEastDeg);
    const adjLonHemi = ctx.adjustedLonEastDeg < 0 ? 'W' : 'E';
    const drLonHemi = params.drLonDeg < 0 ? 'W' : 'E';

    const c4b = card(
      'L4b',
      'calc',
      'Watch Error, Lunar Sensitivity & Finding Longitude',
      'Applies to: Watch GMT vs Computed GMT → Error in Time → Longitude Error',
      `
        <p class="f-prose">A lunar distance sight is a <strong>celestial chronometer</strong>: the Moon moves ~<code>0.5′/min</code> against the sky, so every <code>1′</code> of lunar distance corresponds to roughly <strong>2 minutes of GMT</strong> (and <strong>30′ of longitude</strong>!). That is why every tenth of a minute in Tables 1–6 matters so intensely.</p>
        <div class="eq-box">
          <div class="eq-main">Watch Error (Δt) = GMT<sub>lunar</sub> − GMT<sub>watch</sub></div>
          <div class="eq-main">Longitude Shift = Δt × ${frac('15′', '60 s')} = ${frac('Δt (sec)', '4')} ′ <span class="eq-note">(West if Δt &gt; 0, East if Δt &lt; 0)</span></div>
          <div class="eq-sub">
            <div class="eq-row"><strong>Watch GMT:</strong> ${M.pad2(params.watchGmtH)}h ${M.pad2(params.watchGmtM)}m ${M.pad2(Math.round(params.watchGmtS))}s &nbsp;vs.&nbsp; <strong>Stark Lunar GMT:</strong> ${M.pad2(computedGmtStark.h)}h ${M.pad2(computedGmtStark.m)}m ${M.pad2(computedGmtStark.s)}s</div>
            <div class="eq-row"><strong>Watch Error Δt:</strong> <strong>${ctx.watchErrorSecStark >= 0 ? '+' : '−'}${weM}m ${M.pad2(weS)}s</strong> (${Math.round(ctx.watchErrorSecStark)} s → watch is <em>${weDir}</em>)</div>
            <div class="eq-row"><strong>Implied Longitude Shift (at fixed LMT):</strong> ${Math.abs(ctx.lonErrArcminWest).toFixed(1)}′ ${ctx.lonErrArcminWest >= 0 ? 'W' : 'E'} → DR ${M.fmtDM(Math.abs(params.drLonDeg), 1)} ${drLonHemi} becomes <strong>${M.fmtDM(adjLonAbs, 1)} ${adjLonHemi}</strong></div>
            <div class="eq-row eq-row-out"><strong>2nd-Diff Curvature Check:</strong> Exact ephemeris root-finder gives <strong>${M.pad2(computedGmtExact.h)}h ${M.pad2(computedGmtExact.m)}m ${M.pad2(computedGmtExact.s)}s</strong> (curvature = ${exactGmtSolve.secondDiffSec >= 0 ? '+' : '−'}${Math.abs(exactGmtSolve.secondDiffSec).toFixed(1)} s across ${M.pad2(hr1Info.h)}h–${M.pad2(ctx.hr2Info.h)}h).</div>
          </div>
        </div>
        <p class="f-note"><strong>Navigator’s note:</strong> Finding longitude at sea uses <em>two</em> pieces: (1) this Lunar Sight recovers true <strong>GMT</strong> (calibrating your watch error <code>WE</code>), and (2) an ordinary altitude sight (e.g., Sun or Star on <em>Form 104</em>) supplies Local Time / LOP — together yielding true Longitude!</p>
      `
    );

    return `<div class="fband-grid cols-2">${c4a}${c4b}</div>`;
  }

  /** SECTION 5 FORMULA: Page 3 Altitude-to-Common-Time Adjustment (Robert Eno / Stark Tables 8 & 7) */
  function renderSec5Formulas(adjCtx, adjState) {
    const c5a = card(
      'L5a',
      'table',
      'Why Table 8 − Table 8 + Table 7 Interpolates Altitude',
      'Applies to: Stark Form Page 3 (Single-Observer Bracketed Altitudes)',
      `
        <p class="f-prose">A solo navigator cannot shoot three sextant angles simultaneously! Instead, you bracket the Lunar Distance between a <strong>1st Altitude</strong> (before) and a <strong>Last Altitude</strong> (after), then use Stark’s exact same <strong>Table 8</strong> and <strong>Table 7</strong> to interpolate linearly to the Lunar Distance’s time:</p>
        <div class="eq-box">
          <div class="eq-main">Box 3 = T<sub>8</sub>(Δt<sub>obs</sub>) − T<sub>8</sub>(Δt<sub>span</sub>) = log<sub>10</sub>${frac('Δt<sub>span</sub>', 'Δt<sub>obs</sub>')}</div>
          <div class="eq-main">Box 5 = Box 3 + T<sub>7</sub>(ΔH) = log<sub>10</sub>${frac('240′', 'ΔH · (Δt<sub>obs</sub> / Δt<sub>span</sub>)')} = T<sub>7</sub>(ΔH<sub>adj</sub>)</div>
          <div class="eq-sub">
            <div class="eq-row"><strong>Δt<sub>obs</sub></strong> = ${Math.round(adjCtx.dtObsSec)} s (T<sub>8</sub> = <strong>${adjCtx.box1.toFixed(4)}</strong>) &nbsp;·&nbsp; <strong>Δt<sub>span</sub></strong> = ${Math.round(adjCtx.dtSpanSec)} s (T<sub>8</sub> = <strong>${adjCtx.box2.toFixed(4)}</strong>) → Box 3 = <strong>${adjCtx.box3.toFixed(4)}</strong></div>
            <div class="eq-row"><strong>ΔH</strong> = ${adjCtx.dhMin.toFixed(1)}′ (T<sub>7</sub> = <strong>${adjCtx.box4.toFixed(4)}</strong>) → Box 5 = ${adjCtx.box3.toFixed(4)} + ${adjCtx.box4.toFixed(4)} = <strong>${adjCtx.box5.toFixed(4)}</strong></div>
            <div class="eq-row eq-row-out">⇒ <strong>Adjusted ${adjState.bodyTarget === 'moon' ? 'Moon' : 'Other Body'} H<sub>s</sub></strong> = ${M.fmtDM(adjState.h1Deg, 1)} ${M.fmtSignedMin(adjCtx.incStarkMin, 1)} = <strong>${M.fmtDM(adjCtx.hAdjStarkDeg, 1)}</strong> <span class="eq-ann">(exact linear: ${M.fmtDM(adjCtx.hAdjExactDeg, 2)})</span></div>
          </div>
        </div>
      `
    );
    return `<div class="fband-grid cols-1">${c5a}</div>`;
  }

  CelNav.LunarFormulaDocs = {
    renderSec1Formulas,
    renderSec2Formulas,
    renderSec3Formulas,
    renderSec4Formulas,
    renderSec5Formulas
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
