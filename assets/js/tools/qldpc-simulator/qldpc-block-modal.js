// QUANTUM LABS — qLDPC Block Modal
// Controls the sub-modal overlay for inspecting qLDPC pipeline blocks.
// Mirrors qecc-block-modal.js with KaTeX derivations, paper sc-grid circuits, and monochrome canvases.

import { GateMath } from "../../core/math-renderer.js";
import { QLDPCDecoder } from "./qldpc-decoder.js";

export const QLDPCBlockModal = (() => {
  "use strict";

  let modalEl = null;
  let currentOnClose = null;
  let selectedCheckType = "X";
  let selectedCheckIdx = 0;

  // Create and append the reusable block inspection modal element idempotently.
  function createModalHTML() {
    if (document.getElementById("qldpc-block-modal")) return;

    const div = document.createElement("div");
    div.className = "modal-overlay";
    div.id = "qldpc-block-modal";
    div.setAttribute("role", "dialog");
    div.setAttribute("aria-modal", "true");
    div.innerHTML = `
      <div class="modal-container" style="max-width: 820px; margin: auto;">
        <div class="modal-body" id="qldpc-block-modal-body">
          <div class="param-header">
            <label id="qldpc-block-modal-title"></label>
          </div>
          <div id="qldpc-block-modal-content"></div>
          <div class="modal-actions">
            <div class="modal-actions-right">
              <button class="btn" id="qldpc-block-modal-close">Close</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(div);
    modalEl = div;

    div.querySelector("#qldpc-block-modal-close").addEventListener("click", close);
    div.addEventListener("click", (e) => {
      if (e.target === div) close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalEl?.classList.contains("open")) close();
    });
  }

  // Open the modal for a specific qLDPC pipeline block with optional preset parameters.
  function open(blockId, data, onClose, opts = {}) {
    createModalHTML();
    if (!modalEl) return;

    currentOnClose = onClose || null;
    selectedCheckType = "X";
    selectedCheckIdx = 0;

    const titleEl = modalEl.querySelector("#qldpc-block-modal-title");
    const contentEl = modalEl.querySelector("#qldpc-block-modal-content");

    const { title, html, afterRender } = renderBlockContent(blockId, data, opts);
    titleEl.textContent = title;
    contentEl.innerHTML = html;

    modalEl.classList.add("open");
    if (typeof afterRender === "function") {
      requestAnimationFrame(() => afterRender(contentEl));
    }
  }

  // Close the modal and invoke the optional onClose callback.
  function close() {
    if (!modalEl) return;
    modalEl.classList.remove("open");
    if (typeof currentOnClose === "function") currentOnClose();
    currentOnClose = null;
  }

  // Render an empty placeholder message inside the modal.
  function renderEmptyState(msg) {
    return `<p class="qecc-modal-desc qecc-modal-desc--center">${msg}</p>`;
  }

  // Block Content Renderers

  // Dispatch to the appropriate renderer for the clicked pipeline block.
  function renderBlockContent(blockId, data, opts = {}) {
    if (!data) {
      return { title: "qLDPC Block", html: renderEmptyState("Analyze a code first to inspect this block.") };
    }
    switch (blockId) {
      case "encoder":         return renderEncoder(data);
      case "quantum-channel": return renderQuantumChannel(data);
      case "stabilizer":      return renderStabilizer(data);
      case "syndrome":        return renderSyndromeProcessing(data);
      case "correction":      return renderErrorCorrection(data, opts);
      default:                return { title: "Unknown Block", html: renderEmptyState("No content available.") };
    }
  }

  // Encoder

  // Format a small binary matrix as a compact KaTeX bmatrix string.
  function formatSmallMatrixTex(mat) {
    const rows = mat.map((r) => r.join(" & ")).join(" \\\\ ");
    return `\\begin{bmatrix} ${rows} \\end{bmatrix}`;
  }

  // Format a user-entered bivariate polynomial string into valid KaTeX with braced exponents.
  function formatPolynomialTex(rawStr) {
    const supMap = {
      "⁻": "-",
      "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
      "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
    };
    const normalizeExp = (exp) => (/^-0+$/.test(exp) ? "0" : exp);
    return String(rawStr || "")
      .trim()
      .toLowerCase()
      .replace(/\s*(⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_, seq) => `^{${normalizeExp(seq.split("").map((ch) => supMap[ch]).join(""))}}`)
      .replace(/\s*\^\s*([-−]?\d+)/g, (_, exp) => `^{${normalizeExp(exp.replace("−", "-"))}}`)
      .replace(/\s*\*\s*/g, "")
      .replace(/\s*\+\s*/g, " + ")
      .replace(/\s+/g, " ");
  }

  // Check whether a Bivariate Bicycle code satisfies Bravyi et al. (2024)'s (3,3) weight-6 depth-7 CNOT schedule.
  function hasBalancedBBDepth7Schedule(data) {
    return (
      data?.family === "bb" &&
      data.meta?.hasToricLayout === true &&
      data.meta?.aTerms?.length === 3 &&
      data.meta?.bTerms?.length === 3 &&
      data.wcX === 6 &&
      data.wcZ === 6
    );
  }

  // Format a single sector distance (exact value or certified lower/upper bound) in KaTeX.
  function formatSectorBoundTex(sym, val, exact, lb) {
    if (exact) return `${sym} = ${val}`;
    if (lb !== null && lb > 1) return `${lb} \\le ${sym} \\le ${val}`;
    return `${sym} \\le ${val}`;
  }

  // Format the exact or bounded code distance expression in KaTeX for Encoder parameters.
  function formatDistanceTex(data) {
    const {
      family,
      k,
      d,
      dX,
      dZ,
      dExact,
      dXExact = dExact && dX !== null,
      dZExact = dExact && dZ !== null,
      dLowerBound = null,
      dXLowerBound = null,
      dZLowerBound = null,
      meta,
    } = data;

    if (k === 0) {
      return "K = 0 \\;\\text{(no logical qubits encoded)}";
    }
    if (dExact && dX !== null && dZ !== null) {
      if (
        family === "hgp" &&
        dXExact &&
        dZExact &&
        (meta.k1 === 0 || meta.k2 === 0 || (meta.d1Exact !== false && meta.d2Exact !== false)) &&
        (meta.k1T === 0 || meta.k2T === 0 || (meta.d1TExact !== false && meta.d2TExact !== false))
      ) {
        const dxParts = [];
        const dzParts = [];
        if (meta.k1 > 0 && meta.k2 > 0 && meta.d2 !== null && meta.d1 !== null) {
          dxParts.push(`d_2 = ${meta.d2}`);
          dzParts.push(`d_1 = ${meta.d1}`);
        }
        if (meta.k1T > 0 && meta.k2T > 0 && meta.d1T !== null && meta.d2T !== null) {
          dxParts.push(`d_1^T = ${meta.d1T}`);
          dzParts.push(`d_2^T = ${meta.d2T}`);
        }
        if (dxParts.length > 0 && dzParts.length > 0) {
          const dxExpr = dxParts.length > 1 ? `\\min(${dxParts.join(",\\, ")}) = ${dX}` : dxParts[0];
          const dzExpr = dzParts.length > 1 ? `\\min(${dzParts.join(",\\, ")}) = ${dZ}` : dzParts[0];
          return `d_X = ${dxExpr}, \\quad d_Z = ${dzExpr} \\;\\implies\\; d = ${d}`;
        }
      }
      const xTex = formatSectorBoundTex("d_X", dX, dXExact, dXLowerBound);
      const zTex = formatSectorBoundTex("d_Z", dZ, dZExact, dZLowerBound);
      return `${xTex}, \\quad ${zTex} \\;\\implies\\; d = ${d}`;
    }
    if (dExact) {
      return `d = ${d}`;
    }
    if (typeof d === "string" && d.startsWith("≤")) {
      const ubStr = d.slice(1);
      if (family === "bb" && dX !== null) {
        if (dLowerBound !== null && dLowerBound > 1) {
          return `${dLowerBound} \\le d_X = d_Z \\le ${dX} \\;\\text{(exact lower bound,\\; ISD upper bound)}`;
        }
        return `d_X = d_Z \\le ${dX} \\;\\text{(ISD upper bound)}`;
      }
      if (dX !== null && dZ !== null) {
        const xTex = formatSectorBoundTex("d_X", dX, dXExact, dXLowerBound);
        const zTex = formatSectorBoundTex("d_Z", dZ, dZExact, dZLowerBound);
        const dTex = dLowerBound !== null && dLowerBound > 1 ? `${dLowerBound} \\le d \\le ${ubStr}` : `d \\le ${ubStr}`;
        return `${xTex}, \\quad ${zTex} \\;\\implies\\; ${dTex} \\;\\text{(ISD upper bound)}`;
      }
      if (dLowerBound !== null && dLowerBound > 1) {
        return `${dLowerBound} \\le d \\le ${ubStr} \\;\\text{(exact lower bound,\\; ISD upper bound)}`;
      }
      return `d \\le ${ubStr} \\;\\text{(ISD upper bound)}`;
    }
    return "";
  }

  // Build the algebraic code construction and CSS orthogonality proof HTML section.
  function buildAlgebraicConstructionHtml(data) {
    const { family, n, k, meta, Hx, Hz, rxObj, rzObj, ortho } = data;
    const distTex = formatDistanceTex(data);

    if (family === "hgp") {
      const showInputMats = meta.r1 <= 6 && meta.n1 <= 10 && meta.r2 <= 6 && meta.n2 <= 10;

      return `
        <div class="qecc-modal-subsection-label mt-sp6">Hypergraph Product (Tillich–Zémor)</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(`H_X = \\big[\\, H_1 \\otimes I_{${meta.n2}} \\;\\big|\\; I_{${meta.r1}} \\otimes H_2^T \\,\\big] \\quad (${Hx.length} \\times ${n})`, true)}
          ${GateMath.toHTML(`H_Z = \\big[\\, I_{${meta.n1}} \\otimes H_2 \\;\\big|\\; H_1^T \\otimes I_{${meta.r2}} \\,\\big] \\quad (${Hz.length} \\times ${n})`, true)}
        </div>

        ${showInputMats ? `
          <div class="qecc-modal-subsection-label mt-sp6">Classical Input Matrices</div>
          <div class="qecc-modal-math-block">
            ${GateMath.toHTML(`H_1 = ${formatSmallMatrixTex(meta.H1)}, \\qquad H_2 = ${formatSmallMatrixTex(meta.H2)}`, true)}
          </div>
        ` : ""}

        <div class="qecc-modal-subsection-label mt-sp6">CSS Orthogonality (${GateMath.toHTML("H_X H_Z^T = 0")})</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(`H_X H_Z^T = (H_1 \\otimes I_{${meta.n2}})(I_{${meta.n1}} \\otimes H_2^T) + (I_{${meta.r1}} \\otimes H_2^T)(H_1 \\otimes I_{${meta.r2}})`, true)}
          ${GateMath.toHTML("= (H_1 \\otimes H_2^T) + (H_1 \\otimes H_2^T) \\equiv 0 \\pmod{2}", true)}
        </div>

        <div class="qecc-modal-subsection-label mt-sp6">Code Parameters</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(`N = n_1 n_2 + r_1 r_2 = (${meta.n1})(${meta.n2}) + (${meta.r1})(${meta.r2}) = ${n}`, true)}
          ${GateMath.toHTML(`K = k_1 k_2 + k_1^T k_2^T = (${meta.k1})(${meta.k2}) + (${meta.k1T})(${meta.k2T}) = ${k}`, true)}
          ${distTex ? GateMath.toHTML(distTex, true) : ""}
        </div>
      `;
    }

    if (family === "bb") {
      const lm = meta.l * meta.m;
      const aTex = formatPolynomialTex(meta.aStr);
      const bTex = formatPolynomialTex(meta.bStr);
      const aShifts = meta.aTerms.length ? meta.aTerms.map(([dx, dy]) => `(${dx},${dy})`).join(",\\; ") : "\\varnothing";
      const bShifts = meta.bTerms.length ? meta.bTerms.map(([dx, dy]) => `(${dx},${dy})`).join(",\\; ") : "\\varnothing";
      return `
        <div class="qecc-modal-subsection-label mt-sp6">Bivariate Bicycle Construction (${GateMath.toHTML(`\\mathbb{F}_2[x,y] / (x^{${meta.l}}-1,\\, y^{${meta.m}}-1)`)})</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(`x = S_{${meta.l}} \\otimes I_{${meta.m}}, \\qquad y = I_{${meta.l}} \\otimes S_{${meta.m}} \\quad (${lm} \\times ${lm})`, true)}
          ${GateMath.toHTML(`H_X = \\big[\\, A \\;\\big|\\; B \\,\\big], \\qquad H_Z = \\big[\\, B^T \\;\\big|\\; A^T \\,\\big]`, true)}
        </div>

        <div class="qecc-modal-subsection-label mt-sp6">Shift Polynomials</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(`A(x,y) = ${aTex} \\;\\longrightarrow\\; \\text{shifts } ${aShifts}`, true)}
          ${GateMath.toHTML(`B(x,y) = ${bTex} \\;\\longrightarrow\\; \\text{shifts } ${bShifts}`, true)}
        </div>

        <div class="qecc-modal-subsection-label mt-sp6">CSS Orthogonality (${GateMath.toHTML("H_X H_Z^T = 0")})</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML("H_X H_Z^T = AB + BA \\equiv 0 \\pmod{2} \\quad (xy = yx)", true)}
        </div>

        <div class="qecc-modal-subsection-label mt-sp6">Code Parameters</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(`N = 2\\ell m = 2(${meta.l})(${meta.m}) = ${n}`, true)}
          ${GateMath.toHTML(`K = N - \\mathrm{rank}(H_X) - \\mathrm{rank}(H_Z) = ${n} - ${rxObj.rank} - ${rzObj.rank} = ${k}`, true)}
          ${distTex ? GateMath.toHTML(distTex, true) : ""}
        </div>
      `;
    }

    return `
      <div class="qecc-modal-subsection-label mt-sp6">Custom Sparse CSS Verification</div>
      <div class="qecc-modal-math-block">
        ${GateMath.toHTML(`H_X \\in \\mathbb{F}_2^{${Hx.length} \\times ${n}} \\;(\\mathrm{rank} = ${rxObj.rank}), \\qquad H_Z \\in \\mathbb{F}_2^{${Hz.length} \\times ${n}} \\;(\\mathrm{rank} = ${rzObj.rank})`, true)}
        ${GateMath.toHTML(`H_X H_Z^T \\equiv 0 \\pmod{2} : \\; \\text{${ortho ? "Valid" : "Failed"}}`, true)}
        ${GateMath.toHTML(`K = N - \\mathrm{rank}(H_X) - \\mathrm{rank}(H_Z) = ${n} - ${rxObj.rank} - ${rzObj.rank} = ${k}`, true)}
        ${distTex ? GateMath.toHTML(distTex, true) : ""}
      </div>
    `;
  }

  // Render the Encoder block (Logical Encoding Map, Algebraic Construction & CSS Homology).
  function renderEncoder(data) {
    const { n, k, d, rxObj, rzObj } = data;
    const title = `Encoder of [[${n}, ${k}, ${d}]] Quantum LDPC Codes`;
    const r = rxObj.rank + rzObj.rank;
    const encMapTex =
      k > 0
        ? `|0\\rangle^{\\otimes ${r}} \\otimes |\\psi\\rangle \\;\\longmapsto\\; |\\psi_L\\rangle \\in \\mathcal{C} \\subset (\\mathbb{C}^2)^{\\otimes ${n}} \\quad (${k}\\text{ logical qubits})`
        : `|0\\rangle^{\\otimes ${n}} \\;\\longmapsto\\; |\\psi_L\\rangle \\in \\mathcal{C} \\quad (K = 0,\\; \\text{stabilizer state})`;

    const html = `
      <div class="qecc-modal-section">
        <div class="qecc-modal-subsection-label">Logical Encoding Map (${GateMath.toHTML("|\\psi\\rangle \\mapsto |\\psi_L\\rangle")})</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(encMapTex, true)}
        </div>
        ${buildAlgebraicConstructionHtml(data)}

        <div class="qecc-modal-subsection-label mt-sp6">CSS Homology &amp; Canonical Logical Basis</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(`\\dim\\big(\\ker H_Z / \\mathrm{rowspace}\\, H_X\\big) = (${n} - ${rzObj.rank}) - ${rxObj.rank} = ${k}`, true)}
          ${GateMath.toHTML(`\\dim\\big(\\ker H_X / \\mathrm{rowspace}\\, H_Z\\big) = (${n} - ${rxObj.rank}) - ${rzObj.rank} = ${k}`, true)}
          ${k > 0 ? GateMath.toHTML(`\\bar{X}_i \\bar{Z}_j = (-1)^{\\delta_{ij}} \\bar{Z}_j \\bar{X}_i \\quad (1 \\le i, j \\le ${k})`, true) : ""}
        </div>
      </div>
    `;
    return { title, html };
  }

  // Quantum Channel

  // Render the Quantum Channels block (CSS Pauli Noise Model & Decoupled Syndrome Map).
  function renderQuantumChannel(data) {
    const { n, k, d, xSup, zSup } = data;
    const title = `Quantum Channel of [[${n}, ${k}, ${d}]] Quantum LDPC Codes`;
    const html = `
      <div class="qecc-modal-section">
        <div class="qecc-modal-subsection-label">Channel Action &amp; CSS Pauli Error Model</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(`|\\psi_R\\rangle = E\\,|\\psi_L\\rangle, \\qquad E \\propto X^{e_X} Z^{e_Z} \\quad (e_X, e_Z \\in \\mathbb{F}_2^{${n}})`, true)}
        </div>
        <ul class="qecc-modal-math-list">
          <li><span class="qecc-modal-math-term">${GateMath.toHTML("e_X, e_Z")}</span>: Binary error indicator vectors over ${GateMath.toHTML(`\\mathbb{F}_2^{${n}}`)} specifying which physical qubits suffer ${GateMath.toHTML("X")} (bit-flip) or ${GateMath.toHTML("Z")} (phase-flip) errors.</li>
          <li><span class="qecc-modal-math-term">${GateMath.toHTML("Y_q")}</span>: Since ${GateMath.toHTML("Y_q = i X_q Z_q")}, a ${GateMath.toHTML("Y")} error sets both ${GateMath.toHTML("(e_X)_q = 1")} and ${GateMath.toHTML("(e_Z)_q = 1")}, triggering ${GateMath.toHTML("s_Z")} and ${GateMath.toHTML("s_X")} independently.</li>
          <li><span class="qecc-modal-math-term">${GateMath.toHTML("N")}</span>: Total physical data qubits in the code block (${GateMath.toHTML(`N = ${n}`)}).</li>
        </ul>

        <div class="qecc-modal-subsection-label mt-sp6">Single-Qubit CSS Error Space (Syndrome Tab)</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(`\\mathcal{E}_1^{\\mathrm{CSS}} = \\{ I^{\\otimes ${n}} \\} \\cup \\{ X_q, Z_q \\mid q \\in \\{0, \\dots, ${n - 1}\\} \\}, \\qquad |\\mathcal{E}_1^{\\mathrm{CSS}}| = 2N + 1 = ${2 * n + 1}`, true)}
        </div>
        <p class="qecc-modal-desc qecc-modal-desc--center">
          Because CSS stabilizers decouple ${GateMath.toHTML("X")} and ${GateMath.toHTML("Z")} checks, evaluating ${GateMath.toHTML("2N + 1")} single-qubit CSS errors fully characterizes ${GateMath.toHTML("t = 1")} correctability; multi-qubit patterns (${GateMath.toHTML("w(e) \\ge 1")}) can be injected interactively in the <strong>Error Correction</strong> block.
        </p>

        <div class="qecc-modal-subsection-label mt-sp6">Decoupled CSS Syndrome Mapping</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(`s_Z = H_Z e_X \\pmod{2} \\in \\mathbb{F}_2^{${zSup.length}} \\quad (Z\\text{-stabilizers detect } X\\text{ errors})`, true)}
          ${GateMath.toHTML(`s_X = H_X e_Z \\pmod{2} \\in \\mathbb{F}_2^{${xSup.length}} \\quad (X\\text{-stabilizers detect } Z\\text{ errors})`, true)}
        </div>
      </div>
    `;
    return { title, html };
  }

  // Stabilizer

  // Render an exact binary table for small N <= 20 matching QECC's qecc-matrix-table style.
  function renderBinaryTable(mat, label, splitCol) {
    const cols = mat[0].length;
    const rowsHtml = mat
      .map((row) => {
        const tds = Array.from(row)
          .map((val, c) => {
            const cls = [
              val ? "qecc-matrix-one" : "qecc-matrix-zero",
              c === splitCol - 1 ? "qldpc-split-col" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return `<td class="${cls}">${val}</td>`;
          })
          .join("");
        return `<tr>${tds}</tr>`;
      })
      .join("");
    const splitHint = splitCol > 0 ? " · dashed line = [Left | Right] block boundary" : "";
    return `
      <div class="qldpc-bin-wrap">
        <div class="qecc-modal-subsection-label">${label} (${mat.length} × ${cols}${splitHint})</div>
        <div class="qldpc-bin-scroll">
          <table class="qecc-matrix-table qldpc-matrix-table"><tbody>${rowsHtml}</tbody></table>
        </div>
      </div>
    `;
  }

  // Draw a monochrome ember sparsity heatmap (spy) of a binary matrix on a canvas.
  function drawSpyCanvas(canvas, mat, splitCol, highlightOpts = null) {
    if (!canvas || !mat.length) return;
    const ctx = canvas.getContext("2d");
    const styles = getComputedStyle(document.documentElement);
    const ember = styles.getPropertyValue("--ember").trim() || "#C44B2B";
    const ember10 = styles.getPropertyValue("--ember-10").trim() || "rgba(196, 75, 43, 0.1)";
    const ember20 = styles.getPropertyValue("--ember-20").trim() || "rgba(196, 75, 43, 0.2)";
    const wire = styles.getPropertyValue("--wire-light").trim() || "#383838";

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const rows = mat.length;
    const cols = mat[0].length;
    const cell = Math.min((W - 16) / cols, (H - 16) / rows);
    const ox = (W - cols * cell) / 2;
    const oy = (H - rows * cell) / 2;
    canvas._spyLayout = { rows, cols, cell, ox, oy };

    if (highlightOpts) {
      const { startRow, endRow, focusRow } = highlightOpts;
      if (startRow !== undefined && endRow !== undefined && (startRow > 0 || endRow < rows)) {
        ctx.fillStyle = ember10;
        ctx.fillRect(ox, oy + startRow * cell, cols * cell, (endRow - startRow) * cell);
      }
      if (focusRow >= 0 && focusRow < rows) {
        ctx.fillStyle = ember20;
        ctx.fillRect(ox, oy + focusRow * cell, cols * cell, cell);
        ctx.fillStyle = ember;
        ctx.fillRect(Math.max(0, ox - 4), oy + focusRow * cell, 3, Math.max(2, cell));
      }
    }

    ctx.strokeStyle = wire;
    ctx.lineWidth = 1;
    ctx.strokeRect(ox, oy, cols * cell, rows * cell);

    if (splitCol > 0 && splitCol < cols) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = ember;
      ctx.beginPath();
      ctx.moveTo(ox + splitCol * cell, oy);
      ctx.lineTo(ox + splitCol * cell, oy + rows * cell);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = ember;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (mat[r][c]) {
          const pad = cell > 4 ? 0.5 : 0;
          ctx.fillRect(
            ox + c * cell + pad,
            oy + r * cell + pad,
            Math.max(1.5, cell - pad * 2),
            Math.max(1.5, cell - pad * 2),
          );
        }
      }
    }
  }

  // Map a pointer click on a spy canvas to the corresponding check row index (or -1 if outside).
  function getSpyClickedRow(canvas, event) {
    const layout = canvas?._spyLayout;
    if (!layout || !event || typeof canvas.getBoundingClientRect !== "function") return -1;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const row = Math.floor((y - layout.oy) / layout.cell);
    return row >= 0 && row < layout.rows ? row : -1;
  }

  // Build QECC-style paper sc-grid HTML for a slice of Hx or Hz stabilizer generators.
  function buildStabilizerCircuitHtml(data, sym, startIdx, endIdx, focusRow, activeOnly) {
    const sups = sym === "X" ? data.xSup : data.zSup;
    const cols = endIdx - startIdx;
    if (cols <= 0) {
      return renderEmptyState(`No ${sym}-stabilizer checks defined.`);
    }

    let rowQubits;
    if (activeOnly) {
      const used = new Set();
      for (let r = startIdx; r < endIdx; r++) {
        for (const q of sups[r]) used.add(q);
      }
      rowQubits = Array.from(used).sort((a, b) => a - b);
      if (rowQubits.length === 0) {
        return renderEmptyState("Selected checks have empty support.");
      }
    } else {
      rowQubits = Array.from({ length: data.n }, (_, i) => i);
    }

    const qToRow = new Map();
    rowQubits.forEach((q, idx) => qToRow.set(q, idx));
    const numRows = rowQubits.length;
    const colLWire = 3;
    const colGBase = 4;
    const colRWire = colGBase + cols;
    const colRBrace = colRWire + 1;
    const colRLabel = colRBrace + 1;
    const gridCols = `auto 10px 20px repeat(${cols}, 40px) 20px 10px auto`;

    const pauliHtml = GateMath.toHTML(`\\mathbf{${sym}}`);
    const psiRHtml = GateMath.toHTML("|\\psi_R\\rangle");

    let html = `
      <div class="sc-grid" style="grid-template-columns: ${gridCols}; grid-template-rows: 36px repeat(${numRows}, 28px) 10px 10px auto; --sc-col-width: 40px;">
        <div class="sc-label" style="grid-column: 1; grid-row: 2 / ${numRows + 2};">${psiRHtml}</div>
        <div class="sc-brace" style="grid-column: 2; grid-row: 2 / ${numRows + 2};">
          <svg preserveAspectRatio="none" viewBox="0 0 10 100">
            <path d="M 10,0 C 8,0 5,2 5,15 L 5,35 C 5,48 2,50 0,50 C 2,50 5,52 5,65 L 5,85 C 5,98 8,100 10,100" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/>
          </svg>
        </div>
        <div class="sc-brace" style="grid-column: ${colRBrace}; grid-row: 2 / ${numRows + 2};">
          <svg preserveAspectRatio="none" viewBox="0 0 10 100">
            <path d="M 0,0 C 2,0 5,2 5,15 L 5,35 C 5,48 8,50 10,50 C 8,50 5,52 5,65 L 5,85 C 5,98 2,100 0,100" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/>
          </svg>
        </div>
        <div class="sc-label" style="grid-column: ${colRLabel}; grid-row: 2 / ${numRows + 2};">${psiRHtml}</div>
        <div class="sc-bottom-brace" style="grid-column: ${colGBase} / ${colRWire}; grid-row: ${numRows + 3};">
          <svg preserveAspectRatio="none" viewBox="0 0 100 10">
            <path d="M 0,0 C 0,2 2,5 15,5 L 35,5 C 48,5 50,8 50,10 C 50,8 52,5 65,5 L 85,5 C 98,5 100,2 100,0" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/>
          </svg>
        </div>
        <div class="sc-label sc-label--dot" style="grid-column: ${colGBase} / ${colRWire}; grid-row: ${numRows + 4};">${GateMath.toHTML("\\LARGE \\cdot")}</div>
    `;

    for (let j = 0; j < cols; j++) {
      const genIdx = startIdx + j;
      const focusCls = genIdx === focusRow ? " qldpc-gen-focus" : "";
      html += `<button type="button" class="sc-header sc-header--bottom qldpc-sc-hdr-btn${focusCls}" data-gen-idx="${genIdx}" style="grid-column: ${colGBase + j}; grid-row: 1;" title="Highlight row ${genIdx + 1} in spy(H_${sym})">${GateMath.toHTML(`g^{${sym}}_{${genIdx + 1}}`)}</button>`;
    }

    for (let i = 0; i < numRows; i++) {
      html += `<div class="sc-h-wire sc-h-wire--flush" style="grid-column: ${colLWire} / ${colRBrace}; grid-row: ${i + 2};"></div>`;
    }

    let nodesHtml = "";
    for (let j = 0; j < cols; j++) {
      const genIdx = startIdx + j;
      const sup = sups[genIdx];
      const focusCls = genIdx === focusRow ? " qldpc-gen-focus" : "";
      let firstRow = -1;
      for (let s = 0; s < sup.length; s++) {
        const q = sup[s];
        const row = qToRow.get(q);
        if (row === undefined) continue;
        if (firstRow === -1 || row < firstRow) firstRow = row;
        const lbl = data.dataCoords?.[q]?.lbl;
        const qTitle = lbl && lbl !== `q${q}` ? `q${q} (${lbl})` : `q${q}`;
        nodesHtml += `<div class="sc-node${focusCls}" style="grid-column: ${colGBase + j}; grid-row: ${row + 2};" title="g^${sym}_${genIdx + 1} on ${qTitle}">${pauliHtml}</div>`;
      }
      if (firstRow !== -1) {
        html += `<div class="sc-v-wire sc-v-wire--flush-end${focusCls}" style="grid-column: ${colGBase + j}; grid-row: ${firstRow + 2} / ${numRows + 3};"></div>`;
      }
    }

    html += `${nodesHtml}</div>`;
    return html;
  }

  // Bind interactive click-to-circuit inspection onto the spy(Hx) and spy(Hz) canvases.
  function bindStabilizerSpyInteraction(root, data) {
    const { Hx, Hz, n, splitCol } = data;
    const PAGE_SIZE = 16;
    const activeOnly = n > 36;
    const state = {
      type: null,      // null | "X" | "Z"
      page: 0,
      focusRow: -1,
    };

    const hxCanvas = root.querySelector("#qldpc-spy-hx");
    const hzCanvas = root.querySelector("#qldpc-spy-hz");
    const hxCard = root.querySelector("#qldpc-spy-card-hx");
    const hzCard = root.querySelector("#qldpc-spy-card-hz");
    const hxCta = hxCard?.querySelector(".qldpc-spy-cta");
    const hzCta = hzCard?.querySelector(".qldpc-spy-cta");
    const panel = root.querySelector("#qldpc-stab-circuit-panel");

    // Compute visible generator range for the active matrix.
    const getWindow = (sym) => {
      const total = sym === "X" ? Hx.length : Hz.length;
      if (total <= 24) {
        return { start: 0, end: total, total, paged: false, maxPage: 0 };
      }
      const maxPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
      state.page = Math.min(Math.max(0, state.page), maxPage);
      const start = state.page * PAGE_SIZE;
      const end = Math.min(total, start + PAGE_SIZE);
      return { start, end, total, paged: true, maxPage };
    };

    // Redraw both spy canvases with current window and focused-row highlights.
    const redrawSpies = () => {
      const xHi = state.type === "X" ? (() => { const w = getWindow("X"); return { startRow: w.start, endRow: w.end, focusRow: state.focusRow }; })() : null;
      const zHi = state.type === "Z" ? (() => { const w = getWindow("Z"); return { startRow: w.start, endRow: w.end, focusRow: state.focusRow }; })() : null;
      drawSpyCanvas(hxCanvas, Hx, splitCol, xHi);
      drawSpyCanvas(hzCanvas, Hz, splitCol, zHi);
      hxCard?.classList.toggle("active", state.type === "X");
      hzCard?.classList.toggle("active", state.type === "Z");
      if (hxCta) hxCta.textContent = state.type === "X" ? "Hide" : "View circuit";
      if (hzCta) hzCta.textContent = state.type === "Z" ? "Hide" : "View circuit";
    };

    // Render the quiet QECC-style Stabilizer Generators circuit panel for the clicked spy image.
    const renderCircuitPanel = (shouldScroll = false) => {
      redrawSpies();
      if (!panel) return;
      if (!state.type) {
        panel.classList.add("hidden");
        panel.innerHTML = "";
        return;
      }

      const sym = state.type;
      const win = getWindow(sym);
      const rangeLabel = win.total > 0 ? `${win.start + 1}–${win.end} / ${win.total}` : "0 / 0";
      const scopeSuffix = activeOnly ? " · active qubits" : "";

      panel.classList.remove("hidden");
      panel.innerHTML = `
        <div class="qldpc-circuit-bar">
          <div class="qecc-modal-subsection-label">
            ${GateMath.toHTML(`H_${sym}`)} Stabilizer Circuit · ${win.total} checks${scopeSuffix}
          </div>
          ${win.paged ? `
            <div class="qldpc-ghost-pager">
              <button type="button" class="qldpc-ghost-step" id="qldpc-stab-prev" title="Previous checks" aria-label="Previous checks">‹</button>
              <span class="qldpc-ck-counter">${rangeLabel}</span>
              <button type="button" class="qldpc-ghost-step" id="qldpc-stab-next" title="Next checks" aria-label="Next checks">›</button>
            </div>
          ` : ""}
        </div>
        <div class="qecc-modal-section--center-scroll qldpc-sc-box qldpc-stab-sc-box">
          ${buildStabilizerCircuitHtml(data, sym, win.start, win.end, state.focusRow, activeOnly)}
        </div>
        <div class="qldpc-tab-hint">
          Click any row in spy(${GateMath.toHTML(`H_${sym}`)}) or any column (${GateMath.toHTML(`g^{${sym}}_i`)}) to spotlight its support.
        </div>
      `;

      panel.querySelector("#qldpc-stab-prev")?.addEventListener("click", () => {
        const w = getWindow(sym);
        state.page = (state.page - 1 + (w.maxPage + 1)) % (w.maxPage + 1);
        renderCircuitPanel(false);
      });
      panel.querySelector("#qldpc-stab-next")?.addEventListener("click", () => {
        const w = getWindow(sym);
        state.page = (state.page + 1) % (w.maxPage + 1);
        renderCircuitPanel(false);
      });
      panel.querySelectorAll(".qldpc-sc-hdr-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = parseInt(btn.dataset.genIdx, 10);
          state.focusRow = state.focusRow === idx ? -1 : idx;
          renderCircuitPanel(false);
        });
      });

      if (shouldScroll && typeof panel.scrollIntoView === "function") {
        panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    };

    // Open, spotlight, or collapse the stabilizer circuit when a spy image card is clicked.
    const openForSpy = (sym, event) => {
      const canvas = sym === "X" ? hxCanvas : hzCanvas;
      const clickedHeader = Boolean(event?.target?.closest?.(".qldpc-spy-hdr"));
      if (state.type === sym && clickedHeader) {
        state.type = null;
        state.focusRow = -1;
        renderCircuitPanel(false);
        return;
      }
      const clickedRow = getSpyClickedRow(canvas, event);
      const wasClosedOrOther = state.type !== sym;
      state.type = sym;
      if (clickedRow >= 0) {
        state.focusRow = clickedRow;
        state.page = Math.floor(clickedRow / PAGE_SIZE);
      } else if (wasClosedOrOther) {
        state.page = 0;
        state.focusRow = -1;
      }
      renderCircuitPanel(wasClosedOrOther);
    };

    // Toggle the stabilizer circuit via keyboard Enter or Space on a spy card.
    const bindSpyKeydown = (card, sym) => {
      card?.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        if (state.type === sym) {
          state.type = null;
          state.focusRow = -1;
          renderCircuitPanel(false);
        } else {
          openForSpy(sym, null);
        }
      });
    };

    hxCard?.addEventListener("click", (e) => openForSpy("X", e));
    hzCard?.addEventListener("click", (e) => openForSpy("Z", e));
    bindSpyKeydown(hxCard, "X");
    bindSpyKeydown(hzCard, "Z");

    redrawSpies();
  }

  // Render the Stabilizer block (Sparse Parity-Check Matrices Hx, Hz & Clickable Spy Circuits).
  function renderStabilizer(data) {
    const { Hx, Hz, n, k, d, splitCol, rxObj, rzObj, wcX, wcZ, wv, wvX, wvZ, fourCyclesX, fourCyclesZ } = data;
    const title = `Stabilizer Generators of [[${n}, ${k}, ${d}]] Quantum LDPC Codes`;
    const onesX = data.xSup.reduce((a, s) => a + s.length, 0);
    const onesZ = data.zSup.reduce((a, s) => a + s.length, 0);
    const density = (((onesX + onesZ) / Math.max(1, (Hx.length + Hz.length) * n)) * 100).toFixed(1);
    const r = rxObj.rank + rzObj.rank;
    const totalChecks = Hx.length + Hz.length;
    const redundant = totalChecks - r;
    const rankLine =
      redundant > 0
        ? `r = \\mathrm{rank}(H_X) + \\mathrm{rank}(H_Z) = ${rxObj.rank} + ${rzObj.rank} = ${r}\\text{ independent } (${totalChecks}\\text{ total checks, } ${redundant}\\text{ redundant})`
        : `r = \\mathrm{rank}(H_X) + \\mathrm{rank}(H_Z) = ${rxObj.rank} + ${rzObj.rank} = ${r}\\text{ independent checks}`;

    const exactTables =
      n <= 20
        ? renderBinaryTable(Hx, `${GateMath.toHTML("H_X")} Exact Binary Matrix`, splitCol) +
          renderBinaryTable(Hz, `${GateMath.toHTML("H_Z")} Exact Binary Matrix`, splitCol)
        : `<p class="qecc-modal-desc qecc-modal-desc--center">With ${GateMath.toHTML(`N = ${n}`)}, the sparse stabilizer matrices are shown as block-partitioned sparsity maps below (lit pixels = 1s, dashed ember line = algebraic block split).</p>`;

    const html = `
      <div class="qecc-modal-section">
        <div class="qecc-modal-subsection-label">Sparse Stabilizer Metrics (${GateMath.toHTML("H_X, H_Z")})</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML(`\\text{Density} = ${density}\\%, \\quad w_c = (${wcX},\\, ${wcZ}), \\quad w_v = ${wv}\\;(w_v^X = ${wvX},\\, w_v^Z = ${wvZ}), \\quad c_4(H_X, H_Z) = (${fourCyclesX},\\, ${fourCyclesZ})`, true)}
          ${GateMath.toHTML(rankLine, true)}
        </div>
        ${exactTables}
        <div class="qldpc-spy-grid">
          <div class="qldpc-spy-card" id="qldpc-spy-card-hx" role="button" tabindex="0" title="Click to inspect H_X stabilizer circuit">
            <div class="qecc-modal-subsection-label qldpc-spy-hdr">
              <span>spy(${GateMath.toHTML("H_X")}) · ${Hx.length} × ${n}</span>
              <span class="qldpc-spy-cta">View circuit</span>
            </div>
            <canvas class="qldpc-modal-canvas" id="qldpc-spy-hx" width="360" height="210"></canvas>
          </div>
          <div class="qldpc-spy-card" id="qldpc-spy-card-hz" role="button" tabindex="0" title="Click to inspect H_Z stabilizer circuit">
            <div class="qecc-modal-subsection-label qldpc-spy-hdr">
              <span>spy(${GateMath.toHTML("H_Z")}) · ${Hz.length} × ${n}</span>
              <span class="qldpc-spy-cta">View circuit</span>
            </div>
            <canvas class="qldpc-modal-canvas" id="qldpc-spy-hz" width="360" height="210"></canvas>
          </div>
        </div>
        <div class="qldpc-stab-circuit-panel hidden" id="qldpc-stab-circuit-panel"></div>
      </div>
    `;

    return {
      title,
      html,
      afterRender: (root) => bindStabilizerSpyInteraction(root, data),
    };
  }

  // Syndrome Processing

  // Compute grid distance between a check and a data qubit, respecting periodic torus boundaries.
  function computeCouplerDistance(data, ptA, ptB) {
    let dx = Math.abs(ptA.gx - ptB.gx);
    let dy = Math.abs(ptA.gy - ptB.gy);
    const wrapX = data.periodicX && dx > data.gridW / 2;
    const wrapY = data.periodicY && dy > data.gridH / 2;
    if (wrapX) dx = data.gridW - dx;
    if (wrapY) dy = data.gridH - dy;
    return { dist: Math.hypot(dx, dy), wraps: wrapX || wrapY };
  }

  // Draw the monochrome lattice footprint highlighting one stabilizer check's local vs. long-range couplers.
  function drawTannerCanvas(canvas, data, ckType, ckIdx, legs) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const styles = getComputedStyle(document.documentElement);
    const bone = styles.getPropertyValue("--bone").trim() || "#F5F0EB";
    const chalk = styles.getPropertyValue("--chalk").trim() || "#D4CFC9";
    const smoke = styles.getPropertyValue("--smoke").trim() || "#5A5A5A";
    const wire = styles.getPropertyValue("--wire").trim() || "#2A2A2A";
    const ember = styles.getPropertyValue("--ember").trim() || "#C44B2B";

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const pad = 20;
    const scale = Math.min((W - pad * 2) / data.gridW, (H - pad * 2) / data.gridH);
    const ox = (W - data.gridW * scale) / 2;
    const oy = (H - data.gridH * scale) / 2;
    const toPx = (pt) => ({ x: ox + pt.gx * scale, y: oy + pt.gy * scale });

    ctx.strokeStyle = wire;
    ctx.lineWidth = 1;
    for (let i = 0; i <= data.gridW; i++) {
      ctx.beginPath();
      ctx.moveTo(ox + i * scale, oy);
      ctx.lineTo(ox + i * scale, oy + data.gridH * scale);
      ctx.stroke();
    }
    for (let j = 0; j <= data.gridH; j++) {
      ctx.beginPath();
      ctx.moveTo(ox, oy + j * scale);
      ctx.lineTo(ox + data.gridW * scale, oy + j * scale);
      ctx.stroke();
    }

    const checkCoords = ckType === "X" ? data.xCoords : data.zCoords;
    if (!checkCoords[ckIdx]) return;
    const ckGrid = checkCoords[ckIdx];
    const ckPt = toPx(ckGrid);
    const supSet = new Set(legs.map((l) => l.q));

    for (const leg of legs) {
      const dpGrid = data.dataCoords[leg.q];
      const dp = toPx(dpGrid);
      ctx.save();
      ctx.strokeStyle = leg.nonlocal ? ember : chalk;
      ctx.lineWidth = leg.nonlocal ? 2 : 1.75;
      if (leg.nonlocal) ctx.setLineDash([5, 4]);

      if (!leg.nonlocal && leg.wraps) {
        // Periodic torus local edge: draw clean exit/entry stubs at the torus boundary
        const dxRaw = dpGrid.gx - ckGrid.gx;
        const dyRaw = dpGrid.gy - ckGrid.gy;
        const stepX = Math.abs(dxRaw) > data.gridW / 2 ? (dxRaw > 0 ? dxRaw - data.gridW : dxRaw + data.gridW) : dxRaw;
        const stepY = Math.abs(dyRaw) > data.gridH / 2 ? (dyRaw > 0 ? dyRaw - data.gridH : dyRaw + data.gridH) : dyRaw;
        const midCk = toPx({ gx: ckGrid.gx + stepX * 0.5, gy: ckGrid.gy + stepY * 0.5 });
        const midDp = toPx({ gx: dpGrid.gx - stepX * 0.5, gy: dpGrid.gy - stepY * 0.5 });
        ctx.beginPath();
        ctx.moveTo(ckPt.x, ckPt.y);
        ctx.lineTo(midCk.x, midCk.y);
        ctx.moveTo(dp.x, dp.y);
        ctx.lineTo(midDp.x, midDp.y);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(ckPt.x, ckPt.y);
        if (leg.nonlocal) {
          const mx = (ckPt.x + dp.x) / 2;
          const my = (ckPt.y + dp.y) / 2;
          ctx.quadraticCurveTo(
            mx - (dp.y - ckPt.y) * 0.2,
            my + (dp.x - ckPt.x) * 0.2,
            dp.x,
            dp.y,
          );
        } else {
          ctx.lineTo(dp.x, dp.y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    const r = Math.max(3, Math.min(6, scale * 0.14));
    data.dataCoords.forEach((pt, q) => {
      const p = toPx(pt);
      const active = supSet.has(q);
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, active ? r + 1.5 : r, 0, Math.PI * 2);
      ctx.fillStyle = active ? bone : smoke;
      ctx.globalAlpha = active ? 1 : 0.45;
      ctx.fill();
      ctx.restore();
    });

    ctx.fillStyle = ember;
    ctx.fillRect(ckPt.x - 6, ckPt.y - 6, 12, 12);
  }

  // Build the HTML and interactive check-stepper for Syndrome Processing & Coupler Footprint.
  function populateCircuitModal(root, data) {
    const sups = selectedCheckType === "X" ? data.xSup : data.zSup;
    const coords = selectedCheckType === "X" ? data.xCoords : data.zCoords;
    if (sups.length === 0) {
      root.innerHTML = renderEmptyState(`No ${selectedCheckType}-stabilizer checks defined.`);
      return;
    }
    if (selectedCheckIdx >= sups.length) selectedCheckIdx = 0;

    const sup = sups[selectedCheckIdx];
    const checkPt = coords[selectedCheckIdx];
    const thresh = data.localThreshold ?? 1.05;
    const legs = sup.map((q) => {
      const dp = data.dataCoords[q];
      const geom = checkPt && dp ? computeCouplerDistance(data, checkPt, dp) : { dist: 0, wraps: false };
      return {
        q,
        lbl: dp?.lbl || `q${q}`,
        nonlocal: data.family !== "custom" && geom.dist > thresh,
        wraps: geom.wraps,
      };
    });

    const cols = legs.length;
    const rows = legs.length + 1;
    const ancRow = rows + 1;
    const gateTrack = cols > 0 ? ` repeat(${cols}, 44px)` : "";

    let sc = `<div class="sc-grid" style="grid-template-columns: auto 18px 34px${gateTrack} 34px 36px 24px auto; grid-template-rows: 24px repeat(${rows}, 28px);">`;
    legs.forEach((leg, r) => {
      sc += `<div class="sc-label sc-label--input" style="grid-column: 1; grid-row: ${r + 2};">${leg.lbl}</div>`;
      sc += `<div class="sc-h-wire sc-h-wire--flush" style="grid-column: 2 / ${cols + 6}; grid-row: ${r + 2};"></div>`;
    });

    sc += `<div class="sc-label sc-label--input qldpc-anc-label" style="grid-column: 1; grid-row: ${ancRow};">${GateMath.toHTML("|0\\rangle_a")}</div>`;
    sc += `<div class="sc-h-wire sc-h-wire--flush" style="grid-column: 2 / ${cols + 6}; grid-row: ${ancRow};"></div>`;
    sc += `<div class="sc-node" style="grid-column: 3; grid-row: ${ancRow};">${GateMath.toHTML("\\mathcal{H}")}</div>`;
    sc += `<div class="sc-node" style="grid-column: ${cols + 4}; grid-row: ${ancRow};">${GateMath.toHTML("\\mathcal{H}")}</div>`;
    sc += `<div class="sc-node" style="grid-column: ${cols + 5}; grid-row: ${ancRow};">${GateMath.toHTML("\\mathcal{M}")}</div>`;
    sc += `<div class="sc-classical-wire" style="grid-column: ${cols + 6}; grid-row: ${ancRow};"></div>`;
    sc += `<div class="sc-label sc-label--output qldpc-anc-label" style="grid-column: ${cols + 7}; grid-row: ${ancRow};">${GateMath.toHTML(`s^{${selectedCheckType}}_{${selectedCheckIdx + 1}}`)}</div>`;

    legs.forEach((leg, idx) => {
      const gc = idx + 4;
      const dr = idx + 2;
      const nlClass = leg.nonlocal ? " qldpc-nonlocal" : "";
      const tagLabel = data.family === "custom" ? `q${leg.q}` : leg.nonlocal ? "long" : "local";
      sc += `<div class="qldpc-leg-tag${nlClass}" style="grid-column: ${gc}; grid-row: 1;">${tagLabel}</div>`;
      sc += `<div class="sc-v-wire${nlClass}" style="grid-column: ${gc}; grid-row: ${dr} / ${ancRow + 1};"></div>`;
      sc += `<div class="sc-control${nlClass}" style="grid-column: ${gc}; grid-row: ${ancRow};"></div>`;
      sc += `<div class="sc-node${nlClass}" style="grid-column: ${gc}; grid-row: ${dr};">${GateMath.toHTML(`\\mathbf{${selectedCheckType}}`)}</div>`;
    });
    sc += "</div>";

    const nlCount = legs.filter((l) => l.nonlocal).length;
    const localCount = legs.length - nlCount;
    let descHtml;
    if (data.family === "custom") {
      descHtml = `This check applies <strong>${legs.length} controlled-${selectedCheckType} gates</strong> across its support qubits (${GateMath.toHTML(`N = ${data.n}`)}).`;
    } else if (data.family === "bb") {
      if (data.meta?.hasToricLayout) {
        const depthNote = hasBalancedBBDepth7Schedule(data)
          ? " In (3,3) weight-6 Bivariate Bicycle codes (Bravyi et al., 2024), all checks schedule in parallel with constant CNOT depth 7 (circuit depth 8 including ancilla prep and measurement)."
          : ` In Bivariate Bicycle codes, checks share a translation-invariant schedule with constant circuit depth independent of ${GateMath.toHTML("N")}.`;
        descHtml = `Each check uses <strong>${legs.length} two-qubit gates</strong> (${localCount} local solid torus couplers, <span class="qldpc-ember-txt">${nlCount} long-range dashed couplers</span>) on the Lemma 4 toric layout regardless of ${GateMath.toHTML(`N = ${data.n}`)}.${depthNote}`;
      } else {
        descHtml = `Each check uses <strong>${legs.length} two-qubit gates</strong> (${localCount} local solid couplers, <span class="qldpc-ember-txt">${nlCount} long-range dashed couplers</span>) on the periodic ${GateMath.toHTML(`${data.meta.l} \\times ${data.meta.m}`)} grid (no Lemma 4 toric embedding exists for these polynomials).`;
      }
    } else {
      const geoNote = nlCount === 0
        ? " All couplers are nearest-neighbor on the 2D lattice."
        : ` (${localCount} local solid couplers, <span class="qldpc-ember-txt">${nlCount} long-range dashed couplers</span>).`;
      descHtml = `This check uses <strong>${legs.length} two-qubit gates</strong> on the interleaved 2D product grid (${GateMath.toHTML(`N = ${data.n}`)}).${geoNote}`;
    }

    const footprintTitle = data.family === "custom" ? "Tanner Coupler Footprint" : "Lattice Coupler Footprint";
    const footprintNote =
      data.family === "custom"
        ? `<b>Note:</b> While the extraction circuit above matches a standard stabilizer check, this Tanner-graph footprint isolates the physical qubit connectivity of the selected check across the ${GateMath.toHTML("N")} data qubits. Unlike HGP or Bivariate Bicycle codes, arbitrary CSS matrices have no canonical 2D lattice embedding, so qubits are laid out on a 1D register.`
        : `<b>Note:</b> While the extraction circuit above matches a standard stabilizer check, this footprint shows its physical 2D connectivity. Strictly local 2D codes are constrained by the Bravyi–Poulin–Terhal bound (${GateMath.toHTML("Kd^2 = O(N)")}), so high-rate qLDPC codes require sparse long-range couplers (dashed) — implemented via multi-layer couplers on superconducting chips or qubit shuttling on neutral-atom and trapped-ion QPUs.`;

    root.innerHTML = `
      <div class="qecc-modal-section">
        <div class="qldpc-circuit-bar">
          <div class="qecc-modal-subsection-label">
            Check ${GateMath.toHTML(`g^{${selectedCheckType}}_{${selectedCheckIdx + 1}}`)} Syndrome Extraction (weight ${legs.length})
          </div>
          <div class="qldpc-circuit-controls">
            <div class="qldpc-inline-tabs">
              <button type="button" class="qldpc-inline-tab ${selectedCheckType === "X" ? "active" : ""}" id="qldpc-ck-x">X-Checks</button>
              <button type="button" class="qldpc-inline-tab ${selectedCheckType === "Z" ? "active" : ""}" id="qldpc-ck-z">Z-Checks</button>
            </div>
            <span class="qldpc-ctrl-sep" aria-hidden="true"></span>
            <div class="qldpc-ghost-pager">
              <button type="button" class="qldpc-ghost-step" id="qldpc-ck-prev" title="Previous check" aria-label="Previous check">‹</button>
              <span class="qldpc-ck-counter">${selectedCheckIdx + 1} / ${sups.length}</span>
              <button type="button" class="qldpc-ghost-step" id="qldpc-ck-next" title="Next check" aria-label="Next check">›</button>
            </div>
          </div>
        </div>
        <div class="qecc-modal-section--center-scroll qldpc-sc-box">${sc}</div>
        <p class="qecc-modal-desc qecc-modal-desc--center">${descHtml}</p>
        <div class="qecc-modal-subsection-label qldpc-footprint-hdr">
          <span>${footprintTitle} (${GateMath.toHTML(`g^{${selectedCheckType}}_{${selectedCheckIdx + 1}}`)} highlighted)</span>
          <span class="qldpc-canvas-legend" aria-label="Footprint legend">
            <span class="qldpc-legend-item"><span class="qldpc-swatch qldpc-swatch--check"></span>Check ancilla</span>
            <span class="qldpc-legend-item"><span class="qldpc-swatch qldpc-swatch--active"></span>Support qubit</span>
            <span class="qldpc-legend-item"><span class="qldpc-swatch qldpc-swatch--idle"></span>Idle qubit</span>
            ${nlCount > 0 ? `<span class="qldpc-legend-item"><span class="qldpc-swatch qldpc-swatch--long"></span>Long-range</span>` : ""}
          </span>
        </div>
        <canvas class="qldpc-modal-canvas" id="qldpc-tanner-canvas" width="760" height="230"></canvas>
        <p class="qecc-note qldpc-footprint-note">${footprintNote}</p>
      </div>
    `;

    root.querySelector("#qldpc-ck-x").addEventListener("click", () => {
      selectedCheckType = "X";
      selectedCheckIdx = 0;
      populateCircuitModal(root, data);
    });
    root.querySelector("#qldpc-ck-z").addEventListener("click", () => {
      selectedCheckType = "Z";
      selectedCheckIdx = 0;
      populateCircuitModal(root, data);
    });
    root.querySelector("#qldpc-ck-prev").addEventListener("click", () => {
      selectedCheckIdx = (selectedCheckIdx - 1 + sups.length) % sups.length;
      populateCircuitModal(root, data);
    });
    root.querySelector("#qldpc-ck-next").addEventListener("click", () => {
      selectedCheckIdx = (selectedCheckIdx + 1) % sups.length;
      populateCircuitModal(root, data);
    });

    requestAnimationFrame(() => {
      drawTannerCanvas(root.querySelector("#qldpc-tanner-canvas"), data, selectedCheckType, selectedCheckIdx, legs);
    });
  }

  // Render the Syndrome Processing block (Ancilla Syndrome Extraction Circuit & Lattice Coupler Footprint).
  function renderSyndromeProcessing(data) {
    const title = `Syndrome Extraction of [[${data.n}, ${data.k}, ${data.d}]] Quantum LDPC Codes`;
    return {
      title,
      html: "",
      afterRender: (root) => populateCircuitModal(root, data),
    };
  }

  // Error Correction

  // Bind and render the interactive iterative decoder inside the Error Correction modal.
  function mountInteractiveDecoder(container, code, opts = {}) {
    if (!container || !code) return;

    const state = {
      algo: "bitflip",
      axis: opts.axis === "Z" ? "Z" : "X",
      errVec: new Uint8Array(code.n),
      corrVec: new Uint8Array(code.n),
      flipHistory: [],
      bpResult: null,
      showAllChips: false,
    };

    const initQubits = Array.isArray(opts.errorQubits) ? opts.errorQubits : [0];
    initQubits.forEach((q) => {
      if (q >= 0 && q < code.n) state.errVec[q] = 1;
    });

    // Clear correction vector and decoder trace without changing the injected error.
    const clearDecode = () => {
      state.corrVec.fill(0);
      state.flipHistory = [];
      state.bpResult = null;
    };

    // Reset error, correction, and decoder trace vectors for a new pattern.
    const resetPattern = (axis, errorQubits) => {
      state.axis = axis;
      state.errVec = new Uint8Array(code.n);
      clearDecode();
      errorQubits.forEach((q) => {
        if (q >= 0 && q < code.n) state.errVec[q] = 1;
      });
    };

    // Render the interactive error-pattern, syndrome, decoder, and status sections.
    const render = () => {
      const axis = state.axis;
      const sups = axis === "X" ? code.zSup : code.xSup;
      const checkSym = axis === "X" ? "Z" : "X";
      const stabRref = axis === "X" ? code.rxObj : code.rzObj;
      const st = QLDPCDecoder.inspectBitFlipStep(sups, state.errVec, state.corrVec, stabRref);

      const log0 = (axis === "X" ? code.xLogicals[0] : code.zLogicals[0]) || null;
      const logSup = [];
      if (log0) {
        for (let q = 0; q < log0.length; q++) {
          if (log0[q]) logSup.push(q);
        }
      }

      const CHIP_LIMIT = 60;
      const visibleLimit = state.showAllChips ? code.n : Math.min(code.n, CHIP_LIMIT);
      let chipsHtml = "";
      for (let q = 0; q < visibleLimit; q++) {
        chipsHtml += `<button type="button" class="qldpc-q-chip ${state.errVec[q] ? "has-err" : ""}" data-q="${q}">q${q}</button>`;
      }
      if (!state.showAllChips && code.n > CHIP_LIMIT) {
        for (let q = CHIP_LIMIT; q < code.n; q++) {
          if (state.errVec[q]) {
            chipsHtml += `<button type="button" class="qldpc-q-chip has-err" data-q="${q}">q${q}</button>`;
          }
        }
      }
      const chipToggleHtml =
        code.n > CHIP_LIMIT
          ? `<button type="button" class="qldpc-ghost-link qldpc-chips-toggle" id="qldpc-chips-toggle">${state.showAllChips ? "Show fewer" : `Show more (${code.n})`}</button>`
          : "";

      const initSyn = QLDPCDecoder.computeSyndrome(sups, state.errVec);
      const formatSynBits = (arr) => {
        let out = "";
        for (let i = 0; i < arr.length; i++) {
          out += arr[i] ? `<span class="qldpc-syn-one">1</span>` : "0";
        }
        return out;
      };
      const curSyn = st.checks.map((ch) => (ch.violated ? 1 : 0));
      const hasCorrection = st.corrQubits.length > 0;
      const curBitsCls = st.violatedChecks.length === 0 ? " qldpc-ok-txt" : "";
      const synVecHtml =
        sups.length > 0
          ? `<div class="qldpc-syn-vec" title="${hasCorrection ? "Initial syndrome → Residual syndrome after correction" : "Measured binary syndrome vector"}">
              <span class="qldpc-syn-lbl">${GateMath.toHTML(`s_${checkSym}`)} =</span>
              <span class="qldpc-syn-bits">${formatSynBits(initSyn)}</span>
              ${hasCorrection ? `<span class="qldpc-syn-arrow">→</span><span class="qldpc-syn-bits${curBitsCls}">${formatSynBits(curSyn)}</span>` : ""}
            </div>`
          : "";

      let parityHtml = "";
      if (st.origQubits.length === 0) {
        parityHtml = `<div class="qldpc-tab-hint">Select qubits above to inject an ${axis} error.</div>`;
      } else if (st.violatedChecks.length === 0) {
        const evenHits = st.checks.filter((ch) => ch.touched.length > 0).slice(0, 3);
        if (evenHits.length > 0) {
          parityHtml =
            `<div class="qldpc-tab-hint qldpc-ember-txt">All ${st.checks.length} ${checkSym}-checks have even overlap (${GateMath.toHTML("s = 0")}):</div>` +
            evenHits
              .map(
                (ch) => `
              <div class="qldpc-parity-row">
                <span class="qldpc-parity-gen">${GateMath.toHTML(`g^{${checkSym}}_{${ch.idx + 1}}`)}</span>
                <span class="qldpc-parity-sup">${ch.sup
                  .map((q) => (st.live[q] ? `<span class="qldpc-hi-q">${checkSym}${q}</span>` : `${checkSym}${q}`))
                  .join(" ")}</span>
                <span class="qldpc-parity-bit qldpc-ok-txt">s = 0</span>
              </div>`,
              )
              .join("");
        } else {
          parityHtml = `<div class="qldpc-tab-hint qldpc-ok-txt">All ${st.checks.length} ${checkSym}-checks satisfied (${GateMath.toHTML("s = 0")}).</div>`;
        }
      } else {
        parityHtml = st.violatedChecks
          .slice(0, 6)
          .map(
            (ch) => `
          <div class="qldpc-parity-row">
            <span class="qldpc-parity-gen">${GateMath.toHTML(`g^{${checkSym}}_{${ch.idx + 1}}`)}</span>
            <span class="qldpc-parity-sup">${ch.sup
              .map((q) => (st.live[q] ? `<span class="qldpc-hi-q">${checkSym}${q}</span>` : `${checkSym}${q}`))
              .join(" ")}</span>
            <span class="qldpc-parity-bit qldpc-ember-txt">s = 1</span>
          </div>`,
          )
          .join("");
        if (st.violatedChecks.length > 6) {
          parityHtml += `<div class="qldpc-parity-ellipsis" title="+${st.violatedChecks.length - 6} more violated checks">${GateMath.toHTML("\\vdots")}</div>`;
        }
      }

      const hasReset = state.flipHistory.length > 0 || Boolean(state.bpResult);
      let algoHtml = "";
      if (state.algo === "bitflip") {
        if (st.violatedChecks.length > 0) {
          algoHtml = `
            <div class="qldpc-tab-hint">Unsatisfied checks per incident qubit (flips when unsatisfied &gt; satisfied):</div>
            <div class="qldpc-vote-list">
              ${st.suspects
                .slice(0, 5)
                .map((v) => {
                  const tot = v.unsat + v.sat || 1;
                  const pct = Math.round((v.unsat / tot) * 100);
                  const flip = st.topFlip && st.topFlip.q === v.q;
                  return `
                  <div class="qldpc-vote-row">
                    <span class="qldpc-vote-q ${flip ? "flip" : ""}">q${v.q}</span>
                    <div class="qldpc-vote-bar-bg"><div class="qldpc-vote-bar-fill ${flip ? "flip" : ""}" style="width: ${pct}%"></div></div>
                    <span class="qldpc-vote-val ${flip ? "flip" : ""}">${v.unsat}/${tot}${flip ? " · flip" : ""}</span>
                  </div>`;
                })
                .join("")}
            </div>
            <div class="qldpc-dec-actions">
              <button type="button" class="qldpc-dec-btn qldpc-dec-btn--primary" id="qldpc-dec-step" ${!st.topFlip ? "disabled" : ""}>Step</button>
              <button type="button" class="qldpc-dec-btn" id="qldpc-dec-auto" ${!st.topFlip ? "disabled" : ""}>Run</button>
              ${hasReset ? `<button type="button" class="qldpc-ghost-action qldpc-dec-reset-link" id="qldpc-dec-reset">Reset</button>` : ""}
            </div>
          `;
        } else {
          const hist = state.flipHistory.length
            ? `Applied ${state.flipHistory.length} flip${state.flipHistory.length === 1 ? "" : "s"}: ${state.flipHistory.join(", ")}.`
            : "Syndrome is zero — no flips needed.";
          algoHtml = `
            <div class="qldpc-dec-inline-msg">
              <span class="qldpc-tab-hint">${hist}</span>
              ${hasReset ? `<button type="button" class="qldpc-ghost-action" id="qldpc-dec-reset">Reset</button>` : ""}
            </div>
          `;
        }
      } else {
        const bp = state.bpResult;
        const bpSummary = bp
          ? `<div class="qldpc-tab-hint">${bp.status === "stalled" ? `Did not converge after ${bp.iterations} iterations.` : bp.iterations === 0 ? "Syndrome is already zero (0 iterations)." : `Converged in ${bp.iterations} iteration${bp.iterations === 1 ? "" : "s"}.`}</div>`
          : "";
        const bpRows = bp
          ? bpSummary +
            `<div class="qldpc-vote-list">` +
            Array.from(bp.posteriorLLR)
              .map((llr, q) => ({ q, llr }))
              .sort((a, b) => a.llr - b.llr)
              .slice(0, 5)
              .map((item) => {
                const flagged = item.llr < 0;
                return `
                  <div class="qldpc-vote-row">
                    <span class="qldpc-vote-q ${flagged ? "flip" : ""}">q${item.q}</span>
                    <span class="qldpc-vote-val qldpc-vote-val--wide ${flagged ? "flip" : ""}">LLR = ${item.llr.toFixed(2)}${flagged ? " · flip" : ""}</span>
                  </div>`;
              })
              .join("") +
            `</div>`
          : `<div class="qldpc-tab-hint">Normalized Min-Sum Belief Propagation over sparse Tanner edges.</div>`;
        algoHtml = `
          ${bpRows}
          <div class="qldpc-dec-actions">
            <button type="button" class="qldpc-dec-btn qldpc-dec-btn--primary" id="qldpc-dec-run-bp">Run BP</button>
            ${hasReset ? `<button type="button" class="qldpc-ghost-action qldpc-dec-reset-link" id="qldpc-dec-reset">Reset</button>` : ""}
          </div>
        `;
      }

      let verdictHtml = "";
      const isBP = state.algo === "bp";
      const status = isBP
        ? state.bpResult
          ? state.bpResult.status
          : st.violatedChecks.length > 0
            ? "active"
            : st.status
        : st.status;
      if (st.origQubits.length === 0) {
        verdictHtml = `<div class="qldpc-verdict">No error active.</div>`;
      } else if (status === "exact_recovered") {
        verdictHtml = `<div class="qldpc-verdict qldpc-verdict--ok"><strong>Recovered (Exact)</strong> — Error <code>${st.origQubits.map((q) => axis + q).join(" ")}</code> cancelled by <code>${st.corrQubits.map((q) => axis + q).join(" ")}</code> (${GateMath.toHTML("e \\oplus \\hat{e} = \\mathbf{0}")}).</div>`;
      } else if (status === "stab_recovered") {
        verdictHtml = `<div class="qldpc-verdict qldpc-verdict--ok"><strong>Recovered (Degenerate)</strong> — Residual <code>${st.liveQubits.map((q) => axis + q).join(" ")}</code> lies in the stabilizer group (${GateMath.toHTML("E\\hat{E} \\in \\mathcal{S}")}).</div>`;
      } else if (status === "logical_error") {
        verdictHtml = `<div class="qldpc-verdict qldpc-verdict--bad"><strong>Logical Error (Uncorrectable)</strong> — Syndrome is zero, but residual <code>${st.liveQubits.map((q) => axis + q).join(" ")}</code> lies outside the stabilizer group (${GateMath.toHTML("E\\hat{E} \\in \\mathcal{N}(\\mathcal{S}) \\setminus \\mathcal{S}")}).</div>`;
      } else if (status === "stalled") {
        const stallTitle = isBP ? "Unconverged (Trapping Set / Split Belief)" : "Stalled (No Improving Flip)";
        verdictHtml = `<div class="qldpc-verdict qldpc-verdict--bad"><strong>${stallTitle}</strong> — ${st.violatedChecks.length} check${st.violatedChecks.length === 1 ? " remains" : "s remain"} unsatisfied.${!isBP ? " Try switching to <strong>Min-Sum BP</strong>." : ""}</div>`;
      } else {
        const actionHint = isBP ? "press <strong>Run BP</strong> to decode." : "press <strong>Step</strong> or <strong>Run</strong> to decode.";
        verdictHtml = `<div class="qldpc-verdict"><strong>${st.violatedChecks.length} unsatisfied check${st.violatedChecks.length === 1 ? "" : "s"}</strong> — ${actionHint}</div>`;
      }

      container.innerHTML = `
        <div class="qldpc-dec-section">
          <div class="qldpc-dec-head">
            <span class="qldpc-dec-title">Error Pattern</span>
            <div class="qldpc-inline-tabs">
              <button type="button" class="qldpc-inline-tab ${axis === "X" ? "active" : ""}" id="qldpc-ax-x">X</button>
              <button type="button" class="qldpc-inline-tab ${axis === "Z" ? "active" : ""}" id="qldpc-ax-z">Z</button>
            </div>
          </div>
          <div class="qldpc-preset-links">
            <button type="button" class="qldpc-ghost-action" id="qldpc-ex-1">Single (${GateMath.toHTML(`${axis}_0`)})</button>
            ${code.n >= 2 ? `<button type="button" class="qldpc-ghost-action" id="qldpc-ex-2">Weight-2</button>` : ""}
            ${logSup.length ? `<button type="button" class="qldpc-ghost-action" id="qldpc-ex-log">Logical ${GateMath.toHTML(`\\bar{${axis}}_1`)}</button>` : ""}
            <button type="button" class="qldpc-ghost-action qldpc-ghost-action--muted" id="qldpc-ex-clr">Clear</button>
          </div>
          <div class="qldpc-qubit-chips">${chipsHtml}${chipToggleHtml}</div>
        </div>

        <div class="qldpc-dec-section qldpc-dec-grid">
          <div class="qldpc-dec-col">
            <div class="qldpc-dec-head">
              <span class="qldpc-dec-title">Syndrome (${checkSym}-Checks)</span>
              <span class="qldpc-step-meta ${st.violatedChecks.length ? "qldpc-ember-txt" : "qldpc-ok-txt"}">${st.violatedChecks.length} / ${st.checks.length}</span>
            </div>
            ${synVecHtml}
            ${parityHtml}
          </div>

          <div class="qldpc-dec-col qldpc-dec-col--right">
            <div class="qldpc-dec-head">
              <span class="qldpc-dec-title">Decoder</span>
              <div class="qldpc-inline-tabs">
                <button type="button" class="qldpc-inline-tab ${state.algo === "bitflip" ? "active" : ""}" id="qldpc-alg-bf">Bit-Flip</button>
                <button type="button" class="qldpc-inline-tab ${state.algo === "bp" ? "active" : ""}" id="qldpc-alg-bp">Min-Sum BP</button>
              </div>
            </div>
            ${algoHtml}
          </div>
        </div>

        <div class="qldpc-dec-section">
          ${verdictHtml}
        </div>
      `;

      container.querySelector("#qldpc-chips-toggle")?.addEventListener("click", () => {
        state.showAllChips = !state.showAllChips;
        render();
      });
      container.querySelector("#qldpc-ax-x")?.addEventListener("click", () => {
        resetPattern("X", [0]);
        render();
      });
      container.querySelector("#qldpc-ax-z")?.addEventListener("click", () => {
        resetPattern("Z", [0]);
        render();
      });
      container.querySelector("#qldpc-ex-1")?.addEventListener("click", () => {
        resetPattern(axis, [0]);
        render();
      });
      container.querySelector("#qldpc-ex-2")?.addEventListener("click", () => {
        resetPattern(axis, [0, Math.min(code.n - 1, Math.floor(code.n / 2))]);
        render();
      });
      container.querySelector("#qldpc-ex-log")?.addEventListener("click", () => {
        resetPattern(axis, logSup);
        render();
      });
      container.querySelector("#qldpc-ex-clr")?.addEventListener("click", () => {
        resetPattern(axis, []);
        render();
      });
      container.querySelectorAll(".qldpc-q-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          const q = parseInt(chip.dataset.q, 10);
          state.errVec[q] ^= 1;
          clearDecode();
          render();
        });
      });
      container.querySelector("#qldpc-alg-bf")?.addEventListener("click", () => {
        state.algo = "bitflip";
        clearDecode();
        render();
      });
      container.querySelector("#qldpc-alg-bp")?.addEventListener("click", () => {
        state.algo = "bp";
        clearDecode();
        render();
      });
      container.querySelector("#qldpc-dec-step")?.addEventListener("click", () => {
        const cur = QLDPCDecoder.inspectBitFlipStep(sups, state.errVec, state.corrVec, stabRref);
        if (!cur.topFlip) return;
        state.corrVec[cur.topFlip.q] ^= 1;
        state.flipHistory.push(`${axis}${cur.topFlip.q}`);
        render();
      });
      container.querySelector("#qldpc-dec-auto")?.addEventListener("click", () => {
        const maxSteps = Math.max(40, code.n);
        for (let i = 0; i < maxSteps; i++) {
          const cur = QLDPCDecoder.inspectBitFlipStep(sups, state.errVec, state.corrVec, stabRref);
          if (!cur.topFlip) break;
          state.corrVec[cur.topFlip.q] ^= 1;
          state.flipHistory.push(`${axis}${cur.topFlip.q}`);
        }
        render();
      });
      container.querySelector("#qldpc-dec-run-bp")?.addEventListener("click", () => {
        const res = QLDPCDecoder.decodeMinSumBP(sups, state.errVec, stabRref);
        state.corrVec = Uint8Array.from(res.corr);
        state.bpResult = res;
        render();
      });
      container.querySelector("#qldpc-dec-reset")?.addEventListener("click", () => {
        clearDecode();
        render();
      });
    };

    render();
  }

  // Render the Error Correction block (Single-Qubit Verdict, Interactive Decoder & Recovery Criterion).
  function renderErrorCorrection(data, opts = {}) {
    const { n, k, d, lut } = data;
    const title = `Error Correction of [[${n}, ${k}, ${d}]] Quantum LDPC Codes`;

    const hasUncorrectable = lut.some((e) => e.status === "uncorrectable");
    const hasDegeneracy = lut.some((e) => e.status === "degenerate");
    const verdict = !hasUncorrectable
      ? hasDegeneracy
        ? `<div class="qecc-verdict qecc-verdict--pass">✓ Degenerate CSS code: shared single-qubit syndromes differ only by stabilizers (E<sub>a</sub>E<sub>b</sub> ∈ S). Code can correct any single-qubit error.</div>`
        : `<div class="qecc-verdict qecc-verdict--pass">✓ All single-qubit CSS errors produce non-degenerate syndromes. Code can correct any single-qubit error.</div>`
      : `<div class="qecc-verdict qecc-verdict--fail">✗ Uncorrectable single-qubit syndrome collisions detected (E<sub>a</sub>E<sub>b</sub> ∉ S). Code cannot correct all single-qubit errors.</div>`;

    const html = `
      <div class="qecc-modal-section">
        <div class="qecc-modal-subsection-label">Single-Qubit (${GateMath.toHTML("t = 1")}) CSS Correctability</div>
        ${verdict}

        <div class="qecc-modal-subsection-label mt-sp6">Interactive Sparse-Graph Decoder (${GateMath.toHTML("s \\rightarrow \\hat{E}")})</div>
        <div class="qldpc-dec-modal-box" id="qldpc-ec-decoder"></div>
        <p class="qecc-note qldpc-footprint-note">
          <b>Note:</b> Unlike small codes using a full lookup table (${GateMath.toHTML("S \\rightarrow \\mathrm{LUT}")}), an exponential LUT is intractable for large ${GateMath.toHTML("N")}. qLDPC codes decode directly on the sparse Tanner graph (weight ${GateMath.toHTML(`\\le ${data.wc}`)}): <b>Bit-Flip</b> greedily flips qubits with more unsatisfied than satisfied incident checks, while <b>Min-Sum BP</b> passes log-likelihood ratio (LLR) messages along Tanner edges to decode multi-qubit errors.
        </p>

        <div class="qecc-modal-subsection-label mt-sp6">Recovery Criterion (${GateMath.toHTML("|\\hat{\\psi}_L\\rangle = \\hat{E}|\\psi_R\\rangle = \\hat{E}E|\\psi_L\\rangle")})</div>
        <div class="qecc-modal-math-block">
          ${GateMath.toHTML("e \\oplus \\hat{e} = \\mathbf{0} \\;\\;(E\\hat{E} \\propto I) \\;\\Rightarrow\\; \\text{Recovered (Exact: } |\\hat{\\psi}_L\\rangle = |\\psi_L\\rangle\\text{)}", true)}
          ${GateMath.toHTML("e \\oplus \\hat{e} \\in \\mathrm{rowspace}(H_{\\text{stab}}) \\setminus \\{\\mathbf{0}\\} \\;\\;(E\\hat{E} \\in \\mathcal{S} \\setminus \\{I\\}) \\;\\Rightarrow\\; \\text{Recovered (Degenerate: } |\\hat{\\psi}_L\\rangle \\propto |\\psi_L\\rangle\\text{)}", true)}
          ${GateMath.toHTML("H_{\\text{check}}(e \\oplus \\hat{e}) = \\mathbf{0} \\;\\land\\; e \\oplus \\hat{e} \\notin \\mathrm{rowspace}(H_{\\text{stab}}) \\;\\Rightarrow\\; \\text{Logical Error (Uncorrectable)}", true)}
        </div>
      </div>
    `;
    return {
      title,
      html,
      afterRender: (root) => mountInteractiveDecoder(root.querySelector("#qldpc-ec-decoder"), data, opts),
    };
  }

  return { open, close, formatPolynomialTex, formatDistanceTex, hasBalancedBBDepth7Schedule };
})();
