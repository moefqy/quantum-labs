// QUANTUM LABS — Engine & Circuit Tests
// Validates statevector simulation, tensor products, and analytical circuits.
// Run with: node tests/engine.test.js

import { QuantumGates } from "../assets/js/core/quantum-gates.js";
import { QuantumMath } from "../assets/js/core/quantum-math.js";
import { GateMath } from "../assets/js/core/math-renderer.js";
import { GateSymbolRenderer } from "../assets/js/core/gate-symbol-renderer.js";
import { CircuitModel } from "../assets/js/tools/circuit-builder/circuit-model.js";
import { CircuitSerializer } from "../assets/js/tools/circuit-builder/circuit-serializer.js";
import { ResultsPanel } from "../assets/js/tools/circuit-builder/results-panel.js";
import { BlochMath } from "../assets/js/tools/bloch-explorer/bloch-math.js";
import { StateAnalyzerMath } from "../assets/js/tools/state-analyzer/state-analyzer-math.js";
import {
  createTestSuite,
  expect,
  runCircuit,
  assertAmp,
  assertBasisState,
  SQRT2_INV,
} from "./helpers.js";

export function runEngineTests() {
  const suite = createTestSuite("Engine Tests");
  const { test } = suite;

  console.log("\n§ Matrix Operations & Tensor Products");

  test("tensorProduct2x2: H ⊗ H", () => {
    const H = QuantumGates.get("H").matrix;
    const HxH = QuantumMath.tensorProduct2x2(H, H);
    expect(HxH.length).toBe(4);
    expect(HxH[0].length).toBe(4);

    expect(HxH[0][0][0]).toBeCloseTo(0.5);
    expect(HxH[0][1][0]).toBeCloseTo(0.5);
    expect(HxH[0][2][0]).toBeCloseTo(0.5);
    expect(HxH[0][3][0]).toBeCloseTo(0.5);
    expect(HxH[1][1][0]).toBeCloseTo(-0.5);
    expect(HxH[3][3][0]).toBeCloseTo(0.5);
  });

  test("tensorProduct2x2: X ⊗ I", () => {
    const X = QuantumGates.get("X").matrix;
    const I = QuantumGates.get("I").matrix;
    const XI = QuantumMath.tensorProduct2x2(X, I);

    const v = [
      [1, 0],
      [0, 0],
      [0, 0],
      [0, 0],
    ];
    const out = QuantumMath.multiplyMatrixVector(XI, v);
    expect(out[0][0]).toBeCloseTo(0);
    expect(out[2][0]).toBeCloseTo(1);
  });

  test("multiplyMatrices: X · Y = iZ", () => {
    const X = QuantumGates.get("X").matrix;
    const Y = QuantumGates.get("Y").matrix;
    const to2D = (m) => [[m[0], m[1]], [m[2], m[3]]];
    const prod = QuantumMath.multiplyMatrices(to2D(X), to2D(Y));
    expect(prod[0][0][0]).toBeCloseTo(0);
    expect(prod[0][0][1]).toBeCloseTo(1);
    expect(prod[1][1][0]).toBeCloseTo(0);
    expect(prod[1][1][1]).toBeCloseTo(-1);
  });

  test("getProbabilities: correctly calculates |c_i|^2", () => {
    const state = {
      real: new Float64Array([SQRT2_INV, 0, 0, SQRT2_INV]),
      imag: new Float64Array([0, 0, 0, 0]),
      size: 4,
    };
    const probs = QuantumMath.getProbabilities(state);
    expect(probs.length).toBe(4);
    expect(probs[0]).toBeCloseTo(0.5);
    expect(probs[1]).toBeCloseTo(0);
    expect(probs[2]).toBeCloseTo(0);
    expect(probs[3]).toBeCloseTo(0.5);
  });

  console.log("\n§ Known Quantum Circuits");

  test("Bell Φ⁺: (|00⟩+|11⟩)/√2", () => {
    const r = runCircuit(2, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
    ]);
    assertAmp(r.state, 0, SQRT2_INV, 0);
    assertAmp(r.state, 1, 0, 0);
    assertAmp(r.state, 2, 0, 0);
    assertAmp(r.state, 3, SQRT2_INV, 0);
  });

  test("Bell Ψ⁺: (|01⟩+|10⟩)/√2", () => {
    const r = runCircuit(2, [
      { gate: "X", qubits: [1] },
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
    ]);
    assertAmp(r.state, 0, 0, 0);
    assertAmp(r.state, 1, SQRT2_INV, 0);
    assertAmp(r.state, 2, SQRT2_INV, 0);
    assertAmp(r.state, 3, 0, 0);
  });

  test("GHZ: (|000⟩+|111⟩)/√2", () => {
    const r = runCircuit(3, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [0, 2] },
    ]);
    assertAmp(r.state, 0, SQRT2_INV, 0);
    assertAmp(r.state, 7, SQRT2_INV, 0);
    for (const i of [1, 2, 3, 4, 5, 6]) {
      assertAmp(r.state, i, 0, 0);
    }
  });

  test("GHZ then inverse = |000⟩", () => {
    const r = runCircuit(3, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [0, 2] },
      { gate: "CNOT", qubits: [0, 2] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "H", qubits: [0] },
    ]);
    assertBasisState(r.state, 0);
  });

  test("Teleportation: pre-measurement state for |ψ⟩=|1⟩", () => {
    const r = runCircuit(3, [
      { gate: "X", qubits: [0] },
      { gate: "H", qubits: [1] },
      { gate: "CNOT", qubits: [1, 2] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "H", qubits: [0] },
    ]);
    assertAmp(r.state, 1, 0.5, 0);
    assertAmp(r.state, 2, 0.5, 0);
    assertAmp(r.state, 5, -0.5, 0);
    assertAmp(r.state, 6, -0.5, 0);
    for (const i of [0, 3, 4, 7]) {
      assertAmp(r.state, i, 0, 0);
    }
  });

  test("Superdense: encode 00 → |00⟩", () => {
    assertBasisState(
      runCircuit(2, [
        { gate: "H", qubits: [0] },
        { gate: "CNOT", qubits: [0, 1] },
        { gate: "CNOT", qubits: [0, 1] },
        { gate: "H", qubits: [0] },
      ]).state,
      0
    );
  });

  test("Superdense: encode 01 → |01⟩", () => {
    assertBasisState(
      runCircuit(2, [
        { gate: "H", qubits: [0] },
        { gate: "CNOT", qubits: [0, 1] },
        { gate: "X", qubits: [0] },
        { gate: "CNOT", qubits: [0, 1] },
        { gate: "H", qubits: [0] },
      ]).state,
      1
    );
  });

  test("Superdense: encode 10 → |10⟩", () => {
    assertBasisState(
      runCircuit(2, [
        { gate: "H", qubits: [0] },
        { gate: "CNOT", qubits: [0, 1] },
        { gate: "Z", qubits: [0] },
        { gate: "CNOT", qubits: [0, 1] },
        { gate: "H", qubits: [0] },
      ]).state,
      2
    );
  });

  test("Superdense: encode 11 → -|11⟩  (global phase from Z·X ordering)", () => {
    const r = runCircuit(2, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "Z", qubits: [0] },
      { gate: "X", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "H", qubits: [0] },
    ]);
    assertAmp(r.state, 3, -1, 0);
    for (const i of [0, 1, 2]) {
      assertAmp(r.state, i, 0, 0);
    }
  });

  test("U_mat circuit: Pauli X matrix flips |0⟩ to |1⟩", () => {
    const xParam = JSON.stringify({
      name: "U_mat",
      raw: ["0", "1", "1", "0"],
      matrix: [[0, 0], [1, 0], [1, 0], [0, 0]],
    });
    const r = runCircuit(1, [{ gate: "U_mat", qubits: [0], param: xParam }]);
    assertAmp(r.state, 0, 0, 0);
    assertAmp(r.state, 1, 1, 0);
  });

  test("U_mat circuit: Bell state via custom H and CNOT", () => {
    const hParam = JSON.stringify({
      name: "CustomH",
      matrix: [[SQRT2_INV, 0], [SQRT2_INV, 0], [SQRT2_INV, 0], [-SQRT2_INV, 0]],
    });
    const r = runCircuit(2, [
      { gate: "U_mat", qubits: [0], param: hParam },
      { gate: "CNOT", qubits: [0, 1] },
    ]);
    assertAmp(r.state, 0, SQRT2_INV, 0);
    assertAmp(r.state, 1, 0, 0);
    assertAmp(r.state, 2, 0, 0);
    assertAmp(r.state, 3, SQRT2_INV, 0);
  });

  console.log("\n§ Unitary Decomposition, Bloch Coordinates & State Analyzer");

  test("QR/Polar unitarization and Euler U(θ,φ,λ) roundtrip", () => {
    const raw = [[2, 1], [-1, 0.5], [0.5, 2], [1, -1.5]];
    const uQr = QuantumMath.enforceUnitary2x2_qr(raw);
    const uPol = QuantumMath.enforceUnitary2x2_polar(raw);
    expect(QuantumMath.isUnitary2x2(uQr)).toBe(true);
    expect(QuantumMath.isUnitary2x2(uPol)).toBe(true);

    const dec = QuantumMath.decomposeUnitary2x2(uPol);
    const recon = QuantumGates.U(dec).matrix;
    const ca = Math.cos(dec.alpha), sa = Math.sin(dec.alpha);
    for (let i = 0; i < 4; i++) {
      const re = ca * recon[i][0] - sa * recon[i][1];
      const im = ca * recon[i][1] + sa * recon[i][0];
      expect(re).toBeCloseTo(uPol[i][0], 9);
      expect(im).toBeCloseTo(uPol[i][1], 9);
    }
  });

  test("BlochMath: pure |+i⟩ vs maximally entangled Bell reduced states", () => {
    const plusI = runCircuit(1, [
      { gate: "H", qubits: [0] },
      { gate: "S", qubits: [0] },
    ]);
    const b1 = BlochMath.getBlochCoords(plusI.state, 0);
    expect(b1.x).toBeCloseTo(0);
    expect(b1.y).toBeCloseTo(1);
    expect(b1.z).toBeCloseTo(0);
    expect(b1.purity).toBeCloseTo(1);

    const bell = runCircuit(2, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
    ]);
    const b0 = BlochMath.getBlochCoords(bell.state, 0);
    expect(b0.x).toBeCloseTo(0);
    expect(b0.y).toBeCloseTo(0);
    expect(b0.z).toBeCloseTo(0);
    expect(b0.purity).toBeCloseTo(0);
  });

  test("StateAnalyzerMath: 2-qubit CY·(S⊗I) equals CZ·CNOT", () => {
    const cyS = StateAnalyzerMath.analyzeCircuit(2, [
      [{ gate: "S", role: "single" }, null],
      [
        { gate: "CY", role: "control", linkedQubits: [0, 1] },
        { gate: "CY", role: "target", linkedQubits: [0, 1] },
      ],
    ]);
    const czCx = StateAnalyzerMath.analyzeCircuit(2, [
      [
        { gate: "CNOT", role: "control", linkedQubits: [0, 1] },
        { gate: "CNOT", role: "target", linkedQubits: [0, 1] },
      ],
      [
        { gate: "CZ", role: "control", linkedQubits: [0, 1] },
        { gate: "CZ", role: "target", linkedQubits: [0, 1] },
      ],
    ]);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        expect(cyS.totalU[r][c][0]).toBeCloseTo(czCx.totalU[r][c][0]);
        expect(cyS.totalU[r][c][1]).toBeCloseTo(czCx.totalU[r][c][1]);
      }
    }
  });

  console.log("\n§ Open Controls (0-Control ○)");

  test("0-control CNOT flips target iff control is |0⟩", () => {
    const r00 = runCircuit(2, [{ gate: "CNOT", qubits: [0, 1], controlStates: [0, 1] }]);
    assertBasisState(r00.state, 1); // |00⟩ → |01⟩

    const r10 = runCircuit(2, [
      { gate: "X", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1], controlStates: [0, 1] },
    ]);
    assertBasisState(r10.state, 2); // |10⟩ → |10⟩
  });

  test("CZ with open controls (○●, ●○, ○○) negates exact matching basis state", () => {
    // ○● negates |01⟩
    const r01 = runCircuit(2, [
      { gate: "X", qubits: [1] },
      { gate: "CZ", qubits: [0, 1], controlStates: [0, 1] },
    ]);
    assertAmp(r01.state, 1, -1, 0);

    // ●○ negates |10⟩
    const r10 = runCircuit(2, [
      { gate: "X", qubits: [0] },
      { gate: "CZ", qubits: [0, 1], controlStates: [1, 0] },
    ]);
    assertAmp(r10.state, 2, -1, 0);

    // ○○ negates |00⟩ only
    const r00 = runCircuit(2, [{ gate: "CZ", qubits: [0, 1], controlStates: [0, 0] }]);
    assertAmp(r00.state, 0, -1, 0);
    const r11 = runCircuit(2, [
      { gate: "X", qubits: [0] },
      { gate: "X", qubits: [1] },
      { gate: "CZ", qubits: [0, 1], controlStates: [0, 0] },
    ]);
    assertAmp(r11.state, 3, 1, 0);
  });

  test("0-control CY, CP, CSWAP, mixed Toffoli (○●⊕), and mixed MCX (○●○⊕)", () => {
    // 0-control CY on |00⟩ → i|01⟩
    const rCy = runCircuit(2, [{ gate: "CY", qubits: [0, 1], controlStates: [0, 1] }]);
    assertAmp(rCy.state, 1, 0, 1);

    // 0-control CP(π) on |01⟩ → -|01⟩
    const rCp = runCircuit(2, [
      { gate: "X", qubits: [1] },
      { gate: "CP", qubits: [0, 1], param: Math.PI, controlStates: [0, 1] },
    ]);
    assertAmp(rCp.state, 1, -1, 0);

    // 0-control CSWAP on |001⟩ → |010⟩, untouched on |101⟩
    const rSwap = runCircuit(3, [
      { gate: "X", qubits: [2] },
      { gate: "CSWAP", qubits: [0, 1, 2], controlStates: [0, 1, 1] },
    ]);
    assertBasisState(rSwap.state, 2); // |010⟩
    const rNoSwap = runCircuit(3, [
      { gate: "X", qubits: [0] },
      { gate: "X", qubits: [2] },
      { gate: "CSWAP", qubits: [0, 1, 2], controlStates: [0, 1, 1] },
    ]);
    assertBasisState(rNoSwap.state, 5); // |101⟩

    // Mixed Toffoli (q0=○, q1=●, q2=⊕): fires on |010⟩ → |011⟩, not on |110⟩
    const rTofFire = runCircuit(3, [
      { gate: "X", qubits: [1] },
      { gate: "Toffoli", qubits: [0, 1, 2], controlStates: [0, 1, 1] },
    ]);
    assertBasisState(rTofFire.state, 3); // |011⟩
    const rTofSkip = runCircuit(3, [
      { gate: "X", qubits: [0] },
      { gate: "X", qubits: [1] },
      { gate: "Toffoli", qubits: [0, 1, 2], controlStates: [0, 1, 1] },
    ]);
    assertBasisState(rTofSkip.state, 6); // |110⟩

    // Mixed MCX (q0=○, q1=●, q2=○, q3=⊕): fires on |0100⟩ → |0101⟩
    const rMcx = runCircuit(4, [
      { gate: "X", qubits: [1] },
      { gate: "MCX", qubits: [0, 1, 2, 3], controlStates: [0, 1, 0, 1] },
    ]);
    assertBasisState(rMcx.state, 5); // |0101⟩
  });

  test("CircuitModel.toggleControlState, undo/redo, and CircuitSerializer ~q round-trip", () => {
    CircuitModel.init(3, 0, 4);
    CircuitModel.placeMultiGate(0, [0, 1, 2], "Toffoli");

    // Target wire (⊕) cannot be toggled
    expect(CircuitModel.toggleControlState(0, 2)).toBe(null);

    // Toggle q0 to 0-control (○)
    expect(CircuitModel.toggleControlState(0, 0)).toBe(0);
    expect(CircuitModel.getCell(0, 0).controlStates.join(",")).toBe("0,1,1");
    expect(CircuitModel.getCell(0, 2).controlStates.join(",")).toBe("0,1,1");

    // Serialize → ~0,1,2:Toffoli:
    const qs = CircuitSerializer.encode(CircuitModel, "exact", 0);
    expect(decodeURIComponent(qs).includes("0:~0,1,2:Toffoli:")).toBe(true);

    // Undo restores default (no controlStates)
    expect(CircuitModel.undo()).toBe(true);
    expect(CircuitModel.getCell(0, 0).controlStates).toBe(undefined);

    // Decode restores exact open-control state
    const restored = CircuitModel.loadFromUrlParams(qs);
    expect(restored !== null).toBe(true);
    expect(CircuitModel.getCell(0, 0).controlStates.join(",")).toBe("0,1,1");

    // Toggling back to 1 clears controlStates cleanly
    expect(CircuitModel.toggleControlState(0, 0)).toBe(1);
    expect(CircuitModel.getCell(0, 0).controlStates).toBe(undefined);
  });

  test("GateSymbolRenderer.toggleStepControlState and StateAnalyzerMath handle 0-controls", () => {
    const step = [
      { gate: "CNOT", role: "control", linkedQubits: [0, 1] },
      { gate: "CNOT", role: "target", linkedQubits: [0, 1] },
    ];
    expect(GateSymbolRenderer.toggleStepControlState(step, 1, QuantumGates.get)).toBe(null);
    expect(GateSymbolRenderer.toggleStepControlState(step, 0, QuantumGates.get)).toBe(0);
    expect(step[0].controlStates.join(",")).toBe("0,1");
    expect(step[1].controlStates.join(",")).toBe("0,1");

    // 0-CNOT maps |00⟩ → |01⟩ in StateAnalyzerMath
    const saCnot = StateAnalyzerMath.analyzeCircuit(2, [step]);
    expect(saCnot.outVec[0][0]).toBeCloseTo(0);
    expect(saCnot.outVec[1][0]).toBeCloseTo(1);
    expect(saCnot.steps[0].symbolTex).toBe("\\mathbf{C}_0\\mathbf{X}_{0\\to 1}");

    // 00-CZ negates |00⟩ in StateAnalyzerMath
    const czStep = [
      { gate: "CZ", role: "control", linkedQubits: [0, 1] },
      { gate: "CZ", role: "target", linkedQubits: [0, 1] },
    ];
    expect(GateSymbolRenderer.toggleStepControlState(czStep, 0, QuantumGates.get)).toBe(0);
    expect(GateSymbolRenderer.toggleStepControlState(czStep, 1, QuantumGates.get)).toBe(0);
    const saCz = StateAnalyzerMath.analyzeCircuit(2, [czStep]);
    expect(saCz.outVec[0][0]).toBeCloseTo(-1);
    expect(saCz.totalU[0][0][0]).toBeCloseTo(-1);
    expect(saCz.totalU[3][3][0]).toBeCloseTo(1);

    // Toggling both CZ dots back to 1 removes controlStates
    expect(GateSymbolRenderer.toggleStepControlState(czStep, 0, QuantumGates.get)).toBe(1);
    expect(GateSymbolRenderer.toggleStepControlState(czStep, 1, QuantumGates.get)).toBe(1);
    expect(czStep[0].controlStates).toBe(undefined);
  });

  test("GateMath.formatParamBadge formats JSON, pipe-delimited U/U_mat, f(x), and angles safely", () => {
    expect(GateMath.formatParamBadge("U_mat", "H_pipe|1|1|1|-1|polar")).toBe("H_pipe");
    expect(GateMath.formatParamBadge("U", "Rot|π/2|0|π")).toBe("Rot");
    expect(GateMath.formatParamBadge("f(x)", JSON.stringify({ name: "Oracle<1>" }))).toBe("Oracle&lt;1&gt;");
    expect(GateMath.formatParamBadge("U_mat", "malformed{json")).toBe("U_mat");
    expect(GateMath.formatParamBadge("Rx", "π/4")).toBe("<span>\\pi/4</span>");
  });

  test("ResultsPanel.formatAmplitude formats rectangular and polar degree amplitudes cleanly", () => {
    // Rectangular clean zero & signed components
    expect(ResultsPanel.formatAmplitude(-1e-16, -1e-16, "rect").text).toBe("0.000 +0.000i");
    expect(ResultsPanel.formatAmplitude(-0.5, 0, "rect").text).toBe("-0.500 +0.000i");
    expect(ResultsPanel.formatAmplitude(0.5, -0.5, "rect").text).toBe("0.500 -0.500i");

    // Polar landmarks: zero dust, 0°, 45°, ±90°, 180° (no leading + on positive angles), and arbitrary R*
    expect(ResultsPanel.formatAmplitude(-1e-15, -2e-15, "polar").text).toBe("0.000 ∠ 0.0°");
    expect(ResultsPanel.formatAmplitude(0.5, 0, "polar").text).toBe("0.500 ∠ 0.0°");
    expect(ResultsPanel.formatAmplitude(-0.5, -1e-16, "polar").text).toBe("0.500 ∠ 180.0°");
    expect(ResultsPanel.formatAmplitude(0.5, 0.5, "polar").text).toBe("0.707 ∠ 45.0°");
    expect(ResultsPanel.formatAmplitude(0, SQRT2_INV, "polar").text).toBe("0.707 ∠ 90.0°");
    expect(ResultsPanel.formatAmplitude(0, -SQRT2_INV, "polar").text).toBe("0.707 ∠ -90.0°");
    expect(ResultsPanel.formatAmplitude(-0.5, -0.5, "polar").text).toBe("0.707 ∠ -135.0°");
    expect(ResultsPanel.formatAmplitude(Math.cos(1.37), Math.sin(1.37), "polar").text).toBe("1.000 ∠ 78.5°");
  });

  test("ResultsPanel.formatProbability and formatBlochAngles support %/P and r/° tab switches", () => {
    expect(ResultsPanel.formatProbability(0.5, "percent")).toBe("50.0%");
    expect(ResultsPanel.formatProbability(0.5, "decimal")).toBe("0.500");
    expect(ResultsPanel.formatProbability(0.125, "decimal")).toBe("0.125");
    expect(ResultsPanel.formatProbability(-1e-16, "decimal")).toBe("0.000");

    // Cardinal Bloch states: |0⟩, |1⟩ (pole φ clamped to 0°), |+i⟩, |-i⟩, and entangled origin
    const ket0 = BlochMath.getBlochCoords({ real: [1, 0], imag: [0, 0], size: 2, numQubits: 1 }, 0);
    expect(ResultsPanel.formatBlochAngles(ket0).detail).toBe("(0.0°, 0.0°)");
    expect(ResultsPanel.formatBlochAngles(ket0).compact).toBe("0°, 0°");

    const ket1 = BlochMath.getBlochCoords({ real: [0, 1], imag: [0, -1e-16], size: 2, numQubits: 1 }, 0);
    expect(ResultsPanel.formatBlochAngles(ket1).detail).toBe("(180.0°, 0.0°)");

    const ketMinusI = BlochMath.getBlochCoords(
      { real: [SQRT2_INV, 0], imag: [0, -SQRT2_INV], size: 2, numQubits: 1 },
      0,
    );
    expect(ResultsPanel.formatBlochAngles(ketMinusI).detail).toBe("(90.0°, 270.0°)");
    expect(ResultsPanel.formatBlochAngles(ketMinusI).compact).toBe("90°, 270°");

    const bell = BlochMath.getBlochCoords(
      { real: [SQRT2_INV, 0, 0, SQRT2_INV], imag: [0, 0, 0, 0], size: 4, numQubits: 2 },
      0,
    );
    expect(ResultsPanel.formatBlochAngles(bell).defined).toBe(false);
    expect(ResultsPanel.formatBlochAngles(bell).detail).toBe("Undefined (‖r‖ = 0)");
    expect(ResultsPanel.formatBlochAngles(bell).compact).toBe("—°, —°");
  });

  test("ResultsPanel.filterStateRows independently controls zero filtering and 64-row cap", () => {
    // 256-state register with 100 non-zero entries (both Hide zeros and Show all/fewer apply)
    const rows = Array.from({ length: 256 }, (_, i) => ({
      index: i,
      isNonZero: i < 100,
    }));

    // Default: zeros shown, capped at 64
    const def = ResultsPanel.filterStateRows(rows, { hideZeros: false, showAllRows: false });
    expect(def.visible.length).toBe(64);
    expect(def.hasZeros).toBe(true);
    expect(def.needsCap).toBe(true);
    expect(def.statusText).toBe("Showing 64 of 256 states");

    // Show all with zeros still shown
    const allWithZeros = ResultsPanel.filterStateRows(rows, { hideZeros: false, showAllRows: true });
    expect(allWithZeros.visible.length).toBe(256);
    expect(allWithZeros.statusText).toBe("Showing all 256 states");

    // Hide zeros, still capped at 64 of 100 non-zero
    const nzCapped = ResultsPanel.filterStateRows(rows, { hideZeros: true, showAllRows: false });
    expect(nzCapped.visible.length).toBe(64);
    expect(nzCapped.needsCap).toBe(true);
    expect(nzCapped.statusText).toBe("Showing 64 of 100 non-zero");

    // Hide zeros + Show all -> all 100 non-zero shown
    const nzAll = ResultsPanel.filterStateRows(rows, { hideZeros: true, showAllRows: true });
    expect(nzAll.visible.length).toBe(100);
    expect(nzAll.statusText).toBe("Showing all 100 non-zero");

    // Small equal superposition (8/8 non-zero): footer hidden completely
    const full8 = Array.from({ length: 8 }, (_, i) => ({ index: i, isNonZero: true }));
    const smallFull = ResultsPanel.filterStateRows(full8, { hideZeros: false, showAllRows: false });
    expect(smallFull.showFooter).toBe(false);
  });

  return suite.report();
}

// Auto-run if executed directly via CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  runEngineTests();
}
