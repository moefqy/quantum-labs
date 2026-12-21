// QUANTUM LABS — LaTeX Exporter
// Pure function that generates LaTeX code using the Qcircuit package.

// Format a gate angle parameter into clean LaTeX math
function formatLatexParam(param) {
  if (param == null || param === "") return "";
  return String(param)
    .trim()
    .replace(/π|pi/gi, "\\pi")
    .replace(/°/g, "^\\circ");
}

// Extract a display name from JSON or pipe-delimited custom gate params
function extractCustomLabel(gate, param) {
  if (!param) return gate === "U_mat" ? "U_{\\text{mat}}" : gate;
  try {
    if (typeof param === "string") {
      if (param.startsWith("{")) {
        const p = JSON.parse(param);
        if (p.name) return p.name;
      } else if ((gate === "U" || gate === "U_mat") && param.includes("|")) {
        const name = param.split("|")[0];
        if (name) return name;
      }
    } else if (param.name) {
      return param.name;
    }
  } catch {
    // fall through
  }
  return gate === "U_mat" ? "U_{\\text{mat}}" : gate;
}

// Format a single-qubit gate symbol with optional parameter
function formatSingleGate(gate, param) {
  if (gate === "M") return "\\meter";
  if (gate === "Sdg") return "\\gate{S^\\dagger}";
  if (gate === "Tdg") return "\\gate{T^\\dagger}";
  if (gate === "U" || gate === "U_mat" || gate === "f(x)") {
    return `\\gate{${extractCustomLabel(gate, param)}}`;
  }
  const rotMap = { Rx: "R_x", Ry: "R_y", Rz: "R_z" };
  const base = rotMap[gate] || gate;
  const pStr = formatLatexParam(param);
  const label = pStr ? `${base}(${pStr})` : base;
  return `\\gate{${label}}`;
}

// Generate LaTeX (Qcircuit) code from circuit data.
export function exportLatex(circuitData) {
  const { numQubits, numCbits = 0, numSteps, grid } = circuitData;
  const totalWires = numQubits + numCbits;

  const lines = [];
  lines.push("\\documentclass{article}");
  lines.push("\\usepackage{qcircuit}");
  lines.push("\\usepackage{braket}");
  lines.push("\\begin{document}");
  lines.push("");
  lines.push("\\Qcircuit @C=1em @R=.7em {");

  for (let w = 0; w < totalWires; w++) {
    const isCbit = w >= numQubits;
    const wireToken = isCbit ? "\\cw" : "\\qw";
    const stick = isCbit
      ? `  \\lstick{c_{${w - numQubits}} : 0}`
      : `  \\lstick{q_{${w}} : \\ket{0}}`;
    const parts = [stick];

    for (let s = 0; s < numSteps; s++) {
      const cell = grid[s]?.[w];
      if (!cell) {
        parts.push(wireToken);
        continue;
      }

      const gate = cell.gate;
      const linked = cell.linkedQubits;
      const isMulti = Array.isArray(linked) && linked.length > 1;

      if (!isMulti) {
        parts.push(formatSingleGate(gate, cell.param));
        continue;
      }

      const ctrlCmd = (idx, dist) =>
        cell.controlStates?.[idx] === 0 ? `\\ctrlo{${dist}}` : `\\ctrl{${dist}}`;

      if (gate === "CNOT" || gate === "CZ" || gate === "CY" || gate === "CP") {
        const isControl = linked[0] === w;
        const targetQ = linked[1];
        if (isControl) {
          parts.push(ctrlCmd(0, targetQ - w));
        } else if (gate === "CNOT") {
          parts.push("\\targ");
        } else if (gate === "CZ") {
          parts.push(cell.controlStates?.[1] === 0 ? "\\controlo" : "\\gate{Z}");
        } else if (gate === "CY") {
          parts.push("\\gate{Y}");
        } else {
          const pStr = formatLatexParam(cell.param);
          parts.push(pStr ? `\\gate{P(${pStr})}` : "\\gate{P}");
        }
      } else if (gate === "SWAP") {
        const minQ = Math.min(...linked);
        const maxQ = Math.max(...linked);
        // Emit the vertical wire only once (from the top swap wire)
        parts.push(w === minQ ? `\\qswap \\qwx[${maxQ - minQ}]` : "\\qswap");
      } else if (gate === "Toffoli" || gate === "MCX") {
        const targetQ = linked[linked.length - 1];
        if (w === targetQ) {
          parts.push("\\targ");
        } else {
          // Connect each control toward the next involved wire along the column
          const sorted = [...linked].sort((a, b) => a - b);
          const idx = sorted.indexOf(w);
          const nextQ = idx < sorted.length - 1 ? sorted[idx + 1] : sorted[idx - 1];
          const ctrlIdx = linked.indexOf(w);
          parts.push(ctrlCmd(ctrlIdx, nextQ - w));
        }
      } else if (gate === "CSWAP") {
        const ctrlQ = linked[0];
        const sorted = [...linked].sort((a, b) => a - b);
        const idx = sorted.indexOf(w);
        if (w === ctrlQ) {
          const nextQ = idx < sorted.length - 1 ? sorted[idx + 1] : sorted[idx - 1];
          parts.push(ctrlCmd(0, nextQ - w));
        } else {
          const nextQ = idx < sorted.length - 1 ? sorted[idx + 1] : null;
          parts.push(nextQ != null ? `\\qswap \\qwx[${nextQ - w}]` : "\\qswap");
        }
      } else if (gate === "M") {
        const qBit = linked.find((x) => x < numQubits);
        const cBit = linked.find((x) => x >= numQubits);
        if (w === qBit) {
          parts.push(cBit != null && cBit < totalWires ? `\\meter \\cwx[${cBit - w}]` : "\\meter");
        } else {
          parts.push("\\cw");
        }
      } else if (gate === "c-X" || gate === "c-Z") {
        const qBit = linked.find((x) => x < numQubits);
        const cBit = linked.find((x) => x >= numQubits);
        const base = gate === "c-X" ? "X" : "Z";
        if (w === cBit && qBit != null) {
          parts.push(`\\control \\cw \\cwx[${qBit - w}]`);
        } else {
          parts.push(`\\gate{${base}}`);
        }
      } else if (gate === "f(x)") {
        const minQ = Math.min(...linked);
        const maxQ = Math.max(...linked);
        const label = extractCustomLabel(gate, cell.param);
        if (w === minQ) {
          parts.push(`\\multigate{${maxQ - minQ}}{${label}}`);
        } else {
          parts.push(`\\ghost{${label}}`);
        }
      } else {
        parts.push(formatSingleGate(gate, cell.param));
      }
    }

    parts.push(wireToken);
    lines.push(`${parts.join(" & ")} \\\\`);
  }

  lines.push("}");
  lines.push("");
  lines.push("\\end{document}");

  return lines.join("\n");
}
