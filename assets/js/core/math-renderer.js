// QUANTUM LABS — Math Renderer
// LaTeX rendering helpers via KaTeX.

export const GateMath = (() => {
  "use strict";

  // Renders a LaTeX mathematical expression string into a target HTML element using KaTeX.
  // If the KaTeX library has not been loaded, it gracefully falls back to inserting raw text.
  //
  // @param {string} latex - The LaTeX math string to be rendered.
  // @param {HTMLElement} element - The DOM element where the rendered math should be injected.
  // @param {boolean} [displayMode=false] - If true, renders the math in block/display mode; otherwise renders in inline mode.
  function renderLatex(latex, element, displayMode = false) {
    if (!element) {
      return;
    }
    if (typeof katex !== "undefined") {
      try {
        katex.render(latex, element, {
          throwOnError: false,
          displayMode: displayMode,
          trust: true,
          output: "html",
        });
      } catch (e) {
        element.textContent = latex;
      }
    } else {
      element.textContent = latex;
    }
  }

  // Renders a LaTeX mathematical expression directly into an HTML string using KaTeX.
  function toHTML(latex, displayMode = false) {
    if (typeof katex !== "undefined") {
      try {
        return katex.renderToString(latex, {
          throwOnError: false,
          displayMode: displayMode,
          trust: true,
          output: "html",
        });
      } catch (e) {
        return `<span>${escapeHtml(latex)}</span>`;
      }
    }
    return `<span>${escapeHtml(latex)}</span>`;
  }

  // Format complex number (real, imaginary)
  function formatComplex(r, i) {
    if (Math.abs(r) < 1e-10) {
      r = 0;
    }
    if (Math.abs(i) < 1e-10) {
      i = 0;
    }
    const s2 = 1 / Math.sqrt(2);
    if (i === 0 && Math.abs(r - s2) < 1e-10) {
      return "\\frac{1}{\\sqrt{2}}";
    }
    if (i === 0 && Math.abs(r + s2) < 1e-10) {
      return "-\\frac{1}{\\sqrt{2}}";
    }
    if (r === 0 && Math.abs(i - s2) < 1e-10) {
      return "\\frac{i}{\\sqrt{2}}";
    }
    if (r === 0 && Math.abs(i + s2) < 1e-10) {
      return "-\\frac{i}{\\sqrt{2}}";
    }
    const rr = +r.toFixed(4);
    const ii = +i.toFixed(4);
    if (rr === 0 && ii === 0) {
      return "0";
    }
    if (ii === 0) {
      return rr === 1 ? "1" : rr === -1 ? "-1" : String(rr);
    }
    if (rr === 0) {
      return ii === 1 ? "i" : ii === -1 ? "-i" : `${ii}i`;
    }
    const ip =
      ii === 1 ? "+i" : ii === -1 ? "-i" : `${ii > 0 ? "+" : ""}${ii}i`;
    return `${rr}${ip}`;
  }

  // Format coefficient (real, imaginary)
  function formatCoef(r, i) {
    const s = formatComplex(r, i);
    if (s === "1") {
      return "";
    }
    if (s === "-1") {
      return "-";
    }
    if (s.startsWith("\\frac") || s.startsWith("-\\frac")) {
      return s;
    }
    return s;
  }

  // Convert matrix to LaTeX
  function matrixToLatex(M) {
    let s = "\\begin{bmatrix} ";
    for (let r = 0; r < M.length; r++) {
      for (let c = 0; c < M[r].length; c++) {
        s += formatComplex(M[r][c][0], M[r][c][1]);
        if (c < M[r].length - 1) {
          s += " & ";
        }
      }
      if (r < M.length - 1) {
        s += " \\\\ ";
      }
    }
    return `${s} \\end{bmatrix}`;
  }

  // Convert vector to LaTeX
  function vectorToLatex(v) {
    let s = "\\begin{bmatrix} ";
    for (let i = 0; i < v.length; i++) {
      s += formatComplex(v[i][0], v[i][1]);
      if (i < v.length - 1) {
        s += " \\\\ ";
      }
    }
    return `${s} \\end{bmatrix}`;
  }

  // Escape plain text before inserting into HTML badge markup
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Formats gate parameter angles into readable LaTeX strings (e.g. pi/2 -> \pi/2)
  function formatParam(param) {
    if (typeof param === "number") {
      const ratio = param / Math.PI;
      if (Math.abs(ratio - Math.round(ratio)) < 0.01) {
        const n = Math.round(ratio);
        return n === 0 ? "0" : n === 1 ? "\\pi" : n === -1 ? "-\\pi" : `${n}\\pi`;
      }
      return param.toFixed(2);
    }
    let s = String(param).trim();
    s = s.replace(/π/g, "pi");
    s = s.replace(/(^|[^\\])pi/gi, "$1\\pi");
    s = s.replace(/[\r\n]+/g, "");
    if (s.length > 15 && !s.includes("\\pi")) {
      s = s.substring(0, 5);
    }
    return s;
  }

  // Formats a gate's parameter pill HTML (custom name for U / U_mat / f(x), or KaTeX angle)
  function formatParamBadge(gate, param) {
    if (gate === "U" || gate === "U_mat" || gate === "f(x)") {
      let label = gate;
      try {
        if (typeof param === "string") {
          const raw = param.trim();
          if (raw.startsWith("{")) {
            label = JSON.parse(raw).name || gate;
          } else if ((gate === "U" || gate === "U_mat") && raw.includes("|")) {
            label = raw.split("|")[0].trim() || gate;
          }
        } else if (param && typeof param === "object" && param.name) {
          label = param.name;
        }
      } catch {
        label = gate;
      }
      return escapeHtml(label);
    }
    return toHTML(formatParam(param));
  }

  return {
    renderLatex,
    toHTML,
    formatComplex,
    formatCoef,
    formatParam,
    formatParamBadge,
    matrixToLatex,
    vectorToLatex,
  };
})();
