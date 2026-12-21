// QUANTUM LABS — State Analyzer Math
// Matrix, tensor product, and multi-step unitary composition for 1–2 qubits.

import { GateMath } from "../../core/math-renderer.js";
import { QuantumGates } from "../../core/quantum-gates.js";
import { QuantumMath } from "../../core/quantum-math.js";

export const StateAnalyzerMath = (() => {
  "use strict";

  const MAX_STEPS = 6;
  const IDENTITY_FLAT = [[1, 0], [0, 0], [0, 0], [1, 0]];

  // Precomputed 4x4 two-qubit gate matrices (basis: |00>, |01>, |10>, |11>)
  const TWO_QUBIT_MATRICES = {
    "CNOT:01": [
      [[1, 0], [0, 0], [0, 0], [0, 0]],
      [[0, 0], [1, 0], [0, 0], [0, 0]],
      [[0, 0], [0, 0], [0, 0], [1, 0]],
      [[0, 0], [0, 0], [1, 0], [0, 0]],
    ],
    "CNOT:10": [
      [[1, 0], [0, 0], [0, 0], [0, 0]],
      [[0, 0], [0, 0], [0, 0], [1, 0]],
      [[0, 0], [0, 0], [1, 0], [0, 0]],
      [[0, 0], [1, 0], [0, 0], [0, 0]],
    ],
    "CY:01": [
      [[1, 0], [0, 0], [0, 0], [0, 0]],
      [[0, 0], [1, 0], [0, 0], [0, 0]],
      [[0, 0], [0, 0], [0, 0], [0, -1]],
      [[0, 0], [0, 0], [0, 1], [0, 0]],
    ],
    "CY:10": [
      [[1, 0], [0, 0], [0, 0], [0, 0]],
      [[0, 0], [0, 0], [0, 0], [0, -1]],
      [[0, 0], [0, 0], [1, 0], [0, 0]],
      [[0, 0], [0, 1], [0, 0], [0, 0]],
    ],
    CZ: [
      [[1, 0], [0, 0], [0, 0], [0, 0]],
      [[0, 0], [1, 0], [0, 0], [0, 0]],
      [[0, 0], [0, 0], [1, 0], [0, 0]],
      [[0, 0], [0, 0], [0, 0], [-1, 0]],
    ],
    SWAP: [
      [[1, 0], [0, 0], [0, 0], [0, 0]],
      [[0, 0], [0, 0], [1, 0], [0, 0]],
      [[0, 0], [1, 0], [0, 0], [0, 0]],
      [[0, 0], [0, 0], [0, 0], [1, 0]],
    ],
  };

  // Create an empty steps grid [numSteps][numQubits]
  function initSteps(numQubits, numSteps = MAX_STEPS) {
    const n = numQubits === 2 ? 2 : 1;
    const s = Math.max(1, Math.min(MAX_STEPS, numSteps));
    return Array.from({ length: s }, () => new Array(n).fill(null));
  }

  // Resize steps grid when switching between 1 and 2 qubits
  function resizeSteps(steps, targetNumQubits, numSteps = MAX_STEPS) {
    const n = targetNumQubits === 2 ? 2 : 1;
    const next = initSteps(n, numSteps);
    if (!Array.isArray(steps)) {
      return next;
    }

    const limit = Math.min(steps.length, next.length);
    for (let s = 0; s < limit; s++) {
      const col = steps[s];
      if (!Array.isArray(col)) {
        continue;
      }
      if (n === 1) {
        if (col[0]?.role === "single") {
          next[s][0] = { gate: col[0].gate, role: "single" };
        }
      } else {
        for (let q = 0; q < Math.min(col.length, 2); q++) {
          const cell = col[q];
          if (cell) {
            next[s][q] = {
              ...cell,
              ...(cell.linkedQubits ? { linkedQubits: [...cell.linkedQubits] } : {}),
              ...(cell.controlStates ? { controlStates: [...cell.controlStates] } : {}),
            };
          }
        }
      }
    }
    return next;
  }

  // Count active steps up to the last non-empty column
  function getActiveStepCount(steps) {
    if (!Array.isArray(steps) || steps.length === 0) {
      return 1;
    }
    let lastFilled = -1;
    const limit = Math.min(steps.length, MAX_STEPS);
    for (let s = 0; s < limit; s++) {
      if (Array.isArray(steps[s]) && steps[s].some((c) => c && c.role !== "wire")) {
        lastFilled = s;
      }
    }
    return lastFilled >= 0 ? lastFilled + 1 : 1;
  }

  // Format a single-qubit gate key as a LaTeX symbol
  function gateTex(gate) {
    if (!gate || gate === "I") {
      return "\\mathbf{I}";
    }
    const g = QuantumGates.get(gate);
    return g?.latex?.symbol || g?.palette?.label || `\\mathbf{${gate}}`;
  }

  // Format a two-qubit gate symbol as LaTeX
  function twoQubitSymbolTex(gate, ctrl, targ, controlStates = null) {
    const s0 = controlStates?.[0] === 0 ? 0 : 1;
    const s1 = controlStates?.[1] === 0 ? 0 : 1;
    if (gate === "CNOT") {
      return s0 === 0
        ? `\\mathbf{C}_0\\mathbf{X}_{${ctrl}\\to ${targ}}`
        : `\\mathbf{CX}_{${ctrl}\\to ${targ}}`;
    }
    if (gate === "CY") {
      return s0 === 0
        ? `\\mathbf{C}_0\\mathbf{Y}_{${ctrl}\\to ${targ}}`
        : `\\mathbf{CY}_{${ctrl}\\to ${targ}}`;
    }
    if (gate === "CZ") {
      if (s0 === 0 && s1 === 0) {
        return "\\mathbf{C}_0\\mathbf{Z}_0";
      }
      if (s0 === 0) {
        return `\\mathbf{C}_0\\mathbf{Z}_{${ctrl}\\to ${targ}}`;
      }
      if (s1 === 0) {
        return `\\mathbf{C}_0\\mathbf{Z}_{${targ}\\to ${ctrl}}`;
      }
      return "\\mathbf{CZ}";
    }
    return gate === "SWAP" ? "\\mathbf{SWAP}" : gateTex(gate);
  }

  // Format a readable caption label for a two-qubit gate
  function twoQubitLabel(gate, ctrl, targ, controlStates = null) {
    const q = (i) => (i === 0 ? "q₀" : "q₁");
    const s0 = controlStates?.[0] === 0 ? 0 : 1;
    const s1 = controlStates?.[1] === 0 ? 0 : 1;
    if (gate === "CNOT") {
      return `${s0 === 0 ? "0-CNOT" : "CNOT"} (${q(ctrl)} → ${q(targ)})`;
    }
    if (gate === "CY") {
      return `${s0 === 0 ? "0-Ctrl-Y" : "Ctrl-Y"} (${q(ctrl)} → ${q(targ)})`;
    }
    if (gate === "CZ") {
      if (s0 === 0 && s1 === 0) {
        return "00-Control-Z (q₀, q₁)";
      }
      if (s0 === 0) {
        return `0-Control-Z (${q(ctrl)} → ${q(targ)})`;
      }
      if (s1 === 0) {
        return `0-Control-Z (${q(targ)} → ${q(ctrl)})`;
      }
      return "Control-Z (q₀, q₁)";
    }
    if (gate === "SWAP") {
      return "SWAP (q₀ ↔ q₁)";
    }
    return gate;
  }

  // Get flattened 2x2 matrix for a single-qubit gate
  function getSingleGateMatrix(id) {
    const g = id && id !== "I" ? QuantumGates.get(id) : null;
    const src = Array.isArray(g?.matrix) ? g.matrix : IDENTITY_FLAT;
    return src.map(([r, i]) => [r, i]);
  }

  // Convert a 4-element flat array into a 2x2 matrix
  function to2D(flat) {
    return [
      [[flat[0][0], flat[0][1]], [flat[1][0], flat[1][1]]],
      [[flat[2][0], flat[2][1]], [flat[3][0], flat[3][1]]],
    ];
  }

  // Get 4x4 matrix for a supported two-qubit gate (with optional 0-control X-conjugation)
  function getTwoQubitMatrix(gate, ctrl, targ, controlStates = null) {
    const valid = (ctrl === 0 && targ === 1) || (ctrl === 1 && targ === 0);
    if (!valid) {
      return QuantumMath.tensorProduct2x2(IDENTITY_FLAT, IDENTITY_FLAT);
    }
    const key = gate === "CNOT" || gate === "CY" ? `${gate}:${ctrl}${targ}` : gate;
    const mat = TWO_QUBIT_MATRICES[key];
    if (!mat) {
      return QuantumMath.tensorProduct2x2(IDENTITY_FLAT, IDENTITY_FLAT);
    }
    let flipMask = 0;
    if (Array.isArray(controlStates)) {
      if (controlStates[0] === 0) {
        flipMask |= 1 << (1 - ctrl);
      }
      if (controlStates[1] === 0) {
        flipMask |= 1 << (1 - targ);
      }
    }
    if (flipMask === 0) {
      return mat.map((row) => row.map(([r, i]) => [r, i]));
    }
    return Array.from({ length: 4 }, (_, r) =>
      Array.from({ length: 4 }, (_, c) => [
        mat[r ^ flipMask][c ^ flipMask][0],
        mat[r ^ flipMask][c ^ flipMask][1],
      ]),
    );
  }

  // Compute the unitary matrix and metadata for a single step column
  function computeStepUnitary(stepCells, numQubits) {
    const col = Array.isArray(stepCells) ? stepCells : [];

    if (numQubits !== 2) {
      const q0Gate = col[0]?.role === "single" ? col[0].gate : "I";
      const gateAFlat = getSingleGateMatrix(q0Gate);
      const symbolTex = gateTex(q0Gate);
      return {
        kind: "single",
        q0Gate,
        gateAFlat,
        matrix: to2D(gateAFlat),
        symbolTex,
        factorTex: symbolTex,
      };
    }

    const ctrlCell = col.find((c) => c?.role === "control" && c.linkedQubits?.length === 2);
    if (ctrlCell) {
      const [ctrl, targ] = ctrlCell.linkedQubits;
      if ((ctrl === 0 && targ === 1) || (ctrl === 1 && targ === 0)) {
        const controlStates = ctrlCell.controlStates || null;
        const symbolTex = twoQubitSymbolTex(ctrlCell.gate, ctrl, targ, controlStates);
        return {
          kind: "multi",
          matrix: getTwoQubitMatrix(ctrlCell.gate, ctrl, targ, controlStates),
          symbolTex,
          factorTex: symbolTex,
          label: twoQubitLabel(ctrlCell.gate, ctrl, targ, controlStates),
        };
      }
    }

    const q0Gate = col[0]?.role === "single" ? col[0].gate : "I";
    const q1Gate = col[1]?.role === "single" ? col[1].gate : "I";
    const gateAFlat = getSingleGateMatrix(q0Gate);
    const gateBFlat = getSingleGateMatrix(q1Gate);
    const symbolTex = `${gateTex(q0Gate)} \\otimes ${gateTex(q1Gate)}`;

    return {
      kind: "tensor",
      q0Gate,
      q1Gate,
      gateAFlat,
      gateBFlat,
      matrix: QuantumMath.tensorProduct2x2(gateAFlat, gateBFlat),
      symbolTex,
      factorTex: `(${symbolTex})`,
    };
  }

  // Format a state vector as a LaTeX Dirac ket expression
  function formatDiracLatex(vec, numQubits) {
    const is2 = numQubits === 2;
    let dirac = "";
    for (let i = 0; i < vec.length; i++) {
      const [r, im] = vec[i];
      if (Math.abs(r) < 1e-10 && Math.abs(im) < 1e-10) {
        continue;
      }
      const raw = GateMath.formatCoef(r, im);
      if (raw === "0") {
        continue;
      }
      const bin = is2 ? i.toString(2).padStart(2, "0") : i.toString();
      const hasInternalSign = raw.length > 1 && /[+-]/.test(raw.slice(1));

      if (hasInternalSign) {
        dirac += `${dirac ? " + " : ""}(${raw})|${bin}\\rangle`;
      } else if (raw.startsWith("-")) {
        dirac += dirac ? ` - ${raw.slice(1)}|${bin}\\rangle` : `${raw}|${bin}\\rangle`;
      } else {
        dirac += `${dirac ? " + " : ""}${raw}|${bin}\\rangle`;
      }
    }
    return dirac || "0";
  }

  // Perform multi-step matrix analysis
  function analyzeCircuit(numQubits, steps) {
    const n = numQubits === 2 ? 2 : 1;
    const safeSteps = Array.isArray(steps) ? steps.slice(0, MAX_STEPS) : initSteps(n, MAX_STEPS);
    const activeStepCount = getActiveStepCount(safeSteps);
    const initVec = n === 2 ? [[1, 0], [0, 0], [0, 0], [0, 0]] : [[1, 0], [0, 0]];

    let currentVec = initVec;
    let totalU = null;
    const analyzedSteps = [];

    for (let s = 0; s < activeStepCount; s++) {
      const stepInfo = computeStepUnitary(safeSteps[s], n);
      const inputVec = currentVec;
      const outputVec = QuantumMath.multiplyMatrixVector(stepInfo.matrix, inputVec);
      // Unitary composition applies right-to-left: U = U_k ... U_2 U_1
      totalU = s === 0 ? stepInfo.matrix : QuantumMath.multiplyMatrices(stepInfo.matrix, totalU);

      analyzedSteps.push({
        stepNumber: s + 1,
        ...stepInfo,
        inputVec,
        outputVec,
      });
      currentVec = outputVec;
    }

    const symbolicProductTex =
      analyzedSteps.length === 1
        ? analyzedSteps[0].symbolTex
        : [...analyzedSteps].reverse().map((st) => st.factorTex).join(" \\cdot ");

    return {
      numQubits: n,
      activeStepCount,
      initVec,
      steps: analyzedSteps,
      totalU,
      outVec: currentVec,
      symbolicProductTex,
      diracTex: formatDiracLatex(currentVec, n),
    };
  }

  return {
    MAX_STEPS,
    initSteps,
    resizeSteps,
    gateTex,
    to2D,
    analyzeCircuit,
  };
})();
