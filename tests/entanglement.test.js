// QUANTUM LABS — Entanglement Tracker & Multipartite Math Tests
// Validates bipartite/multipartite entanglement measures, invariants, and derivation modals.
// Run with: node tests/entanglement.test.js

import { EntanglementMath } from "../assets/js/tools/entanglement-tracker/entanglement-math.js";
import { EntanglementModal } from "../assets/js/tools/entanglement-tracker/entanglement-modal.js";
import { createTestSuite, expect, runCircuit, SQRT2_INV } from "./helpers.js";

export function runEntanglementTests() {
  const suite = createTestSuite("Entanglement Tests");
  const { test } = suite;

  console.log("\n§ Multipartite System Classification & Invariants");

  test("3-qubit maximal vs partial genuine entanglement and 3-tangle invariance", () => {
    const ghz = runCircuit(3, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [1, 2] },
    ]).state;
    const sysGhz = EntanglementMath.computeSystemMetrics(ghz.real, ghz.imag, 3);
    expect(sysGhz.classification).toBe("MAXIMALLY ENTANGLED");
    expect(sysGhz.isGenuine).toBe(true);
    expect(sysGhz.isMaximal).toBe(true);
    expect(sysGhz.threeTangle.tau3).toBeCloseTo(1);
    expect(sysGhz.meyerWallach).toBeCloseTo(1);

    // Non-maximal genuine 3Q state with non-zero 3-tangle (tau3 = 0.5, Q1 = 0.5)
    const partialGhz = runCircuit(3, [
      { gate: "Ry", qubits: [0], param: "π/4" },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [1, 2] },
    ]).state;
    const sysPartialGhz = EntanglementMath.computeSystemMetrics(
      partialGhz.real,
      partialGhz.imag,
      3,
    );
    expect(sysPartialGhz.classification).toBe("PARTIALLY ENTANGLED");
    expect(sysPartialGhz.isGenuine).toBe(true);
    expect(sysPartialGhz.isMaximal).toBe(false);
    expect(sysPartialGhz.threeTangle.tau3).toBeCloseTo(0.5);
    expect(sysPartialGhz.meyerWallach).toBeCloseTo(0.5);
    const tripPartialGhz = EntanglementMath.computeTripletDerivation(
      partialGhz.real,
      partialGhz.imag,
      3,
      0,
      1,
      2,
    );
    expect(tripPartialGhz.classification).toBe("PARTIALLY ENTANGLED");

    const w = runCircuit(3, [
      { gate: "Ry", qubits: [0], param: "1.9106332362" },
      { gate: "Ry", qubits: [1], param: "π/4" },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "Ry", qubits: [1], param: "-π/4" },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [1, 2] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "X", qubits: [0] },
    ]).state;
    const sysW = EntanglementMath.computeSystemMetrics(w.real, w.imag, 3);
    expect(sysW.classification).toBe("PARTIALLY ENTANGLED");
    expect(sysW.isGenuine).toBe(true);
    expect(sysW.isMaximal).toBe(false);
    expect(sysW.threeTangle.tau3).toBeCloseTo(0);
    expect(sysW.meyerWallach).toBeCloseTo(8 / 9);
  });

  test("4-qubit biseparable Bell⊗Bell vs genuine 4-qubit entangled states (Simeone Ex. 20.16, Scott 2004)", () => {
    const bell2 = runCircuit(4, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "H", qubits: [2] },
      { gate: "CNOT", qubits: [2, 3] },
    ]).state;
    const sysBell2 = EntanglementMath.computeSystemMetrics(bell2.real, bell2.imag, 4);
    expect(sysBell2.classification).toBe("BISEPARABLE");
    expect(sysBell2.factors.length).toBe(2);
    expect(sysBell2.minCut).toBeCloseTo(0);

    const ghz4 = runCircuit(4, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [1, 2] },
      { gate: "CNOT", qubits: [2, 3] },
    ]).state;
    const sysGhz4 = EntanglementMath.computeSystemMetrics(ghz4.real, ghz4.imag, 4);
    expect(sysGhz4.classification).toBe("ENTANGLED");
    expect(sysGhz4.isGenuine).toBe(true);
    expect(sysGhz4.isMaximal).toBe(false);
    expect(sysGhz4.minCut).toBeCloseTo(1);
    expect(sysGhz4.scottQ2).toBeCloseTo(2 / 3);
    expect(sysGhz4.fourTangle.tau4).toBeCloseTo(1);
    expect(sysGhz4.fourTangle.tau4).toBeCloseTo(
      4 * sysGhz4.meyerWallach - 4.5 * sysGhz4.scottQ2,
    );

    const cluster4 = runCircuit(4, [
      { gate: "H", qubits: [0] },
      { gate: "H", qubits: [1] },
      { gate: "H", qubits: [2] },
      { gate: "H", qubits: [3] },
      { gate: "CZ", qubits: [0, 1] },
      { gate: "CZ", qubits: [1, 2] },
      { gate: "CZ", qubits: [2, 3] },
    ]).state;
    const sysCluster = EntanglementMath.computeSystemMetrics(
      cluster4.real,
      cluster4.imag,
      4,
    );
    expect(sysCluster.classification).toBe("ENTANGLED");
    expect(sysCluster.isGenuine).toBe(true);
    expect(sysCluster.isMaximal).toBe(false);
    expect(sysCluster.meyerWallach).toBeCloseTo(1);
    expect(sysCluster.scottQ2).toBeCloseTo(8 / 9);
    expect(sysCluster.fourTangle.tau4).toBeCloseTo(0);
    expect(sysCluster.maxCut2v2).toBeCloseTo(2);

    // Genuine 1-uniform 4Q state with small 2|2 cut is still genuine ENTANGLED (not AME)
    const eps = 0.05;
    const c0 = Math.sqrt(1 - eps * eps) / 2;
    const c1 = eps / 2;
    const nearBisepReal = [
      c0, 0, 0, c0,
      0, c1, c1, 0,
      0, c1, c1, 0,
      c0, 0, 0, c0,
    ];
    const nearBisepImag = new Array(16).fill(0);
    const sysNearBisep = EntanglementMath.computeSystemMetrics(
      nearBisepReal,
      nearBisepImag,
      4,
    );
    expect(sysNearBisep.isGenuine).toBe(true);
    expect(sysNearBisep.meyerWallach).toBeCloseTo(1);
    expect(sysNearBisep.classification).toBe("ENTANGLED");
    expect(sysNearBisep.isMaximal).toBe(false);

    // Higuchi-Sudbery 4Q state |M> saturates Q1 = 1 and Scott Q2 = 8/9 with symmetric 2|2 cuts 1 + log2(3)/2
    const s6 = 1 / Math.sqrt(6);
    const wRe = -0.5;
    const wIm = Math.sqrt(3) / 2;
    const hsReal = new Array(16).fill(0);
    const hsImag = new Array(16).fill(0);
    hsReal[3] = s6; hsReal[12] = s6;
    hsReal[5] = s6 * wRe; hsImag[5] = s6 * wIm;
    hsReal[10] = s6 * wRe; hsImag[10] = s6 * wIm;
    hsReal[6] = s6 * wRe; hsImag[6] = -s6 * wIm;
    hsReal[9] = s6 * wRe; hsImag[9] = -s6 * wIm;
    const sysHS = EntanglementMath.computeSystemMetrics(hsReal, hsImag, 4);
    expect(sysHS.classification).toBe("ENTANGLED");
    expect(sysHS.isMaximal).toBe(false);
    expect(sysHS.meyerWallach).toBeCloseTo(1);
    expect(sysHS.scottQ2).toBeCloseTo(8 / 9);
    expect(sysHS.minCut).toBeCloseTo(1);
    expect(sysHS.maxCut2v2).toBeCloseTo(1 + 0.5 * Math.log2(3));
  });

  test("4-qubit invariants are invariant under local unitaries & handle separable |0000⟩", () => {
    const sep = runCircuit(4, []).state;
    const sysSep = EntanglementMath.computeSystemMetrics(sep.real, sep.imag, 4);
    expect(sysSep.classification).toBe("SEPARABLE");
    expect(sysSep.meyerWallach).toBeCloseTo(0);
    expect(sysSep.scottQ2).toBeCloseTo(0);
    expect(sysSep.fourTangle.tau4).toBeCloseTo(0);

    const ghz4LU = runCircuit(4, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CY", qubits: [1, 2] },
      { gate: "CNOT", qubits: [2, 3] },
      { gate: "Rx", qubits: [0], param: "0.73" },
      { gate: "Tdg", qubits: [1] },
      { gate: "H", qubits: [2] },
      { gate: "Sdg", qubits: [2] },
      { gate: "Ry", qubits: [3], param: "1.21" },
      { gate: "Rz", qubits: [3], param: "π/5" },
    ]).state;
    const sysLU = EntanglementMath.computeSystemMetrics(
      ghz4LU.real,
      ghz4LU.imag,
      4,
    );
    expect(sysLU.classification).toBe("ENTANGLED");
    expect(sysLU.isMaximal).toBe(false);
    expect(sysLU.meyerWallach).toBeCloseTo(1);
    expect(sysLU.scottQ2).toBeCloseTo(2 / 3);
    expect(sysLU.fourTangle.tau4).toBeCloseTo(1);
    expect(sysLU.fourTangle.tau4).toBeCloseTo(
      4 * sysLU.meyerWallach - 4.5 * sysLU.scottQ2,
    );
    expect(sysLU.minCondEntropy).toBeCloseTo(-1);
    expect(sysLU.minCondCut.left).toEqual([0]);
  });

  test("Quantum conditional entropy S(A|B) is negative on entangled pure states across 2–4 qubits", () => {
    const sep2 = runCircuit(2, []).state;
    const sysSep2 = EntanglementMath.computeSystemMetrics(sep2.real, sep2.imag, 2);
    expect(sysSep2.minCondEntropy).toBe(0);
    expect(sysSep2.minCondCut.left).toEqual([0]);
    expect(sysSep2.minCondCut.right).toEqual([1]);

    const bell = runCircuit(2, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
    ]).state;
    const sysBell = EntanglementMath.computeSystemMetrics(bell.real, bell.imag, 2);
    expect(sysBell.minCondEntropy).toBeCloseTo(-1);
    expect(sysBell.minCondCut.left).toEqual([0]);
    expect(sysBell.minCondCut.right).toEqual([1]);

    const partial2 = runCircuit(2, [
      { gate: "Ry", qubits: [0], param: "π/3" },
      { gate: "CNOT", qubits: [0, 1] },
    ]).state;
    const sysPart2 = EntanglementMath.computeSystemMetrics(partial2.real, partial2.imag, 2);
    const expectedH = -(0.75 * Math.log2(0.75) + 0.25 * Math.log2(0.25));
    expect(sysPart2.minCondEntropy).toBeCloseTo(-expectedH, 5);

    const ghz3 = runCircuit(3, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [1, 2] },
    ]).state;
    const sysGhz3 = EntanglementMath.computeSystemMetrics(ghz3.real, ghz3.imag, 3);
    expect(sysGhz3.minCondEntropy).toBeCloseTo(-1);

    const cluster4 = runCircuit(4, [
      { gate: "H", qubits: [0] },
      { gate: "H", qubits: [1] },
      { gate: "H", qubits: [2] },
      { gate: "H", qubits: [3] },
      { gate: "CZ", qubits: [0, 1] },
      { gate: "CZ", qubits: [1, 2] },
      { gate: "CZ", qubits: [2, 3] },
    ]).state;
    const sysClus = EntanglementMath.computeSystemMetrics(cluster4.real, cluster4.imag, 4);
    expect(sysClus.minCondEntropy).toBeCloseTo(-2);
    expect(sysClus.minCondCut.left).toEqual([0, 2]);
  });

  console.log("\n§ Bipartite Pairs, Reduced Triplets & Monogamy");

  test("New ET gates (Sdg, Tdg, CY, Rx, Ry, Rz) produce accurate entanglement metrics", () => {
    // H + CY yields maximally entangled (|00> + i|11>)/sqrt(2)
    const cyBell = runCircuit(2, [
      { gate: "H", qubits: [0] },
      { gate: "CY", qubits: [0, 1] },
    ]).state;
    const sysCy = EntanglementMath.computeSystemMetrics(cyBell.real, cyBell.imag, 2);
    const pairCy = EntanglementMath.computePairMetrics(cyBell.real, cyBell.imag, 2, 0, 1);
    expect(sysCy.classification).toBe("MAXIMALLY ENTANGLED");
    expect(pairCy.concurrenceRaw).toBeCloseTo(1);
    expect(sysCy.minCut).toBeCloseTo(1);

    // Ry(pi/3) + CNOT + Sdg + Tdg + Rz -> partially entangled with C = sin(pi/3)
    const rotPartial = runCircuit(2, [
      { gate: "Ry", qubits: [0], param: "π/3" },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "Sdg", qubits: [0] },
      { gate: "Tdg", qubits: [1] },
      { gate: "Rz", qubits: [0], param: "45°" },
    ]).state;
    const sysRot = EntanglementMath.computeSystemMetrics(rotPartial.real, rotPartial.imag, 2);
    const pairRot = EntanglementMath.computePairMetrics(rotPartial.real, rotPartial.imag, 2, 0, 1);
    expect(sysRot.classification).toBe("PARTIALLY ENTANGLED");
    expect(pairRot.concurrenceRaw).toBeCloseTo(Math.sin(Math.PI / 3), 5);

    // Boundary consistency: Ry(85°) + CNOT is PARTIALLY ENTANGLED, Ry(90°) + CNOT is MAXIMALLY ENTANGLED
    const deg85 = runCircuit(2, [
      { gate: "Ry", qubits: [0], param: "85°" },
      { gate: "CNOT", qubits: [0, 1] },
    ]).state;
    const sys85 = EntanglementMath.computeSystemMetrics(deg85.real, deg85.imag, 2);
    expect(sys85.classification).toBe("PARTIALLY ENTANGLED");

    const deg90 = runCircuit(2, [
      { gate: "Rx", qubits: [0], param: "90°" },
      { gate: "CY", qubits: [0, 1] },
      { gate: "Sdg", qubits: [1] },
    ]).state;
    const sys90 = EntanglementMath.computeSystemMetrics(deg90.real, deg90.imag, 2);
    expect(sys90.classification).toBe("MAXIMALLY ENTANGLED");
  });

  test("Weak 2-qubit entanglement detected via signed PPT eigenvalue & Concurrence", () => {
    const weak = runCircuit(2, [
      { gate: "Ry", qubits: [0], param: "0.01" },
      { gate: "CNOT", qubits: [0, 1] },
    ]).state;
    const m = EntanglementMath.computePairMetrics(weak.real, weak.imag, 2, 0, 1);
    expect(m.pptEntangled).toBe(true);
    expect(m.minPPTEigRaw).toBeCloseTo(-Math.sin(0.005) * Math.cos(0.005), 5);
    expect(m.concurrenceRaw).toBeCloseTo(Math.sin(0.01), 5);
    expect(m.negativityRaw).toBeCloseTo(Math.sin(0.005) * Math.cos(0.005), 5);
  });

  test("Wootters Concurrence, Negativity, and CKW monogamy on 2–3 qubit states", () => {
    // Complex-phase Bell state keeps C = 1, N = 0.5, E_F = 1
    const bellPhase = runCircuit(2, [
      { gate: "H", qubits: [0] },
      { gate: "T", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "S", qubits: [1] },
    ]).state;
    const pb = EntanglementMath.computePairDerivation(
      bellPhase.real,
      bellPhase.imag,
      2,
      0,
      1,
    );
    expect(pb.concurrence).toBeCloseTo(1);
    expect(pb.negativity).toBeCloseTo(0.5);
    expect(pb.logNegativity).toBeCloseTo(1);
    expect(pb.entanglementOfFormation).toBeCloseTo(1);

    // W3 pair has C = 2/3, N = (sqrt(5)-1)/6, and satisfies CKW monogamy C_{A(BC)}^2 = C_AB^2 + C_AC^2 + tau_3
    const w3Real = [0, 1 / Math.sqrt(3), 1 / Math.sqrt(3), 0, 1 / Math.sqrt(3), 0, 0, 0];
    const w3Imag = new Array(8).fill(0);
    const pw = EntanglementMath.computePairDerivation(w3Real, w3Imag, 3, 0, 1);
    expect(pw.concurrence).toBeCloseTo(2 / 3);
    expect(pw.negativity).toBeCloseTo((Math.sqrt(5) - 1) / 6);

    const tw = EntanglementMath.computeTripletDerivation(w3Real, w3Imag, 3, 0, 1, 2);
    expect(tw.classification).toBe("PARTIALLY ENTANGLED");
    expect(tw.tripartiteNegativity).toBeCloseTo(Math.SQRT2 / 3);
    expect(tw.ckwMonogamy.cABCSq).toBeCloseTo(
      tw.ckwMonogamy.cABSq + tw.ckwMonogamy.cACSq + tw.ckwMonogamy.tau3,
    );

    // Arbitrary rotated 3-qubit state satisfies CKW monogamy
    const arb = runCircuit(3, [
      { gate: "Ry", qubits: [0], param: "1.1" },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "Ry", qubits: [1], param: "0.7" },
      { gate: "CNOT", qubits: [1, 2] },
      { gate: "T", qubits: [2] },
      { gate: "S", qubits: [0] },
    ]).state;
    const ta = EntanglementMath.computeTripletDerivation(
      arb.real,
      arb.imag,
      3,
      0,
      1,
      2,
    );
    expect(ta.ckwMonogamy.cABCSq).toBeCloseTo(
      ta.ckwMonogamy.cABSq + ta.ckwMonogamy.cACSq + ta.ckwMonogamy.tau3,
      4,
    );
  });

  test("3-qubit reduced subsystems inside 4-qubit states (GHZ4, W4, Cluster4, GHZ3⊗|0⟩, Bell⊗Bell)", () => {
    // GHZ4: reduced 3Q subsystem collapses to separable correlation with I_3 = +1
    const ghz4 = runCircuit(4, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [1, 2] },
      { gate: "CNOT", qubits: [2, 3] },
    ]).state;
    const tGhz4 = EntanglementMath.computeTripletDerivation(
      ghz4.real,
      ghz4.imag,
      4,
      0,
      1,
      2,
    );
    expect(tGhz4.classification).toBe("CORRELATED");
    expect(tGhz4.tripartiteNegativity).toBeCloseTo(0);
    expect(tGhz4.interactionInfo).toBeCloseTo(1);

    // W4: reduced 3Q subsystem retains 3-way NPT entanglement with N_3 = 0.25
    const w4Real = [0, 0.5, 0.5, 0, 0.5, 0, 0, 0, 0.5, 0, 0, 0, 0, 0, 0, 0];
    const w4Imag = new Array(16).fill(0);
    const tW4 = EntanglementMath.computeTripletDerivation(
      w4Real,
      w4Imag,
      4,
      0,
      1,
      2,
    );
    expect(tW4.classification).toBe("PARTIALLY ENTANGLED");
    expect(tW4.nptCutCount).toBe(3);
    expect(tW4.tripartiteNegativity).toBeCloseTo(0.25);

    // Cluster4: reduced 3Q subsystem (rank 2) is strictly BISEPARABLE across PPT cut q2|{q0,q1} (Sabín-García-Alcaine Subtype 11-0)
    const cluster4 = runCircuit(4, [
      { gate: "H", qubits: [0] },
      { gate: "H", qubits: [1] },
      { gate: "H", qubits: [2] },
      { gate: "H", qubits: [3] },
      { gate: "CZ", qubits: [0, 1] },
      { gate: "CZ", qubits: [1, 2] },
      { gate: "CZ", qubits: [2, 3] },
    ]).state;
    const tCluster = EntanglementMath.computeTripletDerivation(
      cluster4.real,
      cluster4.imag,
      4,
      0,
      1,
      2,
    );
    expect(tCluster.classification).toBe("BISEPARABLE");
    expect(tCluster.factors).toEqual([[0, 1], [2]]);
    expect(tCluster.nptCutCount).toBe(2);
    expect(tCluster.maxNegativity).toBeCloseTo(0.5);
    expect(tCluster.interactionInfo).toBeCloseTo(-1);
    expect(tCluster.cuts[0].condEntropy).toBeCloseTo(-1);
    expect(tCluster.cuts[1].condEntropy).toBeCloseTo(-1);
    expect(tCluster.cuts[2].condEntropy).toBeCloseTo(0);

    // GHZ3 ⊗ |0⟩: pure 3-qubit factor {0,1,2} is MAXIMALLY ENTANGLED, while mixed subset {0,1,3} is PPT fully separable (CORRELATED)
    const ghz3x0 = runCircuit(4, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [1, 2] },
    ]).state;
    const tSubGhz = EntanglementMath.computeTripletDerivation(
      ghz3x0.real,
      ghz3x0.imag,
      4,
      0,
      1,
      2,
    );
    expect(tSubGhz.isPure).toBe(true);
    expect(tSubGhz.classification).toBe("MAXIMALLY ENTANGLED");
    expect(tSubGhz.threeTangle.tau3).toBeCloseTo(1);

    const tDecoupled = EntanglementMath.computeTripletDerivation(
      ghz3x0.real,
      ghz3x0.imag,
      4,
      0,
      1,
      3,
    );
    expect(tDecoupled.isPure).toBe(false);
    expect(tDecoupled.classification).toBe("CORRELATED");
    expect(tDecoupled.tracedQubit).toBe(2);
    expect(tDecoupled.factors.length).toBe(2);

    // Bell ⊗ Bell: 3Q subset {0,1,2} is BISEPARABLE ({0,1} ⊗ {2}) and quadratic invariant tau4 = 1
    const bell2 = runCircuit(4, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "H", qubits: [2] },
      { gate: "CNOT", qubits: [2, 3] },
    ]).state;
    const tBell2 = EntanglementMath.computeTripletDerivation(
      bell2.real,
      bell2.imag,
      4,
      0,
      1,
      2,
    );
    expect(tBell2.classification).toBe("BISEPARABLE");
    const sysBell2Check = EntanglementMath.computeSystemMetrics(
      bell2.real,
      bell2.imag,
      4,
    );
    expect(sysBell2Check.isGenuine).toBe(false);
    expect(sysBell2Check.fourTangle.tau4).toBeCloseTo(1);
  });

  console.log("\n§ Numerical Precision, Phase Gauge & Derivation Modal");

  test("Entanglement edge cases: weak mixed 3Q NPT, ultra-weak 2Q alignment, and strict Scott bound description", () => {
    // Weakly entangled pair (0,1) x Bell pair (2,3) -> mixed 3Q {0,1,2} has T < 0.01 yet nptCutCount = 2
    const weak2x2 = runCircuit(4, [
      { gate: "Ry", qubits: [0], param: "0.02" },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "H", qubits: [2] },
      { gate: "CNOT", qubits: [2, 3] },
    ]).state;
    const tripWeak = EntanglementMath.computeTripletDerivation(
      weak2x2.real,
      weak2x2.imag,
      4,
      0,
      1,
      2,
    );
    expect(tripWeak.totalCorrelation < 0.01).toBe(true);
    expect(tripWeak.nptCutCount).toBe(2);
    expect(tripWeak.classification).toBe("BISEPARABLE");
    expect(tripWeak.factors).toEqual([[0, 1], [2]]);

    // Ultra-weak 2Q state: System and Pair classifications and Schmidt rank agree
    const ultraWeak2 = runCircuit(2, [
      { gate: "Ry", qubits: [0], param: "0.001" },
      { gate: "CNOT", qubits: [0, 1] },
    ]).state;
    const sysWeak2 = EntanglementMath.computeSystemMetrics(
      ultraWeak2.real,
      ultraWeak2.imag,
      2,
    );
    const pairWeak2 = EntanglementMath.computePairDerivation(
      ultraWeak2.real,
      ultraWeak2.imag,
      2,
      0,
      1,
    );
    expect(pairWeak2.isEntangled).toBe(true);
    expect(sysWeak2.classification).toBe("PARTIALLY ENTANGLED");
    expect(sysWeak2.cuts[0].schmidtRank).toBe(2);

    // Near-Scott-bound state (Q2 ~ 0.886 < 8/9) must not claim Q2 = 8/9 saturation
    const nearScott = runCircuit(4, [
      { gate: "Ry", qubits: [0], param: String(Math.PI / 2 - 0.08) },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "H", qubits: [2] },
      { gate: "CNOT", qubits: [2, 3] },
      { gate: "CZ", qubits: [1, 2] },
    ]).state;
    const sysNearScott = EntanglementMath.computeSystemMetrics(
      nearScott.real,
      nearScott.imag,
      4,
    );
    expect(sysNearScott.scottQ2 < 8 / 9 - 0.001).toBe(true);
    expect(sysNearScott.description.includes("Q₂ = 8/9")).toBe(false);
  });

  test("Dynamic math integrity: no purity/branch shortcuts, consistent weak criteria, and n >= 5 cuts", () => {
    // 1. getBlochState uses exact principal eigenvector of rho (not dominant computational branch)
    const diagReal = [
      Math.sqrt(0.995 / 2),
      Math.sqrt(0.995 / 2),
      Math.sqrt(0.005 / 2),
      -Math.sqrt(0.005 / 2),
    ];
    const diagImag = [0, 0, 0, 0];
    const blochDiag = EntanglementMath.getBlochState(diagReal, diagImag, 2, 0);
    expect(blochDiag.a_real).toBeCloseTo(1);
    expect(blochDiag.b_real).toBeCloseTo(0);

    // 2. Weak 4Q GHZ (p = 4e-6): triplet (0,1,2) is mixed rank-2 classical correlation, NOT entangled
    const pTiny = 4e-6;
    const weakGhzR = new Array(16).fill(0);
    const weakGhzI = new Array(16).fill(0);
    weakGhzR[0] = Math.sqrt(1 - pTiny);
    weakGhzR[15] = Math.sqrt(pTiny);
    const tripWeakGhz = EntanglementMath.computeTripletDerivation(
      weakGhzR,
      weakGhzI,
      4,
      0,
      1,
      2,
    );
    expect(tripWeakGhz.isPure).toBe(false);
    expect(tripWeakGhz.rankABC).toBe(2);
    expect(tripWeakGhz.classification).toBe("CORRELATED");
    expect(tripWeakGhz.cuts.every((c) => Math.abs(c.condEntropy) < 1e-9)).toBe(
      true,
    );

    // 3. Weak 1|3 product (p = 4e-6): triplet (0,1,2) is SEPARABLE, NOT BISEPARABLE
    const weakProdR = new Array(16).fill(0);
    const weakProdI = new Array(16).fill(0);
    weakProdR[0] = Math.sqrt(1 - pTiny);
    weakProdR[9] = Math.sqrt(pTiny); // |1001>
    const tripWeakProd = EntanglementMath.computeTripletDerivation(
      weakProdR,
      weakProdI,
      4,
      0,
      1,
      2,
    );
    expect(tripWeakProd.isPure).toBe(false);
    expect(tripWeakProd.classification).toBe("SEPARABLE");

    // 4. Symmetric weak 4Q GHZ (p = 4.9e-4): preserves qubit permutation symmetry
    const pSym = 4.9e-4;
    const symGhzR = new Array(16).fill(0);
    const symGhzI = new Array(16).fill(0);
    symGhzR[0] = Math.sqrt(1 - pSym);
    symGhzR[15] = Math.sqrt(pSym);
    const tripSym = EntanglementMath.computeTripletDerivation(
      symGhzR,
      symGhzI,
      4,
      0,
      1,
      2,
    );
    expect(tripSym.classification).toBe("CORRELATED");
    expect(tripSym.factors).toEqual([[0, 1, 2]]);

    // 5. Ultra-weak 2Q (Ry(1e-5), CNOT): System and Pair both agree on PARTIALLY ENTANGLED + hasCorrelation
    const tiny2 = runCircuit(2, [
      { gate: "Ry", qubits: [0], param: "0.00001" },
      { gate: "CNOT", qubits: [0, 1] },
    ]).state;
    const sysTiny2 = EntanglementMath.computeSystemMetrics(
      tiny2.real,
      tiny2.imag,
      2,
    );
    const pairTiny2 = EntanglementMath.computePairDerivation(
      tiny2.real,
      tiny2.imag,
      2,
      0,
      1,
    );
    expect(sysTiny2.classification).toBe("PARTIALLY ENTANGLED");
    expect(pairTiny2.classification).toBe("PARTIALLY ENTANGLED");
    expect(pairTiny2.hasCorrelation).toBe(true);

    // 6. Dynamic 5-qubit bipartition enumeration (2Q x 3Q biseparable vs genuine 5Q GHZ)
    const bisep5 = runCircuit(5, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "H", qubits: [2] },
      { gate: "CNOT", qubits: [2, 3] },
      { gate: "CNOT", qubits: [3, 4] },
    ]).state;
    const sysBisep5 = EntanglementMath.computeSystemMetrics(
      bisep5.real,
      bisep5.imag,
      5,
    );
    expect(sysBisep5.cuts.length).toBe(15);
    expect(sysBisep5.classification).toBe("BISEPARABLE");
    expect(sysBisep5.factors).toEqual([
      [0, 1],
      [2, 3, 4],
    ]);
  });

  test("Eigenvector phase alignment & modal micro-eigenvalue formatting (1e-12..1e-9)", () => {
    // 1. getBlochState preserves circuit phase (+i) on product states while keeping exact eigenvector
    const prodY = runCircuit(2, [
      { gate: "H", qubits: [0] },
      { gate: "Y", qubits: [1] },
    ]).state;
    const blochQ1 = EntanglementMath.getBlochState(prodY.real, prodY.imag, 2, 1);
    expect(blochQ1.a_real).toBeCloseTo(0);
    expect(blochQ1.a_imag).toBeCloseTo(0);
    expect(blochQ1.b_real).toBeCloseTo(0);
    expect(blochQ1.b_imag).toBeCloseTo(1);

    // 2. Pure 3Q subset inside 4Q aligns phase with global ket (no arbitrary Jacobi rotation)
    const ghz3Phase = runCircuit(4, [
      { gate: "H", qubits: [0] },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [1, 2] },
      { gate: "T", qubits: [0] },
    ]).state;
    const tripPhase = EntanglementMath.computeTripletDerivation(
      ghz3Phase.real,
      ghz3Phase.imag,
      4,
      0,
      1,
      2,
    );
    expect(tripPhase.pureState.real[0]).toBeCloseTo(SQRT2_INV);
    expect(tripPhase.pureState.imag[0]).toBeCloseTo(0);
    expect(tripPhase.pureState.real[7]).toBeCloseTo(0.5);
    expect(tripPhase.pureState.imag[7]).toBeCloseTo(0.5);

    // 3. EntanglementModal never snaps (1e-12, 1e-9) eigenvalues to "0" / "0 log_2(0)" / "-0"
    const prevDoc = globalThis.document;
    const els = new Map();
    const makeEl = (id = "") => {
      const el = {
        id,
        _html: "",
        textContent: "",
        scrollTop: 0,
        classList: {
          _s: new Set(),
          add(c) {
            this._s.add(c);
          },
          remove(c) {
            this._s.delete(c);
          },
          contains(c) {
            return this._s.has(c);
          },
        },
        setAttribute() {},
        addEventListener() {},
        querySelector(sel) {
          const key = sel.slice(1);
          if (!els.has(key)) {
            els.set(key, makeEl(key));
          }
          return els.get(key);
        },
        get innerHTML() {
          return this._html;
        },
        set innerHTML(v) {
          this._html = String(v);
        },
      };
      if (id) {
        els.set(id, el);
      }
      return el;
    };
    globalThis.document = {
      getElementById: (id) => els.get(id) || null,
      createElement: () => makeEl(),
      body: {
        appendChild(e) {
          if (e.id) {
            els.set(e.id, e);
          }
        },
      },
      addEventListener() {},
    };

    try {
      const micro = runCircuit(2, [
        { gate: "Ry", qubits: [0], param: "0.00003" },
        { gate: "CNOT", qubits: [0, 1] },
      ]).state;
      const modalState = {
        stateReal: Array.from(micro.real),
        stateImag: Array.from(micro.imag),
        numQubits: 2,
      };
      modalState.system = EntanglementMath.computeSystemMetrics(
        modalState.stateReal,
        modalState.stateImag,
        2,
      );
      EntanglementModal.openPair(modalState, 0, 1);
      const html = els.get("entanglement-modal-content").innerHTML;
      expect(html.includes("0\\log_2")).toBe(false);
      expect(html.includes("-0.000")).toBe(false);
      expect(html.includes("2.25\\times 10^{-10}")).toBe(true);

      // 4. Q_1 / Q_2 derivations evaluate 1 - Tr(rho^2) directly when 0 < 1 - p < 5e-4 (never "(1 - 1.000)")
      EntanglementModal.openSystem(modalState);
      const sys2Html = els.get("entanglement-modal-content").innerHTML;
      expect(sys2Html.includes("1 - 1.000")).toBe(false);
      expect(sys2Html.includes("4.50\\times 10^{-10}")).toBe(true);

      const weakGhz4 = runCircuit(4, [
        { gate: "Ry", qubits: [0], param: "0.0001" },
        { gate: "CNOT", qubits: [0, 1] },
        { gate: "CNOT", qubits: [1, 2] },
        { gate: "CNOT", qubits: [2, 3] },
      ]).state;
      const modalGhz4 = {
        stateReal: Array.from(weakGhz4.real),
        stateImag: Array.from(weakGhz4.imag),
        numQubits: 4,
      };
      modalGhz4.system = EntanglementMath.computeSystemMetrics(
        modalGhz4.stateReal,
        modalGhz4.stateImag,
        4,
      );
      EntanglementModal.openSystem(modalGhz4);
      const sys4Html = els.get("entanglement-modal-content").innerHTML;
      expect(sys4Html.includes("1 - 1.000")).toBe(false);

      // 5. Mixed 3Q Step 5 note uses accurate wording even when N_3 = 0 and I_3 = 0 (Bell x Bell)
      const bell2 = runCircuit(4, [
        { gate: "H", qubits: [0] },
        { gate: "CNOT", qubits: [0, 1] },
        { gate: "H", qubits: [2] },
        { gate: "CNOT", qubits: [2, 3] },
      ]).state;
      const modalBell2 = {
        stateReal: Array.from(bell2.real),
        stateImag: Array.from(bell2.imag),
        numQubits: 4,
      };
      modalBell2.system = EntanglementMath.computeSystemMetrics(
        modalBell2.stateReal,
        modalBell2.stateImag,
        4,
      );
      EntanglementModal.openTriplet(modalBell2, 0, 1, 2);
      const tripBell2Html = els.get("entanglement-modal-content").innerHTML;
      expect(tripBell2Html.includes("witness surviving tripartite correlations")).toBe(false);
      expect(
        tripBell2Html.includes(
          "evaluate surviving multipartite entanglement and higher-order correlations",
        ),
      ).toBe(true);
    } finally {
      globalThis.document = prevDoc;
    }
  });

  test("Matched algebraic tolerance scaling across System, Pair, and Triplet (eps_0 = 1e-7)", () => {
    // Below eps_0 (theta = 1e-8 -> eps = 5e-9 < 1e-7): 2Q System and Pair agree on SEPARABLE with zero C/N
    const sub2 = runCircuit(2, [
      { gate: "Ry", qubits: [0], param: "1e-8" },
      { gate: "CNOT", qubits: [0, 1] },
    ]).state;
    const sysSub2 = EntanglementMath.computeSystemMetrics(sub2.real, sub2.imag, 2);
    const pairSub2 = EntanglementMath.computePairDerivation(sub2.real, sub2.imag, 2, 0, 1);
    expect(sysSub2.classification).toBe("SEPARABLE");
    expect(pairSub2.classification).toBe("SEPARABLE");
    expect(pairSub2.negativity).toBe(0);
    expect(pairSub2.concurrence).toBe(0);

    // Above eps_0 (theta = 1e-6 -> eps = 5e-7 > 1e-7): 2Q System and Pair agree on PARTIALLY ENTANGLED
    const sup2 = runCircuit(2, [
      { gate: "Ry", qubits: [0], param: "1e-6" },
      { gate: "CNOT", qubits: [0, 1] },
    ]).state;
    const sysSup2 = EntanglementMath.computeSystemMetrics(sup2.real, sup2.imag, 2);
    const pairSup2 = EntanglementMath.computePairDerivation(sup2.real, sup2.imag, 2, 0, 1);
    expect(sysSup2.classification).toBe("PARTIALLY ENTANGLED");
    expect(pairSup2.classification).toBe("PARTIALLY ENTANGLED");

    // Weak 4Q GHZ (theta = 1e-4): System is ENTANGLED and all reduced pairs/triplets are CORRELATED (never SEPARABLE)
    const ghz4Weak = runCircuit(4, [
      { gate: "Ry", qubits: [0], param: "1e-4" },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [1, 2] },
      { gate: "CNOT", qubits: [2, 3] },
    ]).state;
    const sysGhz4 = EntanglementMath.computeSystemMetrics(ghz4Weak.real, ghz4Weak.imag, 4);
    const pairGhz4 = EntanglementMath.computePairDerivation(ghz4Weak.real, ghz4Weak.imag, 4, 0, 1);
    const tripGhz4 = EntanglementMath.computeTripletDerivation(
      ghz4Weak.real,
      ghz4Weak.imag,
      4,
      0,
      1,
      2,
    );
    expect(sysGhz4.classification).toBe("ENTANGLED");
    expect(pairGhz4.classification).toBe("CORRELATED");
    expect(tripGhz4.classification).toBe("CORRELATED");

    // Mixed tensor product Bell_weak(0,1) x Bell(2,3) near threshold preserves negativity sum across split eigenvalues
    const split4 = runCircuit(4, [
      { gate: "Ry", qubits: [0], param: "3e-7" },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "H", qubits: [2] },
      { gate: "CNOT", qubits: [2, 3] },
    ]).state;
    const pairSplit = EntanglementMath.computePairDerivation(split4.real, split4.imag, 4, 0, 1);
    const tripSplit = EntanglementMath.computeTripletDerivation(
      split4.real,
      split4.imag,
      4,
      0,
      1,
      2,
    );
    expect(pairSplit.classification).toBe("PARTIALLY ENTANGLED");
    expect(tripSplit.classification).toBe("BISEPARABLE");
    expect(tripSplit.nptCutCount).toBe(2);
  });

  test("Hermitian 8x8 eigendecomposition never double-counts tiny eigenvalues under LU rotations", () => {
    // Ry(2e-5) + CNOT chain + arbitrary complex LU rotations produces lambda_1 ~ 1e-10 on 3Q marginals.
    // By pure-state Schmidt symmetry, rank(rho_012) = rank(rho_3) = 2 and S(0,1,2) = S(3) to machine precision.
    const microLU = runCircuit(4, [
      { gate: "Ry", qubits: [0], param: "2e-5" },
      { gate: "CNOT", qubits: [0, 1] },
      { gate: "CNOT", qubits: [1, 2] },
      { gate: "CNOT", qubits: [2, 3] },
      { gate: "Rx", qubits: [0], param: "0.91" },
      { gate: "Rz", qubits: [0], param: "0.47" },
      { gate: "Ry", qubits: [1], param: "1.13" },
      { gate: "T", qubits: [1] },
      { gate: "Rx", qubits: [2], param: "-0.63" },
      { gate: "S", qubits: [2] },
      { gate: "Ry", qubits: [3], param: "0.82" },
    ]).state;
    const sys = EntanglementMath.computeSystemMetrics(microLU.real, microLU.imag, 4);
    const triplets = [
      [0, 1, 2, 3],
      [0, 1, 3, 2],
      [0, 2, 3, 1],
      [1, 2, 3, 0],
    ];
    for (const [a, b, c, env] of triplets) {
      const d = EntanglementMath.computeTripletDerivation(microLU.real, microLU.imag, 4, a, b, c);
      expect(d.rankABC).toBe(2);
      expect(Math.abs(d.sABC - sys.singleEntropies[env]) < 1e-14).toBe(true);
    }
  });

  return suite.report();
}

// Auto-run if executed directly via CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  runEntanglementTests();
}
