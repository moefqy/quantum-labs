// QUANTUM LABS — Engine & Circuit Tests
// Validates statevector simulation, tensor products, and analytical circuits.
// Run with: node tests/engine.test.js

import { QuantumGates } from "../assets/js/core/quantum-gates.js";
import { QuantumMath } from "../assets/js/core/quantum-math.js";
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

  return suite.report();
}

// Auto-run if executed directly via CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  runEngineTests();
}
