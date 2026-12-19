// QUANTUM LABS — Entanglement Modal
// Displays step-by-step derivations for 2-qubit pairs, 3-qubit triplets, and multipartite systems.

import { GateMath } from "../../core/math-renderer.js";
import { EntanglementMath } from "./entanglement-math.js";

export const EntanglementModal = (() => {
  "use strict";

  let modalEl = null;

  const { EIG_TOL: EIG_DISPLAY_TOL } = EntanglementMath.TOLERANCES;
  const EXACT_TOL = 1e-9;

  // Greatest common divisor for simplifying exact rational fractions
  function gcd(a, b) {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x;
  }

  // Format a scalar without signed negative zero
  function formatNumber(value, digits = 3) {
    const eps = Math.pow(10, -digits) / 2;
    return (Math.abs(value) < eps ? 0 : value).toFixed(digits);
  }

  // Format a tiny non-zero value in LaTeX scientific notation so formulas never print "0.000" for active values
  function formatSmallTex(value, digits = 3) {
    const eps = Math.pow(10, -digits) / 2;
    if (Math.abs(value) > EIG_DISPLAY_TOL && Math.abs(value) < eps) {
      const [mantissa, exponent] = value.toExponential(2).split("e");
      return `${mantissa}\\times 10^{${parseInt(exponent, 10)}}`;
    }
    return formatNumber(value, digits);
  }

  // Dynamically match a positive real magnitude to a small exact rational or radical within 1e-9
  function matchExactPositive(absVal) {
    const rounded = Math.round(absVal);
    if (rounded > 0 && Math.abs(absVal - rounded) < EXACT_TOL) {
      return String(rounded);
    }

    // Small rational p / q (q = 2..16)
    for (let q = 2; q <= 16; q++) {
      const p = Math.round(absVal * q);
      if (p > 0 && gcd(p, q) === 1 && Math.abs(absVal - p / q) < EXACT_TOL) {
        return `\\frac{${p}}{${q}}`;
      }
    }

    // Small radical p / (q * sqrt(d)) or (p * sqrt(d)) / q for d in {2, 3, 6}
    for (const d of [2, 3, 6]) {
      const root = Math.sqrt(d);
      for (let q = 1; q <= 8; q++) {
        const pDen = Math.round(absVal * q * root);
        if (
          pDen > 0 &&
          gcd(pDen, q) === 1 &&
          Math.abs(absVal - pDen / (q * root)) < EXACT_TOL
        ) {
          const denom = q === 1 ? `\\sqrt{${d}}` : `${q}\\sqrt{${d}}`;
          return `\\frac{${pDen}}{${denom}}`;
        }

        const pNum = Math.round((absVal * q) / root);
        if (
          pNum > 0 &&
          gcd(pNum, q) === 1 &&
          Math.abs(absVal - (pNum * root) / q) < EXACT_TOL
        ) {
          const numer = pNum === 1 ? `\\sqrt{${d}}` : `${pNum}\\sqrt{${d}}`;
          return q === 1 ? numer : `\\frac{${numer}}{${q}}`;
        }
      }
    }

    return null;
  }

  // Format a signed real number using exact rationals/radicals (at 1e-9) or clean decimals
  function formatExactReal(value, digits = 3) {
    const eps = Math.pow(10, -digits) / 2;
    if (Math.abs(value) < eps) {
      return "0";
    }
    const sign = value < 0 ? "-" : "";
    const exact = matchExactPositive(Math.abs(value));
    if (exact) {
      return `${sign}${exact}`;
    }
    return formatNumber(value, digits);
  }

  // Format a signed real number that preserves tiny non-zero magnitudes in scientific notation
  function formatRealPreservingSmall(value, digits = 3) {
    if (Math.abs(value) <= EIG_DISPLAY_TOL) {
      return "0";
    }
    const exact = matchExactPositive(Math.abs(value));
    if (exact) {
      return `${value < 0 ? "-" : ""}${exact}`;
    }
    return formatSmallTex(value, digits);
  }

  // Format a purely imaginary value m * i cleanly
  function formatImagTerm(m, digits = 3) {
    const sign = m < 0 ? "-" : "";
    const absM = Math.abs(m);
    if (Math.abs(absM - 1) < EXACT_TOL) {
      return `${sign}i`;
    }
    const exact = matchExactPositive(absM);
    if (exact) {
      if (exact.startsWith("\\frac{1}{")) {
        return `${sign}\\frac{i}{${exact.slice(9)}`;
      }
      return `${sign}${exact}i`;
    }
    return `${sign}${formatSmallTex(absM, digits)}i`;
  }

  // Format a complex entry [re, im] for LaTeX matrices and expressions
  function formatComplexTex(re, im, digits = 3, preserveSmall = false) {
    const eps = preserveSmall ? EIG_DISPLAY_TOL : Math.pow(10, -digits) / 2;
    const r = Math.abs(re) < eps ? 0 : re;
    const m = Math.abs(im) < eps ? 0 : im;
    if (r === 0 && m === 0) {
      return "0";
    }
    if (m === 0) {
      return preserveSmall
        ? formatRealPreservingSmall(r, digits)
        : formatExactReal(r, digits);
    }
    if (r === 0) {
      return formatImagTerm(m, digits);
    }

    // Compact exact equal-magnitude complex fractions (e.g. (1 +/- i)/2, (1 +/- i)/(2 sqrt 2))
    const absR = Math.abs(r);
    const absM = Math.abs(m);
    if (Math.abs(absR - absM) < EXACT_TOL) {
      const exactMag = matchExactPositive(absR);
      if (exactMag && exactMag.startsWith("\\frac{1}{")) {
        const denom = exactMag.slice(9, -1);
        if (r < 0 && m < 0) {
          return `-\\frac{1+i}{${denom}}`;
        }
        const rSign = r < 0 ? "-" : "";
        const mSign = m < 0 ? "-" : "+";
        return `\\frac{${rSign}1${mSign}i}{${denom}}`;
      }
    }

    const rTex = preserveSmall
      ? formatRealPreservingSmall(r, digits)
      : formatExactReal(r, digits);
    const mSign = m < 0 ? "-" : "+";
    const mTex = formatImagTerm(Math.abs(m), digits);
    return `${rTex}${mSign}${mTex}`;
  }

  // Format a flat dim x dim complex matrix as a LaTeX bmatrix (3-decimal precision)
  function formatMatrixTex(matrix, dim) {
    const rows = [];
    for (let r = 0; r < dim; r++) {
      const cols = [];
      for (let c = 0; c < dim; c++) {
        const [re, im] = matrix[r * dim + c];
        cols.push(formatComplexTex(re, im, 3));
      }
      rows.push(cols.join(" & "));
    }
    return `\\begin{bmatrix} ${rows.join(" \\\\ ")} \\end{bmatrix}`;
  }

  // Return true iff tex is a single fraction \frac{...}{...} (optionally negated)
  function isSingleFraction(tex) {
    const body = tex.startsWith("-") ? tex.slice(1) : tex;
    if (!body.startsWith("\\frac{")) {
      return false;
    }
    let idx = 5;
    for (let arg = 0; arg < 2; arg++) {
      if (body[idx] !== "{") {
        return false;
      }
      let depth = 0;
      while (idx < body.length) {
        if (body[idx] === "{") {
          depth++;
        } else if (body[idx] === "}") {
          depth--;
          if (depth === 0) {
            idx++;
            break;
          }
        }
        idx++;
      }
      if (depth !== 0) {
        return false;
      }
    }
    return idx === body.length;
  }

  // Collect significant basis indices for ket display (preserves tiny vectors without fabricating |0...0>)
  function collectKetIndices(vecReal, vecImag, numBits) {
    const size = 1 << numBits;
    const standard = [];
    const tiny = [];
    for (let i = 0; i < size; i++) {
      const re = vecReal[i] || 0;
      const im = vecImag[i] || 0;
      const mag = Math.hypot(re, im);
      if (mag >= 5e-4) {
        standard.push(i);
      } else if (mag > EIG_DISPLAY_TOL) {
        tiny.push(i);
      }
    }
    return standard.length > 0
      ? { indices: standard, preserveSmall: false }
      : { indices: tiny, preserveSmall: true };
  }

  // Format a computational-basis ket vector as LaTeX Dirac notation
  function formatStateKetTex(vecReal, vecImag, numBits, forceSmall = false) {
    const { indices, preserveSmall: autoSmall } = collectKetIndices(
      vecReal,
      vecImag,
      numBits,
    );
    const preserveSmall = forceSmall || autoSmall;
    if (indices.length === 0) {
      return "0";
    }

    const eps = preserveSmall ? EIG_DISPLAY_TOL : 5e-4;
    const terms = [];
    for (const i of indices) {
      const re = vecReal[i] || 0;
      const im = vecImag[i] || 0;
      const r = Math.abs(re) < eps ? 0 : re;
      const m = Math.abs(im) < eps ? 0 : im;
      if (r === 0 && m === 0) {
        continue;
      }
      const bits = i.toString(2).padStart(numBits, "0");
      const isFirst = terms.length === 0;
      let coeff = "";

      if (m === 0) {
        if (Math.abs(r - 1) < EXACT_TOL) {
          coeff = isFirst ? "" : "+ ";
        } else if (Math.abs(r + 1) < EXACT_TOL) {
          coeff = isFirst ? "-" : "- ";
        } else {
          const sign = r < 0 ? (isFirst ? "-" : "- ") : isFirst ? "" : "+ ";
          const magTex = preserveSmall
            ? formatRealPreservingSmall(Math.abs(r), 3)
            : formatExactReal(Math.abs(r), 3);
          coeff = `${sign}${magTex}`;
        }
      } else if (r === 0) {
        const sign = m < 0 ? (isFirst ? "-" : "- ") : isFirst ? "" : "+ ";
        const magTex = formatImagTerm(Math.abs(m), 3);
        coeff = `${sign}${magTex}`;
      } else {
        const cTex = formatComplexTex(r, m, 3, preserveSmall);
        const singleFrac = isSingleFraction(cTex);
        if (singleFrac && cTex.startsWith("-")) {
          coeff = isFirst ? cTex : `- ${cTex.slice(1)}`;
        } else {
          const prefix = isFirst ? "" : "+ ";
          coeff = singleFrac ? `${prefix}${cTex}` : `${prefix}(${cTex})`;
        }
      }
      terms.push(`${coeff}|${bits}\\rangle`);
    }

    return terms.length > 0 ? terms.join(" ") : "0";
  }

  // Split a ket equation into wrapped lines when a superposition has many terms
  function formatKetEquationLines(lhs, vecReal, vecImag, numBits, perLine = 6) {
    const size = 1 << numBits;
    const { indices, preserveSmall } = collectKetIndices(
      vecReal,
      vecImag,
      numBits,
    );
    if (indices.length <= perLine) {
      return [
        `${lhs} = ${formatStateKetTex(vecReal, vecImag, numBits, preserveSmall)}`,
      ];
    }

    const lines = [];
    for (let offset = 0; offset < indices.length; offset += perLine) {
      const slice = indices.slice(offset, offset + perLine);
      const subReal = new Float64Array(size);
      const subImag = new Float64Array(size);
      for (const idx of slice) {
        subReal[idx] = vecReal[idx];
        subImag[idx] = vecImag[idx];
      }
      let chunk = formatStateKetTex(subReal, subImag, numBits, preserveSmall);
      if (offset === 0) {
        lines.push(`${lhs} = ${chunk}`);
      } else {
        chunk = chunk.startsWith("-") ? `- ${chunk.slice(1)}` : `+ ${chunk}`;
        lines.push(chunk);
      }
    }
    return lines;
  }

  // Format a ket equation with multi-line wrapping for long superpositions
  function formatKetEquationTex(lhs, vecReal, vecImag, numBits, perLine = 6) {
    return gathered(
      formatKetEquationLines(lhs, vecReal, vecImag, numBits, perLine),
    );
  }

  // Format a subset of qubit indices as LaTeX, e.g. "{q_0, q_1}"
  function formatSubsetTex(indices) {
    return `\\{${indices.map((i) => `q_${i}`).join(", ")}\\}`;
  }

  // Format an entropy substitution S(rho) = -sum lambda_i log2(lambda_i) dynamically from actual eigenvalues
  function formatEntropySumTex(label, eigs, value) {
    const nonZero = eigs.filter((l) => l > EIG_DISPLAY_TOL);
    if (nonZero.length === 0) {
      return `${label} = ${formatNumber(value)}`;
    }
    const terms = nonZero.map((l) => {
      const lTex = formatRealPreservingSmall(l, 3);
      return `${lTex}\\log_2\\!\\left(${lTex}\\right)`;
    });
    const expr = terms.length === 1 ? `-${terms[0]}` : `-\\left(${terms.join(" + ")}\\right)`;
    return `${label} = ${expr} = ${formatSmallTex(value)}`;
  }

  // Format (1 - Tr(rho^2)) cleanly, evaluating 1 - p directly when 0 < 1 - p < 5e-4 so "(1 - 1.000)" never appears
  function formatLinearEntropyTermTex(purity) {
    const lin = Math.max(0, 1 - purity);
    if (lin > EIG_DISPLAY_TOL && lin < 5e-4) {
      return formatRealPreservingSmall(lin, 3);
    }
    return `(1 - ${formatRealPreservingSmall(purity, 3)})`;
  }

  // Format Tr(rho^2) = ... or 1 - Tr(rho^2) = ... when weakly mixed (0 < 1 - purity < 5e-4)
  function formatPurityEqTex(purity, sym = "\\rho") {
    const lin = Math.max(0, 1 - purity);
    if (lin > EIG_DISPLAY_TOL && lin < 5e-4) {
      return `1 - \\mathrm{Tr}(${sym}^2) = ${formatSmallTex(lin)}`;
    }
    return `\\mathrm{Tr}(${sym}^2) = ${formatNumber(purity)}`;
  }

  // Format a single-qubit 2x2 characteristic-equation eigenvalue derivation consistently with eigs
  function format2x2EigStepTex(label, det, eigs) {
    const disc = Math.max(0, (eigs[0] - eigs[1]) * (eigs[0] - eigs[1]));
    const oneMinusDisc = Math.max(0, 1 - disc);
    const detTex = formatRealPreservingSmall(det, 3);
    const discTex =
      oneMinusDisc > EIG_DISPLAY_TOL && oneMinusDisc < 5e-4
        ? `1 - ${formatSmallTex(oneMinusDisc, 3)}`
        : formatRealPreservingSmall(disc, 3);
    const e1Tex = formatRealPreservingSmall(eigs[1], 3);
    const e0Tex =
      eigs[1] > EIG_DISPLAY_TOL && eigs[1] < 5e-4
        ? `1 - ${e1Tex}`
        : formatRealPreservingSmall(eigs[0], 3);
    return `\\det(\\rho_{${label}} - \\lambda I) = \\lambda^2 - \\lambda + ${detTex} = 0 \\implies \\lambda = \\frac{1 \\pm \\sqrt{${discTex}}}{2} = \\{${e0Tex},\\; ${e1Tex}\\}`;
  }

  // Render the extended-measures section divider inside the modal
  function renderSectionHead(title) {
    return `<div class="ql-group-header et-modal-section-head">${title}</div>`;
  }

  // Render a numbered derivation step block
  function renderStep(badge, title, bodyHtml) {
    return `
      <div class="et-step">
        <div class="et-step-head">
          <span class="et-step-badge">${badge}</span>
          <span class="et-step-title">${title}</span>
        </div>
        <div class="et-step-body">${bodyHtml}</div>
      </div>`;
  }

  // Wrap multiple LaTeX equation lines in a gathered block for KaTeX
  function gathered(lines) {
    return lines.length === 1
      ? lines[0]
      : `\\begin{gathered} ${lines.join(" \\\\ ")} \\end{gathered}`;
  }

  // Render a single math block card with optional caption
  function renderMathCard(caption, tex, opts = {}) {
    const cls = opts.full ? "et-math-card et-math-card--full" : "et-math-card";
    return `
      <div class="${cls}">
        ${caption ? `<span class="et-math-caption">${caption}</span>` : ""}
        <div class="et-math-expr">${GateMath.toHTML(tex, true)}</div>
      </div>`;
  }

  // Render explicit partial-trace environment branches for |Psi> -> rho_S
  function renderPartialTraceBranches(branches, keepQubits) {
    const subTex = keepQubits.map((q) => `q_${q}`).join(",");
    const envQubits = branches[0]?.envQubits || [];
    if (envQubits.length === 0) {
      return renderMathCard(
        "Pure Full-System Density Matrix",
        `\\rho_{${subTex}} = |\\Psi\\rangle\\langle\\Psi|`,
        { full: true },
      );
    }

    const envTex = envQubits.map((q) => `q_${q}`).join(",");
    const branchLines = branches.flatMap((branch) =>
      formatKetEquationLines(
        `\\langle ${branch.envBits}|_{${envTex}} |\\Psi\\rangle`,
        branch.vecReal,
        branch.vecImag,
        keepQubits.length,
        5,
      ),
    );
    const sumTerms = branches
      .map(
        (branch) =>
          `\\langle ${branch.envBits}|_{${envTex}} |\\Psi\\rangle\\langle\\Psi| ${branch.envBits}\\rangle_{${envTex}}`,
      )
      .join(" + ");

    return `
      ${renderMathCard(
        `Environment Basis Projections (Tracing Out ${GateMath.toHTML(formatSubsetTex(envQubits))})`,
        gathered(branchLines),
        { full: true },
      )}
      ${renderMathCard(
        "Partial Trace Expansion",
        `\\rho_{${subTex}} = \\mathrm{Tr}_{${envTex}}(|\\Psi\\rangle\\langle\\Psi|) = ${sumTerms}`,
        { full: true },
      )}`;
  }

  // Create and append the modal overlay idempotently
  function createModalHTML() {
    if (document.getElementById("entanglement-modal")) {
      return;
    }

    const div = document.createElement("div");
    div.className = "modal-overlay";
    div.id = "entanglement-modal";
    div.setAttribute("role", "dialog");
    div.setAttribute("aria-modal", "true");
    div.innerHTML = `
      <div class="modal-container" style="max-width: 820px; margin: auto;">
        <div class="modal-body" id="entanglement-modal-body">
          <div class="param-header">
            <label id="entanglement-modal-title"></label>
          </div>
          <div id="entanglement-modal-content"></div>
          <div class="modal-actions">
            <div class="modal-actions-right">
              <button class="btn" id="entanglement-modal-close">Close</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(div);
    modalEl = div;

    // Close via Close button
    div.querySelector("#entanglement-modal-close").addEventListener("click", close);

    // Close via backdrop click
    div.addEventListener("click", (e) => {
      if (e.target === div) {
        close();
      }
    });

    // Close via Escape key without bubbling to the parent tool modal
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalEl?.classList.contains("open")) {
        e.stopImmediatePropagation();
        close();
      }
    });
  }

  // Build beginning-to-end derivation HTML for a 2-qubit pair (qA, qB)
  function buildPairHTML(state, qA, qB, isFullSystem = false) {
    const { stateReal, stateImag, numQubits } = state;
    const data = EntanglementMath.computePairDerivation(
      stateReal,
      stateImag,
      numQubits,
      qA,
      qB,
    );
    const ketEqTex = formatKetEquationTex(
      "|\\Psi\\rangle",
      stateReal,
      stateImag,
      numQubits,
    );
    const eigsABTex = data.eigsAB
      .map((v) => formatRealPreservingSmall(v, 3))
      .join(",\\; ");
    const eigsPTTex = data.eigsPT
      .map((v) =>
        !data.pptEntangled && v < 0 ? "0" : formatRealPreservingSmall(v, 3),
      )
      .join(",\\; ");
    const woottersTex = data.woottersValues
      .map((v) => formatRealPreservingSmall(v, 3))
      .join(",\\; ");

    const isNegA = data.condA_givenB < -5e-4;
    const isNegB = data.condB_givenA < -5e-4;

    const system =
      state.system ||
      EntanglementMath.computeSystemMetrics(stateReal, stateImag, numQubits);
    const sharedFactor = system?.factors?.find(
      (group) => group.includes(qA) && group.includes(qB) && group.length >= 3,
    );

    // Use EntanglementMath's single-source-of-truth classification
    const verdict = EntanglementMath.formatClassification(data.classification);
    const concTex = `C = ${formatSmallTex(data.concurrence)}`;
    let verdictDetail = `Zero mutual information (${GateMath.toHTML(`I = ${formatNumber(data.mutualInfo)}`)}), non-negative PPT spectrum, and vanishing concurrence (${GateMath.toHTML(concTex)}).`;
    if (data.isEntangled) {
      const pptNote = data.pptEntangled
        ? `Violates PPT (${GateMath.toHTML(`\\lambda_{\\min} = ${formatSmallTex(data.minPPTEig)} < 0`)})`
        : `Positive Wootters concurrence (${GateMath.toHTML(concTex)})`;
      verdictDetail = `${pptNote} with Negativity ${GateMath.toHTML(`\\mathcal{N} = ${formatSmallTex(data.negativity)}`)}, Concurrence ${GateMath.toHTML(concTex)}, and Entanglement of Formation ${GateMath.toHTML(`E_F = ${formatSmallTex(data.entanglementOfFormation)}`)}.`;
    } else if (data.hasCorrelation) {
      const corrBase = `Positive mutual information (${GateMath.toHTML(`I = ${formatSmallTex(data.mutualInfo)}`)}) with ${GateMath.toHTML(`\\lambda_{\\min}(\\rho^{T_B}) = ${formatRealPreservingSmall(data.minPPTEig)} \\ge 0`)} and ${GateMath.toHTML(concTex)}`;
      verdictDetail = sharedFactor
        ? `${corrBase}. Tracing out the remaining qubit(s) reduces the shared ${sharedFactor.length}-qubit entangled factor ${GateMath.toHTML(formatSubsetTex(sharedFactor))} into a separable, correlated 2-qubit marginal (carrying classical correlation and possibly quantum discord).`
        : `${corrBase} — separable correlation (classical and/or quantum discord).`;
    } else if (sharedFactor) {
      verdictDetail = `Zero pairwise mutual information (${GateMath.toHTML(`I = ${formatNumber(data.mutualInfo)}`)}), non-negative PPT spectrum, and ${GateMath.toHTML(concTex)}. Although the 2-qubit marginal ${GateMath.toHTML(`\\rho_{q_${qA},q_${qB}}`)} is locally mixed and separable (${GateMath.toHTML(`S(q_${qA}) = ${formatSmallTex(data.sA)},\\; S(q_${qB}) = ${formatSmallTex(data.sB)}`)}), both qubits belong to the genuine ${sharedFactor.length}-qubit entangled factor ${GateMath.toHTML(formatSubsetTex(sharedFactor))}.`;
    }

    const negEigenTerms = data.pptEntangled
      ? data.eigsPT
          .filter((l) => l < -EIG_DISPLAY_TOL)
          .map((l) => `|${formatSmallTex(l, 3)}|`)
          .join(" + ")
      : "";
    const negCalcTex = negEigenTerms
      ? `\\mathcal{N}(\\rho_{q_${qA},q_${qB}}) = \\frac{\\|\\rho^{T_B}\\|_1 - 1}{2} = \\sum_{\\lambda_i < 0}|\\lambda_i| = ${negEigenTerms} = ${formatSmallTex(data.negativity)}`
      : `\\mathcal{N}(\\rho_{q_${qA},q_${qB}}) = \\frac{\\|\\rho^{T_B}\\|_1 - 1}{2} = \\sum_{\\lambda_i < 0}|\\lambda_i| = ${formatNumber(data.negativity)}`;

    const q1CardHtml =
      isFullSystem && system
        ? renderMathCard(
            "Meyer–Wallach Global Entanglement Q₁",
            `Q_1(|\\Psi\\rangle) = \\frac{2}{2}\\big(${formatLinearEntropyTermTex(data.purityA)} + ${formatLinearEntropyTermTex(data.purityB)}\\big) = ${formatSmallTex(system.meyerWallach)}`,
            { full: true },
          )
        : "";

    return `
      <div class="et-modal-content">
        ${renderStep(
          "Step 1",
          "Quantum State &amp; Partial Trace",
          `<div class="et-math-grid">
            ${renderMathCard(`Global ${numQubits}-Qubit State (Big-Endian ${GateMath.toHTML(`|q_0\\dots q_${numQubits - 1}\\rangle`)})`, ketEqTex, { full: true })}
            ${renderPartialTraceBranches(data.branches, [qA, qB])}
            ${renderMathCard(`Pair Density Matrix (${GateMath.toHTML(formatPurityEqTex(data.purityAB, `\\rho_{q_${qA},q_${qB}}`))})`, `\\rho_{q_${qA},q_${qB}} = ${formatMatrixTex(data.rhoAB, 4)}`, { full: true })}
            ${renderMathCard(`Single-Qubit ${GateMath.toHTML(`\\rho_{q_${qA}}`)} (${GateMath.toHTML(formatPurityEqTex(data.purityA))})`, `\\rho_{q_${qA}} = ${formatMatrixTex(data.rhoA, 2)}`)}
            ${renderMathCard(`Single-Qubit ${GateMath.toHTML(`\\rho_{q_${qB}}`)} (${GateMath.toHTML(formatPurityEqTex(data.purityB))})`, `\\rho_{q_${qB}} = ${formatMatrixTex(data.rhoB, 2)}`)}
          </div>`,
        )}

        ${renderStep(
          "Step 2",
          "Eigenvalues &amp; Von Neumann Entropies",
          `<div class="et-math-grid">
            ${renderMathCard(`Characteristic Equation for ${GateMath.toHTML(`\\rho_{q_${qA}}`)}`, format2x2EigStepTex(`q_${qA}`, data.detA, data.eigsA), { full: true })}
            ${renderMathCard(`Characteristic Equation for ${GateMath.toHTML(`\\rho_{q_${qB}}`)}`, format2x2EigStepTex(`q_${qB}`, data.detB, data.eigsB), { full: true })}
            ${renderMathCard(`Spectrum of ${GateMath.toHTML(`\\rho_{q_${qA},q_${qB}}`)}`, `\\lambda(\\rho_{q_${qA},q_${qB}}) = \\{${eigsABTex}\\}`, { full: true })}
            ${renderMathCard(
              "Von Neumann Entropies",
              gathered([
                formatEntropySumTex(`S(q_${qA})`, data.eigsA, data.sA),
                formatEntropySumTex(`S(q_${qB})`, data.eigsB, data.sB),
                formatEntropySumTex(`S(q_${qA}, q_${qB})`, data.eigsAB, data.sAB),
              ]),
              { full: true },
            )}
          </div>`,
        )}

        ${renderStep(
          "Step 3",
          "Quantum Mutual Information &amp; Conditional Entropy",
          `<div class="et-math-grid">
            ${renderMathCard(
              "Information Measures",
              gathered([
                `I(q_${qA}:q_${qB}) = S(q_${qA}) + S(q_${qB}) - S(q_${qA},q_${qB}) = ${formatSmallTex(data.sA)} + ${formatSmallTex(data.sB)} - ${formatSmallTex(data.sAB)} = ${formatSmallTex(data.mutualInfo)}`,
                `S(q_${qA}|q_${qB}) = S(q_${qA},q_${qB}) - S(q_${qB}) = ${formatSmallTex(data.sAB)} - ${formatSmallTex(data.sB)} = ${formatSmallTex(data.condA_givenB)}`,
                `S(q_${qB}|q_${qA}) = S(q_${qA},q_${qB}) - S(q_${qA}) = ${formatSmallTex(data.sAB)} - ${formatSmallTex(data.sA)} = ${formatSmallTex(data.condB_givenA)}`,
              ]),
              { full: true },
            )}
          </div>
          ${isNegA || isNegB ? `<div class="et-quantum-alert">Negative conditional entropy is impossible classically (${GateMath.toHTML("H(A|B) \\ge 0")}) and certifies quantum entanglement between ${GateMath.toHTML(`q_${qA}`)} and ${GateMath.toHTML(`q_${qB}`)}.</div>` : ""}`,
        )}

        ${renderSectionHead("EXTENDED MEASURES · 2-QUBIT")}

        ${renderStep(
          "Step 4",
          "Peres–Horodecki (PPT) Criterion &amp; Negativity",
          `<div class="et-math-grid">
            ${renderMathCard(`Partial Transpose with Respect to ${GateMath.toHTML(`q_${qB}`)}`, `\\rho_{q_${qA},q_${qB}}^{T_B} = ${formatMatrixTex(data.rhoPT, 4)}`, { full: true })}
            ${renderMathCard(
              "PPT Spectrum &amp; Negativity",
              gathered([
                `\\lambda(\\rho^{T_B}) = \\{${eigsPTTex}\\} \\implies \\lambda_{\\min} = ${formatSmallTex(data.minPPTEig)}`,
                `${negCalcTex}, \\qquad E_{\\mathcal{N}} = \\log_2(2\\mathcal{N}+1) = ${formatSmallTex(data.logNegativity)}`,
              ]),
              { full: true },
            )}
          </div>`,
        )}

        ${renderStep(
          "Step 5",
          "Wootters Concurrence &amp; Entanglement of Formation",
          `<div class="et-math-grid">
            ${renderMathCard(
              "Spin-Flipped Matrix &amp; Eigenvalues of R",
              gathered([
                `\\tilde{\\rho} = (\\sigma_y \\otimes \\sigma_y)\\,\\rho^*\\,(\\sigma_y \\otimes \\sigma_y), \\qquad R = \\sqrt{\\sqrt{\\rho}\\,\\tilde{\\rho}\\,\\sqrt{\\rho}}`,
                `r_k = \\lambda_k(R) = \\{${woottersTex}\\}`,
              ]),
              { full: true },
            )}
            ${renderMathCard(
              "Concurrence &amp; Entanglement of Formation",
              gathered([
                `C(\\rho_{q_${qA},q_${qB}}) = \\max(0,\\; r_1 - r_2 - r_3 - r_4) = ${formatSmallTex(data.concurrence)}`,
                `E_F(\\rho_{q_${qA},q_${qB}}) = h\\!\\left(\\frac{1 + \\sqrt{1 - C^2}}{2}\\right) = ${formatSmallTex(data.entanglementOfFormation)}`,
              ]),
              { full: true },
            )}
            ${q1CardHtml}
          </div>`,
        )}

        ${renderStep(
          "Result",
          `${isFullSystem ? "System" : "Pairwise"} Verdict — ${verdict}`,
          `<div class="et-modal-verdict ${data.isEntangled ? "is-entangled" : ""}">${verdictDetail}</div>`,
        )}
      </div>
    `;
  }

  // Build beginning-to-end derivation HTML for a 3-qubit triplet (qA, qB, qC)
  function buildTripletHTML(state, qA, qB, qC) {
    const { stateReal, stateImag, numQubits } = state;
    const data = EntanglementMath.computeTripletDerivation(
      stateReal,
      stateImag,
      numQubits,
      qA,
      qB,
      qC,
    );
    const ketEqTex = formatKetEquationTex(
      "|\\Psi\\rangle",
      stateReal,
      stateImag,
      numQubits,
    );
    const subLabel = `q_${qA},q_${qB},q_${qC}`;
    const nonZeroEigs = data.eigsABC.filter((l) => l > EIG_DISPLAY_TOL);
    const eigsTex = nonZeroEigs
      .map((v) => formatRealPreservingSmall(v, 3))
      .join(",\\; ");

    const cutRows = data.cuts
      .map((cut) => {
        const cutTex = `\\{q_${cut.qubit}\\} \\mid \\{q_${cut.other[0]}, q_${cut.other[1]}\\}`;
        const statusCls = cut.isNPT ? "is-entangled" : "";
        const statusTxt = cut.isNPT ? "NPT" : "PPT";
        return `
          <div class="et-cut-row">
            <span class="et-cut-label">${GateMath.toHTML(cutTex)}</span>
            <span class="et-cut-val">${GateMath.toHTML(`\\mathcal{N} = ${formatSmallTex(cut.negativity)},\\; I = ${formatSmallTex(cut.mutualInfo)}`)}</span>
            <span class="et-cut-status ${statusCls}">${statusTxt}</span>
          </div>`;
      })
      .join("");

    let step1Extra = "";
    if (data.envQubits.length > 0) {
      step1Extra = renderPartialTraceBranches(data.branches, [qA, qB, qC]);
    }
    if (data.isPure && data.pureState) {
      if (data.envQubits.length > 0) {
        const subKetEq = formatKetEquationTex(
          `|\\phi_{${subLabel}}\\rangle`,
          data.pureState.real,
          data.pureState.imag,
          3,
        );
        step1Extra += renderMathCard(
          `Pure 3-Qubit Reduced State (${GateMath.toHTML(`\\mathrm{Tr}(\\rho_{${subLabel}}^2) = ${formatNumber(data.purityABC)}`)})`,
          subKetEq,
          { full: true },
        );
      }
    } else {
      step1Extra += renderMathCard(
        `Mixed 3-Qubit Reduced Spectrum (Rank ${data.rankABC}, ${GateMath.toHTML(formatPurityEqTex(data.purityABC))})`,
        `\\lambda_{>0}(\\rho_{${subLabel}}) = \\{${eigsTex}\\} \\implies S(${subLabel}) = ${formatSmallTex(data.sABC)}`,
        { full: true },
      );
    }

    const tripletMutualLines = data.cuts.map((cut) => {
      const otherTex = `q_${cut.other[0]}q_${cut.other[1]}`;
      const otherComma = `q_${cut.other[0]},q_${cut.other[1]}`;
      return `I(q_${cut.qubit}:${otherTex}) = S(q_${cut.qubit}) + S(${otherComma}) - S(${subLabel}) = ${formatSmallTex(cut.entropy)} + ${formatSmallTex(cut.otherEntropy)} - ${formatSmallTex(data.sABC)} = ${formatSmallTex(cut.mutualInfo)}`;
    });
    const tripletCondLines = data.cuts.map((cut) => {
      const otherTex = `q_${cut.other[0]}q_${cut.other[1]}`;
      const otherComma = `q_${cut.other[0]},q_${cut.other[1]}`;
      return `S(q_${cut.qubit}|${otherTex}) = S(${subLabel}) - S(${otherComma}) = ${formatSmallTex(data.sABC)} - ${formatSmallTex(cut.otherEntropy)} = ${formatSmallTex(cut.condEntropy)}`;
    });
    const hasNegTripletCond = data.cuts.some((cut) => cut.condEntropy < -5e-4);

    let tangleStepHtml = "";
    if (data.isPure && data.threeTangle && data.ckwMonogamy) {
      const { tau3, d1, d2, d3 } = data.threeTangle;
      const monogamy = data.ckwMonogamy;
      tangleStepHtml = renderStep(
        "Step 5",
        "Coffman–Kundu–Wootters 3-Tangle &amp; Monogamy",
        `<div class="et-math-grid">
          ${renderMathCard(
            "Cayley Hyperdeterminant Invariants",
            gathered([
              `d_1 = ${formatComplexTex(d1[0], d1[1], 3)}, \\quad d_2 = ${formatComplexTex(d2[0], d2[1], 3)}, \\quad d_3 = ${formatComplexTex(d3[0], d3[1], 3)}`,
              `\\tau_3 = 4\\,|d_1 - 2d_2 + 4d_3| = ${formatSmallTex(tau3)}`,
            ]),
            { full: true },
          )}
          ${renderMathCard(
            "CKW Entanglement Monogamy Identity",
            gathered([
              `C_{q_${qA}(q_${qB}q_${qC})}^2 = C_{q_${qA},q_${qB}}^2 + C_{q_${qA},q_${qC}}^2 + \\tau_3`,
              `${formatSmallTex(monogamy.cABCSq)} = ${formatSmallTex(monogamy.cABSq)} + ${formatSmallTex(monogamy.cACSq)} + ${formatSmallTex(monogamy.tau3)}`,
            ]),
            { full: true },
          )}
        </div>`,
      );
    } else {
      const envQubitLabel =
        data.tracedQubit !== null
          ? GateMath.toHTML(`q_${data.tracedQubit}`)
          : data.envQubits.length > 1
            ? GateMath.toHTML(formatSubsetTex(data.envQubits))
            : "the traced-out environment";
      const mixednessTex =
        1 - data.purityABC < 5e-4
          ? `1 - \\mathrm{Tr}(\\rho_{${subLabel}}^2) = ${formatSmallTex(1 - data.purityABC)} > 0`
          : `\\mathrm{Tr}(\\rho_{${subLabel}}^2) = ${formatNumber(data.purityABC)} < 1`;
      tangleStepHtml = renderStep(
        "Step 5",
        "Mixed 3-Qubit Subspace Note",
        `<p class="et-modal-desc">
          Because ${GateMath.toHTML(mixednessTex)} (rank ${data.rankABC}), this 3-qubit subsystem is entangled with ${envQubitLabel}. Pure-state 3-tangle ${GateMath.toHTML("\\tau_3")} does not apply directly without convex-roof optimization; instead, the three 1-vs-2 PPT negativities above (${GateMath.toHTML(`\\mathcal{N}_3 = ${formatSmallTex(data.tripartiteNegativity)}`)}) and quantum interaction information (${GateMath.toHTML(`I_3 = ${formatSmallTex(data.interactionInfo)}`)}) evaluate surviving multipartite entanglement and higher-order correlations.
        </p>`,
      );
    }

    return `
      <div class="et-modal-content">
        ${renderStep(
          "Step 1",
          `Quantum State &amp; Partial Trace (${GateMath.toHTML(`q_${qA}, q_${qB}, q_${qC}`)})`,
          `<div class="et-math-grid">
            ${renderMathCard(`Global ${numQubits}-Qubit State`, ketEqTex, { full: true })}
            ${step1Extra}
          </div>`,
        )}

        ${renderStep(
          "Step 2",
          "Eigenvalues &amp; Von Neumann Entropies",
          `<div class="et-math-grid">
            ${renderMathCard(
              "Marginal, Pairwise &amp; Joint Entropies",
              gathered([
                `S(q_${qA}) = ${formatSmallTex(data.singleEntropies[0])}, \\quad S(q_${qB}) = ${formatSmallTex(data.singleEntropies[1])}, \\quad S(q_${qC}) = ${formatSmallTex(data.singleEntropies[2])}`,
                `S(q_${qA},q_${qB}) = ${formatSmallTex(data.pairEntropies[0])}, \\quad S(q_${qA},q_${qC}) = ${formatSmallTex(data.pairEntropies[1])}, \\quad S(q_${qB},q_${qC}) = ${formatSmallTex(data.pairEntropies[2])}`,
                `S(${subLabel}) = ${formatSmallTex(data.sABC)} \\quad (${formatPurityEqTex(data.purityABC, `\\rho_{${subLabel}}`)})`,
              ]),
              { full: true },
            )}
          </div>`,
        )}

        ${renderStep(
          "Step 3",
          "Quantum Mutual Information &amp; Conditional Entropy",
          `<div class="et-math-grid">
            ${renderMathCard(
              "1-vs-2 Quantum Mutual Information",
              gathered(tripletMutualLines),
              { full: true },
            )}
            ${renderMathCard(
              "1-vs-2 Quantum Conditional Entropy",
              gathered(tripletCondLines),
              { full: true },
            )}
            ${renderMathCard(
              "Total Correlation &amp; Interaction Information",
              gathered([
                `T(q_${qA}:q_${qB}:q_${qC}) = S(q_${qA}) + S(q_${qB}) + S(q_${qC}) - S(${subLabel}) = ${formatSmallTex(data.totalCorrelation)}`,
                `I_3 = I(q_${qA}:q_${qB}) - I(q_${qA}:q_${qB}|q_${qC}) = \\sum S_1 - \\sum S_2 + S_3 = ${formatSmallTex(data.interactionInfo)}`,
              ]),
              { full: true },
            )}
          </div>
          ${hasNegTripletCond ? `<div class="et-quantum-alert">Negative conditional entropy is impossible classically (${GateMath.toHTML("H(A|B) \\ge 0")}) and certifies quantum entanglement across every negative 1-vs-2 bipartition.</div>` : ""}`,
        )}

        ${renderSectionHead("EXTENDED MEASURES · 3-QUBIT")}

        ${renderStep(
          "Step 4",
          "1-vs-2 Partial Transposes &amp; Tripartite Negativity",
          `<div class="et-cut-table">${cutRows}</div>
          <div class="et-math-grid">
            ${renderMathCard(
              "Tripartite Negativity (Vidal–Werner N ∈ [0, 0.5]; Sabín–García-Alcaine uses 2N ∈ [0, 1])",
              `\\mathcal{N}_3 = \\big(\\mathcal{N}_{q_${qA}|q_${qB}q_${qC}} \\cdot \\mathcal{N}_{q_${qB}|q_${qA}q_${qC}} \\cdot \\mathcal{N}_{q_${qC}|q_${qA}q_${qB}}\\big)^{1/3} = (${formatSmallTex(data.cuts[0].negativity)} \\cdot ${formatSmallTex(data.cuts[1].negativity)} \\cdot ${formatSmallTex(data.cuts[2].negativity)})^{1/3} = ${formatSmallTex(data.tripartiteNegativity)}`,
              { full: true },
            )}
          </div>`,
        )}

        ${tangleStepHtml}

        ${renderStep(
          "Result",
          `Tripartite Verdict — ${EntanglementMath.formatClassification(data.classification)}`,
          `<div class="et-modal-verdict ${data.statusKind === "entangled" ? "is-entangled" : ""}">${data.description}</div>`,
        )}
      </div>
    `;
  }

  // Build beginning-to-end derivation HTML for the full n-qubit system
  function buildSystemHTML(state) {
    const { stateReal, stateImag, numQubits } = state;
    if (numQubits === 2) {
      return buildPairHTML(state, 0, 1, true);
    }

    const system = EntanglementMath.computeSystemMetrics(
      stateReal,
      stateImag,
      numQubits,
    );
    const ketEqTex = formatKetEquationTex(
      "|\\Psi\\rangle",
      stateReal,
      stateImag,
      numQubits,
    );
    const factorTex = system.factors.map(formatSubsetTex).join(" \\otimes ");
    const purityTerms1 = system.singlePurities
      .map((p) => formatLinearEntropyTermTex(p))
      .join(" + ");
    const qListTex = Array.from({ length: numQubits }, (_, i) => `q_${i}`).join(":");
    const bigEndianTex = `|q_0\\dots q_${numQubits - 1}\\rangle`;

    const cuts1 = system.cuts.filter((cut) => cut.size === 1);
    const cuts2 = system.cuts.filter((cut) => cut.size === 2);

    const renderCutRows = (list) =>
      list
        .map((cut) => {
          const cutTex = `${formatSubsetTex(cut.left)} \\mid ${formatSubsetTex(cut.right)}`;
          const statusCls = cut.isSeparable ? "" : "is-entangled";
          const statusTxt = cut.isSeparable ? "Separable" : "Entangled";
          return `
            <div class="et-cut-row">
              <span class="et-cut-label">${GateMath.toHTML(cutTex)}</span>
              <span class="et-cut-val">${GateMath.toHTML(`S = ${formatSmallTex(cut.entropy)},\\; ${formatPurityEqTex(cut.purity)},\\; r = ${cut.schmidtRank}`)}</span>
              <span class="et-cut-status ${statusCls}">${statusTxt}</span>
            </div>`;
        })
        .join("");

    const renderCutInfoRows = (list) =>
      list
        .map((cut) => {
          const cutTex = `${formatSubsetTex(cut.left)} \\mid ${formatSubsetTex(cut.right)}`;
          const lhs = cut.left.map((i) => `q_${i}`).join("");
          const rhs = cut.right.map((i) => `q_${i}`).join("");
          const mutual = 2 * cut.entropy;
          const isEntangled = !cut.isSeparable;
          return `
            <div class="et-cut-row">
              <span class="et-cut-label">${GateMath.toHTML(cutTex)}</span>
              <span class="et-cut-val">${GateMath.toHTML(`I(${lhs}:${rhs}) = ${formatSmallTex(mutual)},\\; S(${lhs}|${rhs}) = ${formatSmallTex(cut.condEntropy)}`)}</span>
              <span class="et-cut-status ${isEntangled ? "is-entangled" : ""}">${isEntangled ? "Entangled" : "Separable"}</span>
            </div>`;
        })
        .join("");

    const condLeftTex = system.minCondCut.left.map((i) => `q_${i}`).join(",");
    const condRightTex = system.minCondCut.right.map((i) => `q_${i}`).join(",");
    const condCutTex = `S(${system.minCondCut.left.map((i) => `q_${i}`).join("")}|${system.minCondCut.right.map((i) => `q_${i}`).join("")})`;
    const negCondAlertHtml =
      system.minCondEntropy < -5e-4
        ? `<div class="et-quantum-alert">Because the global state is pure (${GateMath.toHTML("S(|\\Psi\\rangle) = 0")}), Schmidt symmetry gives ${GateMath.toHTML(`${condCutTex} = S(|\\Psi\\rangle) - S(${condRightTex}) = -S(${condLeftTex}) = ${formatSmallTex(system.minCondEntropy)} < 0`)}. Negative conditional entropy is impossible classically (${GateMath.toHTML("H(A|B) \\ge 0")}) and certifies entanglement across the cut.</div>`
        : "";

    const totalCorrSum = system.singleEntropies
      .map((s) => formatSmallTex(s))
      .join(" + ");

    // 3-qubit system: Core Derivation + Extended 3-Qubit Measures
    if (numQubits === 3) {
      const triplet = EntanglementMath.computeTripletDerivation(
        stateReal,
        stateImag,
        3,
        0,
        1,
        2,
      );
      const { tau3, d1, d2, d3 } = system.threeTangle;
      const monogamy = triplet.ckwMonogamy;

      return `
        <div class="et-modal-content">
          ${renderStep(
            "Step 1",
            "Quantum State &amp; Partial Trace",
            `<div class="et-math-grid">
              ${renderMathCard(`Global 3-Qubit Pure State (Big-Endian ${GateMath.toHTML(bigEndianTex)})`, ketEqTex, { full: true })}
            </div>`,
          )}

          ${renderStep(
            "Step 2",
            "Eigenvalues &amp; Von Neumann Entropies (1-vs-2 Cuts)",
            `<div class="et-cut-table">${renderCutRows(cuts1)}</div>
            <div class="et-math-grid">
              ${renderMathCard(
                "Minimum Cut &amp; Tensor Factorization",
                `S_{\\min} = ${formatSmallTex(system.minCut)}, \\qquad \\text{Factorization: } ${factorTex}`,
                { full: true },
              )}
            </div>`,
          )}

          ${renderStep(
            "Step 3",
            "Quantum Mutual Information &amp; Conditional Entropy",
            `<div class="et-cut-table">${renderCutInfoRows(cuts1)}</div>
            <div class="et-math-grid">
              ${renderMathCard(
                "Total Correlation &amp; Interaction Information",
                gathered([
                  `T(${qListTex}) = \\sum_{k=0}^{2} S(q_k) = ${totalCorrSum} = ${formatSmallTex(system.totalCorrelation)}`,
                  `I_3 = I(q_0:q_1) - I(q_0:q_1|q_2) = \\sum S_1 - \\sum S_2 + S_3 = ${formatSmallTex(triplet.interactionInfo)}`,
                ]),
                { full: true },
              )}
            </div>
            ${negCondAlertHtml}`,
          )}

          ${renderSectionHead("EXTENDED MEASURES · 3-QUBIT")}

          ${renderStep(
            "Step 4",
            "Meyer–Wallach Global Entanglement &amp; Tripartite Negativity",
            `<div class="et-math-grid">
              ${renderMathCard(
                "Meyer–Wallach Q₁",
                `Q_1(|\\Psi\\rangle) = \\frac{2}{3}\\sum_{k=0}^{2}\\big(1 - \\mathrm{Tr}(\\rho_k^2)\\big) = \\frac{2}{3}\\big(${purityTerms1}\\big) = ${formatSmallTex(system.meyerWallach)}`,
                { full: true },
              )}
              ${renderMathCard(
                "Tripartite Negativity (Vidal–Werner N ∈ [0, 0.5]; Sabín–García-Alcaine uses 2N ∈ [0, 1])",
                `\\mathcal{N}_3 = \\big(\\mathcal{N}_{q_0|q_1q_2} \\cdot \\mathcal{N}_{q_1|q_0q_2} \\cdot \\mathcal{N}_{q_2|q_0q_1}\\big)^{1/3} = (${formatSmallTex(triplet.cuts[0].negativity)} \\cdot ${formatSmallTex(triplet.cuts[1].negativity)} \\cdot ${formatSmallTex(triplet.cuts[2].negativity)})^{1/3} = ${formatSmallTex(triplet.tripartiteNegativity)}`,
                { full: true },
              )}
            </div>`,
          )}

          ${renderStep(
            "Step 5",
            "Coffman–Kundu–Wootters 3-Tangle &amp; Monogamy",
            `<div class="et-math-grid">
              ${renderMathCard(
                "Cayley Hyperdeterminant Invariants",
                gathered([
                  `d_1 = ${formatComplexTex(d1[0], d1[1], 3)}, \\quad d_2 = ${formatComplexTex(d2[0], d2[1], 3)}, \\quad d_3 = ${formatComplexTex(d3[0], d3[1], 3)}`,
                  `\\tau_3 = 4\\,|d_1 - 2d_2 + 4d_3| = ${formatSmallTex(tau3)}`,
                ]),
                { full: true },
              )}
              ${
                monogamy
                  ? renderMathCard(
                      "CKW Monogamy Identity",
                      `C_{q_0(q_1q_2)}^2 = C_{q_0,q_1}^2 + C_{q_0,q_2}^2 + \\tau_3 \\implies ${formatSmallTex(monogamy.cABCSq)} = ${formatSmallTex(monogamy.cABSq)} + ${formatSmallTex(monogamy.cACSq)} + ${formatSmallTex(monogamy.tau3)}`,
                      { full: true },
                    )
                  : ""
              }
            </div>`,
          )}

          ${renderStep(
            "Result",
            `System Verdict — ${EntanglementMath.formatClassification(system.classification)}${system.isGenuine ? ` (${system.profile})` : ""}`,
            `<div class="et-modal-verdict ${system.isGenuine ? "is-entangled" : ""}">${system.description}</div>`,
          )}
        </div>
      `;
    }

    // 4-qubit system: Core Derivation + Extended 4-Qubit Measures
    if (numQubits === 4) {
      const purityTerms2 = cuts2
        .map((cut) => formatLinearEntropyTermTex(cut.purity))
        .join(" + ");
      const tau4Data = system.fourTangle;
      const tau4SumTex =
        tau4Data.terms.length > 0
          ? tau4Data.terms
              .map((term) => {
                const bitsA = term.x.toString(2).padStart(4, "0");
                const bitsB = term.comp.toString(2).padStart(4, "0");
                const sign = term.sign > 0 ? "+" : "-";
                return `${sign}2\\,c_{${bitsA}}c_{${bitsB}}`;
              })
              .join(" ")
              .replace(/^\+/, "")
          : "0";

      const tau4ExprTex =
        tau4Data.terms.length > 0
          ? `\\tau_4(|\\Psi\\rangle) = \\left|\\langle\\Psi^*|\\sigma_y^{\\otimes 4}|\\Psi\\rangle\\right|^2 = \\left|${tau4SumTex}\\right|^2 = \\left|${formatComplexTex(tau4Data.sum[0], tau4Data.sum[1], 3, true)}\\right|^2 = ${formatSmallTex(tau4Data.tau4)}`
          : `\\tau_4(|\\Psi\\rangle) = \\left|\\langle\\Psi^*|\\sigma_y^{\\otimes 4}|\\Psi\\rangle\\right|^2 = ${formatNumber(tau4Data.tau4)}`;
      const showTau4BisepNote = !system.isGenuine && tau4Data.tau4 > EIG_DISPLAY_TOL;

      const cut2MatricesHtml = cuts2
        .map((cut) => {
          const label = `q_${cut.left[0]},q_${cut.left[1]}`;
          const eigStr = cut.eigs
            .map((v) => formatRealPreservingSmall(v, 3))
            .join(",\\; ");
          return renderMathCard(
            `Reduced ${GateMath.toHTML(`\\rho_{${label}}`)} (${GateMath.toHTML(`S = ${formatSmallTex(cut.entropy)}`)})`,
            gathered([
              `\\rho_{${label}} = ${formatMatrixTex(cut.rho, 4)}`,
              `\\lambda = \\{${eigStr}\\}`,
            ]),
            { full: true },
          );
        })
        .join("");

      return `
        <div class="et-modal-content">
          ${renderStep(
            "Step 1",
            "Quantum State &amp; Partial Trace",
            `<div class="et-math-grid">
              ${renderMathCard(`Global 4-Qubit Pure State (Big-Endian ${GateMath.toHTML(bigEndianTex)})`, ketEqTex, { full: true })}
            </div>`,
          )}

          ${renderStep(
            "Step 2",
            "Eigenvalues &amp; Von Neumann Entropies (1-vs-3 &amp; 2-vs-2 Cuts)",
            `<div class="et-cut-table">${renderCutRows(cuts1)}</div>
            <div class="et-cut-table">${renderCutRows(cuts2)}</div>
            <div class="et-math-grid">
              ${renderMathCard(
                "Global Minimum Cut &amp; Exact Tensor Factorization",
                `S_{\\min} = \\min_{A|\\bar{A}} S(\\rho_A) = ${formatSmallTex(system.minCut)}, \\qquad \\text{Factorization: } ${factorTex}`,
                { full: true },
              )}
            </div>`,
          )}

          ${renderStep(
            "Step 3",
            "Quantum Mutual Information &amp; Conditional Entropy",
            `<div class="et-cut-table">${renderCutInfoRows(cuts1)}</div>
            <div class="et-cut-table">${renderCutInfoRows(cuts2)}</div>
            <div class="et-math-grid">
              ${renderMathCard(
                "4-Qubit Total Correlation",
                `T(${qListTex}) = \\sum_{k=0}^{3} S(q_k) = ${totalCorrSum} = ${formatSmallTex(system.totalCorrelation)}`,
                { full: true },
              )}
            </div>
            ${negCondAlertHtml}`,
          )}

          ${renderSectionHead("EXTENDED MEASURES · 4-QUBIT")}

          ${renderStep(
            "Step 4",
            "2-vs-2 Reduced Density Matrices &amp; Spectra",
            `<div class="et-math-grid">
              ${cut2MatricesHtml}
            </div>`,
          )}

          ${renderStep(
            "Step 5",
            "Multipartite Invariants (Meyer–Wallach Q₁, Scott Q₂ &amp; 4-Tangle τ₄)",
            `<div class="et-math-grid">
              ${renderMathCard(
                "Meyer–Wallach Global Entanglement (m = 1)",
                `Q_1(|\\Psi\\rangle) = \\frac{2}{4}\\sum_{k=0}^{3}\\big(1 - \\mathrm{Tr}(\\rho_k^2)\\big) = \\frac{1}{2}\\big(${purityTerms1}\\big) = ${formatSmallTex(system.meyerWallach)}`,
                { full: true },
              )}
              ${renderMathCard(
                "Scott 2-vs-2 Entanglement Measure (m = 2; 4-Qubit Bound Q₂ ≤ 8/9 ≈ 0.889)",
                `Q_2(|\\Psi\\rangle) = \\frac{4}{9}\\sum_{S \\in \\{\\{0,1\\},\\{0,2\\},\\{0,3\\}\\}}\\big(1 - \\mathrm{Tr}(\\rho_S^2)\\big) = \\frac{4}{9}\\big(${purityTerms2}\\big) = ${formatSmallTex(system.scottQ2)}`,
                { full: true },
              )}
              ${renderMathCard(
                "Wong–Christensen 4-Tangle (Satisfies τ₄ = 4Q₁ − 9Q₂/2 on All 4-Qubit Pure States)",
                tau4ExprTex,
                { full: true },
              )}
            </div>
            ${showTau4BisepNote ? `<div class="et-quantum-alert">Because ${GateMath.toHTML("\\tau_4 = |\\langle\\Psi^*|\\sigma_y^{\\otimes 4}|\\Psi\\rangle|^2")} is the squared quadratic ${GateMath.toHTML("\\mathrm{SL}(2,\\mathbb{C})^{\\otimes 4}")} invariant, it remains non-zero on biseparable entangled ${GateMath.toHTML("2\\text{Q} \\otimes 2\\text{Q}")} products (${GateMath.toHTML("\\tau_4 = C_{AB}^2 C_{CD}^2")}). Genuine 4-qubit entanglement is certified by all ${system.cuts.length} bipartition cuts satisfying ${GateMath.toHTML("S_{\\min} > 0")}.</div>` : ""}`,
          )}

          ${renderStep(
            "Result",
            `System Verdict — ${EntanglementMath.formatClassification(system.classification)}${system.isGenuine ? ` (${system.profile})` : ""}`,
            `<div class="et-modal-verdict ${system.isGenuine ? "is-entangled" : ""}">${system.description}</div>`,
          )}
        </div>
      `;
    }

    // General n >= 5 fallback using dynamic bipartitions and Scott Q1/Q2
    return `
      <div class="et-modal-content">
        ${renderStep(
          "Step 1",
          "Quantum State &amp; Partial Trace",
          `<div class="et-math-grid">
            ${renderMathCard(`Global ${numQubits}-Qubit Pure State (Big-Endian ${GateMath.toHTML(bigEndianTex)})`, ketEqTex, { full: true })}
          </div>`,
        )}
        ${renderStep(
          "Step 2",
          `Bipartition Cuts (${system.cuts.length} Unique Cuts)`,
          `<div class="et-cut-table">${renderCutRows(system.cuts)}</div>
          <div class="et-math-grid">
            ${renderMathCard(
              "Global Minimum Cut &amp; Exact Tensor Factorization",
              `S_{\\min} = ${formatSmallTex(system.minCut)}, \\qquad \\text{Factorization: } ${factorTex}`,
              { full: true },
            )}
          </div>`,
        )}
        ${renderStep(
          "Step 3",
          "Quantum Mutual Information &amp; Conditional Entropy",
          `<div class="et-cut-table">${renderCutInfoRows(system.cuts)}</div>
          ${negCondAlertHtml}`,
        )}
        ${renderSectionHead(`EXTENDED MEASURES · ${numQubits}-QUBIT`)}
        ${renderStep(
          "Step 4",
          "Meyer–Wallach Q₁ &amp; Scott Q₂",
          `<div class="et-math-grid">
            ${renderMathCard("Meyer–Wallach Q₁", `Q_1(|\\Psi\\rangle) = ${formatSmallTex(system.meyerWallach)}`, { full: true })}
            ${system.scottQ2 !== null ? renderMathCard("Scott Q₂", `Q_2(|\\Psi\\rangle) = ${formatSmallTex(system.scottQ2)}`, { full: true }) : ""}
          </div>`,
        )}
        ${renderStep(
          "Result",
          `System Verdict — ${EntanglementMath.formatClassification(system.classification)}${system.isGenuine ? ` (${system.profile})` : ""}`,
          `<div class="et-modal-verdict ${system.isGenuine ? "is-entangled" : ""}">${system.description}</div>`,
        )}
      </div>
    `;
  }

  // Open the modal for a specific 2-qubit pair
  function openPair(state, qA, qB) {
    createModalHTML();
    if (!modalEl) {
      return;
    }
    const contentEl = modalEl.querySelector("#entanglement-modal-content");
    modalEl.querySelector("#entanglement-modal-title").textContent =
      `Pairwise Derivation — q${qA} ↔ q${qB}`;
    contentEl.innerHTML = buildPairHTML(state, qA, qB);
    modalEl.classList.add("open");
    contentEl.scrollTop = 0;
  }

  // Open the modal for a specific 3-qubit triplet
  function openTriplet(state, qA, qB, qC) {
    createModalHTML();
    if (!modalEl) {
      return;
    }
    const contentEl = modalEl.querySelector("#entanglement-modal-content");
    modalEl.querySelector("#entanglement-modal-title").textContent =
      `Tripartite Derivation — q${qA}, q${qB}, q${qC}`;
    contentEl.innerHTML = buildTripletHTML(state, qA, qB, qC);
    modalEl.classList.add("open");
    contentEl.scrollTop = 0;
  }

  // Open the modal for the full multipartite system derivation
  function openSystem(state) {
    createModalHTML();
    if (!modalEl) {
      return;
    }
    const contentEl = modalEl.querySelector("#entanglement-modal-content");
    modalEl.querySelector("#entanglement-modal-title").textContent =
      `System Entanglement Derivation — ${state.numQubits} Qubits`;
    contentEl.innerHTML = buildSystemHTML(state);
    modalEl.classList.add("open");
    contentEl.scrollTop = 0;
  }

  // Close the derivation modal
  function close() {
    if (!modalEl) {
      return;
    }
    modalEl.classList.remove("open");
  }

  return {
    openPair,
    openTriplet,
    openSystem,
    close,
  };
})();
