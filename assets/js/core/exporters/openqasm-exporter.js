// QUANTUM LABS — OpenQASM 3.0 Exporter
// Pure function that generates valid OpenQASM 3.0 code using stdgates.inc.

import { QuantumGates } from "../quantum-gates.js";
import { QuantumMath } from "../quantum-math.js";
import { formatAngleExpr } from "./qiskit-exporter.js";

// Standard OpenQASM 3.0 gate names from stdgates.inc
const QASM_GATES = {
  I: "id",
  H: "h",
  X: "x",
  Y: "y",
  Z: "z",
  S: "s",
  Sdg: "sdg",
  T: "t",
  Tdg: "tdg",
  Rx: "rx",
  Ry: "ry",
  Rz: "rz",
  CNOT: "cx",
  CY: "cy",
  CZ: "cz",
  SWAP: "swap",
  CP: "cp",
  Toffoli: "ccx",
  CSWAP: "cswap",
};

// Format an angle parameter into a valid OpenQASM 3.0 expression
export function formatQasmAngle(param) {
  return formatAngleExpr(param, "pi", false);
}

// Format a numeric radian angle cleanly for OpenQASM 3.0
function formatRad(val) {
  if (Math.abs(val) < 1e-9) {
    return "0";
  }
  const normalized = Math.abs(val + Math.PI) < 1e-9 ? Math.PI : val;
  return normalized.toFixed(6).replace(/\.?0+$/, "");
}

// Safely convert a param value to a string
function paramToStr(param) {
  return param == null ? "" : String(param);
}

// Detect whether the circuit requires classical bit declarations
function needsClassicalBits(circuitData) {
  if (circuitData.numCbits > 0) {
    return true;
  }
  return circuitData.operations.some(
    (op) => op.gate === "M" || op.gate === "c-X" || op.gate === "c-Z",
  );
}

// Format a general U(theta, phi, lambda) gate call
function formatUOpenQasm(qubit, param) {
  let theta = "0";
  let phi = "0";
  let lam = "0";
  try {
    let p = {};
    const raw = paramToStr(param);
    if (raw.startsWith("{")) {
      p = JSON.parse(raw);
    } else if (raw.includes("|")) {
      const parts = raw.split("|");
      p = { theta: parts[1], phi: parts[2], lambda: parts[3] };
    }
    theta = formatQasmAngle(p.theta);
    phi = formatQasmAngle(p.phi);
    lam = formatQasmAngle(p.lambda);
  } catch {
    // Default to identity
  }
  return `U(${theta}, ${phi}, ${lam}) q[${qubit}];`;
}

// Extract optional display label from JSON, object, or pipe-delimited U_mat params
function extractUMatName(param) {
  if (!param) return "";
  if (typeof param === "object") return param.name || "";
  const raw = String(param).trim();
  if (raw.startsWith("{")) {
    try {
      return JSON.parse(raw).name || "";
    } catch {
      return "";
    }
  }
  if (raw.includes("|")) {
    return raw.split("|")[0].trim();
  }
  return "";
}

// Format a custom 2x2 unitary matrix via Euler U(theta, phi, lambda) decomposition
function formatUMatOpenQasm(qubit, param) {
  const raw = paramToStr(param).trim();
  if (!raw) return [`id q[${qubit}];`];
  const mat = QuantumGates.U_mat(param).matrix;
  const { theta, phi, lambda, alpha } = QuantumMath.decomposeUnitary2x2(mat);
  const name = extractUMatName(param);
  const comment = name ? ` // ${name}` : "";
  const out = [`U(${formatRad(theta)}, ${formatRad(phi)}, ${formatRad(lambda)}) q[${qubit}];${comment}`];
  if (Math.abs(alpha) > 1e-6) {
    out.push(`gphase(${formatRad(alpha)});`);
  }
  return out;
}

// Generate valid OpenQASM 3.0 code from circuit data
export function exportOpenQasm(circuitData) {
  const { numQubits, numCbits = 0 } = circuitData;
  const hasCbits = needsClassicalBits(circuitData);

  const lines = [];
  lines.push("OPENQASM 3.0;");
  lines.push("include \"stdgates.inc\";");
  lines.push("");

  // Declare registers
  lines.push(`qubit[${numQubits}] q;`);
  if (hasCbits) {
    const cbitCount = numCbits > 0 ? numCbits : numQubits;
    lines.push(`bit[${cbitCount}] c;`);
  }

  if (circuitData.operations.length > 0) {
    lines.push("");
  }

  for (const op of circuitData.operations) {
    const gate = op.gate;
    const gateInfo = QuantumGates.get(gate);
    const activeParam = op.rawParam != null ? op.rawParam : op.param;

    if (gate === "U_mat") {
      lines.push(...formatUMatOpenQasm(op.qubits[0], activeParam));
      continue;
    }

    if (gate === "U") {
      lines.push(formatUOpenQasm(op.qubits[0], activeParam));
      continue;
    }

    // Measurement gate
    if (gate === "M") {
      const qBit = op.qubits.find((q) => q < numQubits);
      const explicitCBit = op.qubits.find((q) => q >= numQubits);
      const cBit = explicitCBit != null ? explicitCBit : qBit != null ? qBit + numQubits : null;
      if (qBit != null && cBit != null) {
        lines.push(`c[${cBit - numQubits}] = measure q[${qBit}];`);
      }
      continue;
    }

    // Classically-controlled gates (bit element condition per OpenQASM 3.0 spec)
    if (gate === "c-X" || gate === "c-Z") {
      const qBit = op.qubits.find((q) => q < numQubits);
      const cBit = op.qubits.find((q) => q >= numQubits);
      const baseGate = gate === "c-X" ? "x" : "z";
      if (qBit != null && cBit != null) {
        lines.push(`if (c[${cBit - numQubits}]) { ${baseGate} q[${qBit}]; }`);
      }
      continue;
    }

    const hasOpenControl =
      Array.isArray(op.controlStates) && op.controlStates.some((s) => s === 0);

    // Multi-controlled X using OpenQASM 3.0 ctrl / negctrl modifiers
    if (gate === "MCX" || (gate === "Toffoli" && hasOpenControl)) {
      const controls = op.qubits.slice(0, -1);
      const qargs = op.qubits.map((q) => `q[${q}]`).join(", ");
      if (hasOpenControl) {
        const states = op.controlStates.slice(0, -1);
        const allOpen = states.every((s) => s === 0);
        const mod =
          allOpen && states.length > 1
            ? `negctrl(${states.length})`
            : states.map((s) => (s === 0 ? "negctrl" : "ctrl")).join(" @ ");
        lines.push(`${mod} @ x ${qargs};`);
      } else if (controls.length === 1) {
        lines.push(`cx ${qargs};`);
      } else if (controls.length === 2) {
        lines.push(`ccx ${qargs};`);
      } else {
        lines.push(`ctrl(${controls.length}) @ x ${qargs};`);
      }
      continue;
    }

    // Controlled gates with 0-controls using OpenQASM 3.0 negctrl
    if (hasOpenControl) {
      const quantumQubits = op.qubits.filter((q) => q < numQubits);
      const qargs = quantumQubits.map((q) => `q[${q}]`).join(", ");
      if (gate === "CNOT") {
        lines.push(`negctrl @ x ${qargs};`);
        continue;
      }
      if (gate === "CY") {
        lines.push(`negctrl @ y ${qargs};`);
        continue;
      }
      if (gate === "CSWAP") {
        lines.push(`negctrl @ swap ${qargs};`);
        continue;
      }
      if (gate === "CP") {
        lines.push(`negctrl @ p(${formatQasmAngle(activeParam)}) ${qargs};`);
        continue;
      }
      if (gate === "CZ") {
        const [q0, q1] = quantumQubits;
        const [s0, s1] = op.controlStates;
        if (s0 === 0 && s1 === 0) {
          lines.push(`x q[${q0}];`);
          lines.push(`x q[${q1}];`);
          lines.push(`cz q[${q0}], q[${q1}];`);
          lines.push(`x q[${q0}];`);
          lines.push(`x q[${q1}];`);
        } else if (s0 === 0) {
          lines.push(`negctrl @ z q[${q0}], q[${q1}];`);
        } else {
          lines.push(`negctrl @ z q[${q1}], q[${q0}];`);
        }
        continue;
      }
    }

    // Standard single and multi-qubit gates
    const qasmName = QASM_GATES[gate];
    if (qasmName) {
      const qargs = op.qubits.filter((q) => q < numQubits).map((q) => `q[${q}]`).join(", ");
      if (gateInfo?.param) {
        lines.push(`${qasmName}(${formatQasmAngle(activeParam)}) ${qargs};`);
      } else {
        lines.push(`${qasmName} ${qargs};`);
      }
    }
  }

  return lines.join("\n");
}
