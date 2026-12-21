// QUANTUM LABS — Qiskit Exporter
// Pure function that generates valid Python code for IBM Qiskit (v1.x / v2.x).

import { QuantumGates } from "../quantum-gates.js";

// Format a numeric angle cleanly without trailing zeros or -0
function formatNumericAngle(val) {
  if (!Number.isFinite(val) || Math.abs(val) < 1e-12) return "0";
  return Number(val.toPrecision(12)).toString();
}

// Format a positive scalar coefficient cleanly
function formatCoeff(val) {
  return Number.isInteger(val) ? String(val) : Number(val.toPrecision(12)).toString();
}

// Format an angle parameter into a valid Python (piSym="np.pi") or OpenQASM 3.0 (piSym="pi") expression.
// Mirrors QuantumGates.parseAngle tokenization so exporters never emit syntax errors,
// power operators ("2**3"), division by zero, or OpenQASM 3.0 integer division ("(3 / 4) * pi" == 0).
export function formatAngleExpr(param, piSym = "np.pi", allowParenRatio = true) {
  if (param == null || param === "") return "0";
  let s = String(param).trim();
  if (s === "") return "0";

  // Strip leading unary plus early so "+90°", "+1.5", and "+pi/2" parse cleanly
  if (s.startsWith("+")) {
    s = s.substring(1).trim();
    if (s === "") return "0";
  }

  // Raw numeric value — pass through
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    return Number(s) === 0 ? "0" : s;
  }

  // Degree notation (e.g. "180°", "90deg", "-90°")
  const degMatch = s.match(/^(-?\d+(?:\.\d+)?)\s*(?:°|deg)$/i);
  if (degMatch) {
    const deg = parseFloat(degMatch[1]);
    const rad = (deg * Math.PI) / 180;
    return Math.abs(rad) < 1e-12 ? "0" : rad.toFixed(10).replace(/\.?0+$/, "");
  }

  // Extract sign
  let sign = "";
  if (s.startsWith("-")) {
    sign = "-";
    s = s.substring(1).trim();
  } else if (s.startsWith("+")) {
    s = s.substring(1).trim();
  }

  // Mirror QuantumGates.parseAngle normalization
  let norm = s.toLowerCase().replace(/\s+/g, "");
  if (norm.startsWith("/")) {
    norm = `1${norm}`;
  }
  const expr = norm
    .replace(/π/g, "pi")
    .replace(/(\d)(pi)/g, "$1*$2")
    .replace(/(pi)(\d)/g, "$1*$2")
    .replace(/\*+$/, "");

  if (!expr) return "0";

  const tokens = expr.match(/pi|[0-9]*\.?[0-9]+|[*/]/g);
  if (!tokens || tokens.join("") !== expr) {
    return formatNumericAngle(QuantumGates.parseAngle(param));
  }

  // Track exact symbolic form: (num / den) * pi^piPower
  let num = 1;
  let den = 1;
  let piPower = 0;
  let op = "*";
  let seenOperand = false;

  for (const tok of tokens) {
    if (tok === "*" || tok === "/") {
      op = tok;
      continue;
    }
    seenOperand = true;
    if (tok === "pi") {
      piPower += op === "/" ? -1 : 1;
    } else {
      const val = parseFloat(tok);
      if (!Number.isFinite(val)) return "0";
      if (op === "/") {
        if (val === 0) return "0"; // Guard divide-by-zero (matches parseAngle)
        den *= val;
      } else {
        num *= val;
      }
    }
  }

  if (!seenOperand || num === 0) return "0";

  // Non-pi expressions (e.g. "/4", "3/4"): emit exact float to avoid OpenQASM integer division
  if (piPower === 0) {
    const value = (sign === "-" ? -1 : 1) * (num / den);
    return formatNumericAngle(value);
  }

  if (piPower === 1) {
    if (num === 1 && den === 1) return `${sign}${piSym}`;
    if (num === 1) return `${sign}${piSym} / ${formatCoeff(den)}`;
    if (den === 1) return `${sign}${formatCoeff(num)} * ${piSym}`;
    if (allowParenRatio) {
      return `${sign}(${formatCoeff(num)} / ${formatCoeff(den)}) * ${piSym}`;
    }
    // OpenQASM 3.0 promotes num * pi to float before dividing by den
    return `${sign}${formatCoeff(num)} * ${piSym} / ${formatCoeff(den)}`;
  }

  if (piPower === -1) {
    if (den === 1) return `${sign}${formatCoeff(num)} / ${piSym}`;
    return `${sign}${formatCoeff(num)} / (${formatCoeff(den)} * ${piSym})`;
  }

  return formatNumericAngle(QuantumGates.parseAngle(param));
}

// Format an angle parameter into a valid Python expression using np.pi.
export function formatPythonAngle(param) {
  return formatAngleExpr(param, "np.pi", true);
}

// Safely convert a param value to a display string
function paramToStr(param) {
  if (param == null) return "";
  return String(param);
}

// Detect whether the circuit contains measurement gates or classical bits
function needsClassicalBits(circuitData) {
  if (circuitData.numCbits > 0) return true;
  return circuitData.operations.some(op => op.gate === "M" || op.gate === "c-X" || op.gate === "c-Z");
}

// Generate valid Qiskit Python code from circuit data.
export function exportQiskit(circuitData) {
  const { numQubits, numCbits } = circuitData;
  const hasCbits = needsClassicalBits(circuitData);

  const lines = [];
  lines.push("# import qiskit and numpy");
  lines.push("from qiskit import QuantumCircuit");
  lines.push("import numpy as np");

  lines.push("");
  lines.push("# define registers");

  if (hasCbits) {
    const cbitCount = numCbits > 0 ? numCbits : numQubits;
    lines.push(`qc = QuantumCircuit(${numQubits}, ${cbitCount})`);
  } else {
    lines.push(`qc = QuantumCircuit(${numQubits})`);
  }

  lines.push("");
  lines.push("# apply gates");

  for (const op of circuitData.operations) {
    const gate = op.gate;
    const gateInfo = QuantumGates.get(gate);

    if (gate === "U_mat") {
      lines.push(formatUMatQiskit(op.qubits[0], op.rawParam || op.param));
      continue;
    }

    if (gate === "U") {
      lines.push(formatUQiskit(op.qubits[0], op.rawParam || op.param));
      continue;
    }

    // Measurement gate
    if (gate === "M") {
      // Handle [q], [q, c], or [c, q] defensively
      const qBit = op.qubits.find(q => q < numQubits);
      const explicitCBit = op.qubits.find(q => q >= numQubits);
      const cBit = explicitCBit != null ? explicitCBit : qBit != null ? qBit + numQubits : null;
      if (qBit != null && cBit != null) {
        lines.push(`qc.measure(${qBit}, ${cBit - numQubits})`);
      }
      continue;
    }

    // Classically-controlled gates
    if (gate === "c-X" || gate === "c-Z") {
      const qBit = op.qubits.find(q => q < numQubits);
      const cBit = op.qubits.find(q => q >= numQubits);
      const baseGate = gate === "c-X" ? "x" : "z";
      if (qBit != null && cBit != null) {
        const clbitIndex = cBit - numQubits;
        lines.push(`with qc.if_test((qc.clbits[${clbitIndex}], 1)):`);
        lines.push(`    qc.${baseGate}(${qBit})`);
      }
      continue;
    }

    const hasOpenControl =
      Array.isArray(op.controlStates) && op.controlStates.some((s) => s === 0);

    // MCX — special list-argument syntax
    if (gate === "MCX") {
      const controls = op.qubits.slice(0, -1);
      const target = op.qubits[op.qubits.length - 1];
      const zeroControls = hasOpenControl
        ? controls.filter((_, i) => op.controlStates[i] === 0)
        : [];
      for (const c of zeroControls) {
        lines.push(`qc.x(${c})`);
      }
      lines.push(`qc.mcx([${controls.join(", ")}], ${target})`);
      for (const c of zeroControls) {
        lines.push(`qc.x(${c})`);
      }
      continue;
    }

    // Controlled gates with 0-controls (open dots)
    if (hasOpenControl && gateInfo && gateInfo.qiskit) {
      const activeParam = op.rawParam != null ? op.rawParam : op.param;
      if (gate === "CZ") {
        const [q0, q1] = op.qubits;
        const [s0, s1] = op.controlStates;
        if (s0 === 0 && s1 === 0) {
          lines.push(`qc.x(${q0})`);
          lines.push(`qc.x(${q1})`);
          lines.push(`qc.cz(${q0}, ${q1})`);
          lines.push(`qc.x(${q0})`);
          lines.push(`qc.x(${q1})`);
        } else if (s0 === 0) {
          lines.push(`qc.cz(${q0}, ${q1}, ctrl_state=0)`);
        } else {
          lines.push(`qc.cz(${q1}, ${q0}, ctrl_state=0)`);
        }
        continue;
      }
      if (gate === "Toffoli") {
        // Qiskit ctrl_state bitstrings are little-endian: rightmost bit = first control
        const ctrlState = `${op.controlStates[1]}${op.controlStates[0]}`;
        const qargs = op.qubits.join(", ");
        lines.push(`qc.ccx(${qargs}, ctrl_state="${ctrlState}")`);
        continue;
      }
      if (gateInfo.param) {
        const angle = formatPythonAngle(activeParam);
        const qargs = op.qubits.join(", ");
        lines.push(`qc.${gateInfo.qiskit}(${angle}, ${qargs}, ctrl_state=0)`);
      } else {
        const qargs = op.qubits.join(", ");
        lines.push(`qc.${gateInfo.qiskit}(${qargs}, ctrl_state=0)`);
      }
      continue;
    }

    // Standard multi-qubit and single-qubit gates
    if (gateInfo && gateInfo.qiskit) {
      const activeParam = op.rawParam != null ? op.rawParam : op.param;
      if (typeof gateInfo.qiskit === "function") {
        lines.push(`qc.${gateInfo.qiskit(op.qubits, paramToStr(activeParam))}`);
      } else if (gateInfo.param) {
        const angle = formatPythonAngle(activeParam);
        const qargs = op.qubits.join(", ");
        lines.push(`qc.${gateInfo.qiskit}(${angle}, ${qargs})`);
      } else {
        const qargs = op.qubits.join(", ");
        lines.push(`qc.${gateInfo.qiskit}(${qargs})`);
      }
    }
  }

  const mode = circuitData.mode || "exact";
  const shots = circuitData.shots || 1024;
  const hasMeasurements = circuitData.operations.some(op => op.gate === "M");
  const hasDynamicControlFlow = circuitData.operations.some(op => op.gate === "c-X" || op.gate === "c-Z");
  const breaksStatevector = hasMeasurements || hasDynamicControlFlow;

  // Simulation block — based on user's selected UI mode
  lines.push("");
  if (mode === "shots") {
    const prefix = !hasMeasurements ? "# " : "";

    lines.push("# import AerSimulator and simulate with shots");
    lines.push(`${prefix}from qiskit import transpile`);
    lines.push(`${prefix}from qiskit_aer import AerSimulator`);
    lines.push(`${prefix}backend = AerSimulator()`);
    lines.push(`${prefix}compiled = transpile(qc, backend)`);
    lines.push(`${prefix}result = backend.run(compiled, shots=${shots}).result()`);
    lines.push(`${prefix}counts = result.get_counts()`);
    lines.push(`${prefix}print("Counts:\\n", counts)`);
    lines.push("");
    if (!hasMeasurements) {
      lines.push("# Note: Shots simulation requires measurements to produce counts.");
    }
  } else {
    const prefix = breaksStatevector ? "# " : "";

    lines.push("# import Statevector and simulate with statevector");
    lines.push(`${prefix}from qiskit.quantum_info import Statevector`);
    lines.push(`${prefix}state = Statevector.from_instruction(qc)`);
    lines.push(`${prefix}print("Statevector:\\n", state)`);
    lines.push("");
    if (breaksStatevector) {
      if (hasMeasurements && hasDynamicControlFlow) {
        lines.push("# Note: Statevector cannot be computed due to the presence of measurement gates and dynamic control flow.");
      } else if (hasDynamicControlFlow) {
        lines.push("# Note: Statevector cannot be computed due to the presence of dynamic control flow (e.g., if_test).");
      } else {
        lines.push("# Note: Statevector cannot be computed due to the presence of measurement gates.");
      }
    }
  }

  return lines.join("\n");
}

// Format a U gate call: qc.u(theta, phi, lam, qubit)
function formatUQiskit(qubit, param) {
  let theta = "0", phi = "0", lam = "0";
  try {
    let p = {};
    const raw = paramToStr(param);
    if (raw.startsWith("{")) {
      p = JSON.parse(raw);
    } else if (raw.includes("|")) {
      const parts = raw.split("|");
      p = { name: parts[0], theta: parts[1], phi: parts[2], lambda: parts[3] };
    }
    theta = formatPythonAngle(p.theta);
    phi = formatPythonAngle(p.phi);
    lam = formatPythonAngle(p.lambda);
  } catch {
    // Default to identity
  }
  return `qc.u(${theta}, ${phi}, ${lam}, ${qubit})`;
}

function formatComplexPython(c) {
  const r = Math.abs(c[0]) < 1e-12 ? 0 : c[0];
  const i = Math.abs(c[1]) < 1e-12 ? 0 : c[1];
  if (i === 0) return `${r}`;
  if (r === 0) return `${i}j`;
  return `(${r}${i >= 0 ? "+" : ""}${i}j)`;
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

// Format a U_mat gate call: qc.unitary(np.array(...), [qubit])
function formatUMatQiskit(qubit, param) {
  const raw = paramToStr(param).trim();
  if (!raw) return `qc.unitary(np.eye(2), [${qubit}])`;
  const mat = QuantumGates.U_mat(param).matrix;
  const row0 = `[${formatComplexPython(mat[0])}, ${formatComplexPython(mat[1])}]`;
  const row1 = `[${formatComplexPython(mat[2])}, ${formatComplexPython(mat[3])}]`;
  const name = extractUMatName(param).replace(/"/g, '\\"');
  const label = name ? `, label="${name}"` : "";
  return `qc.unitary(np.array([${row0}, ${row1}]), [${qubit}]${label})`;
}