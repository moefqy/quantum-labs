// QUANTUM LABS — QECC Algebra Tests
// Validates stabilizer codes, logical operators, syndrome LUTs, and code distance.
// Run with: node tests/qecc.test.js

import { QECCMath } from "../assets/js/tools/qecc-simulator/qecc-math.js";
import { exportQeccQiskit } from "../assets/js/core/exporters/qecc-qiskit-exporter.js";
import { exportQeccCirq } from "../assets/js/core/exporters/qecc-cirq-exporter.js";
import { createTestSuite, expect } from "./helpers.js";

// Build binary symplectic { Hx, Hz } matrices from a QECC preset ID.
function buildPCM(pid) {
  const preset = QECCMath.PRESETS[pid];
  const params = new URLSearchParams(preset.query);
  const pcm = params.get("pcm");
  const type = params.get("type");
  if (pcm === "gf4") {
    const G = QECCMath.parseMatrix(decodeURIComponent(params.get("h").replace(/\+/g, " ")));
    return QECCMath.gf4ToSymplectic(G);
  }
  const hxR = QECCMath.parseMatrix(decodeURIComponent(params.get("hx").replace(/\+/g, " ")));
  if (type === "nondual-css") {
    const hzR = QECCMath.parseMatrix(decodeURIComponent(params.get("hz").replace(/\+/g, " ")));
    return QECCMath.CODE_TYPES["nondual-css"].buildPCM([hxR, hzR]);
  }
  if (type === "dual-css") {
    return QECCMath.CODE_TYPES["dual-css"].buildPCM([hxR]);
  }
  const hzR = QECCMath.parseMatrix(decodeURIComponent(params.get("hz").replace(/\+/g, " ")));
  return { Hx: hxR, Hz: hzR };
}

// Run full algebraic analysis (parameters, standard form, logicals, distance) on a QECC preset.
function fullPreset(pid) {
  const { Hx, Hz } = buildPCM(pid);
  const { N, K } = QECCMath.computeNKr(Hx, Hz);
  const sf = QECCMath.toStandardForm(Hx, Hz);
  const { X_bar, Z_bar } = QECCMath.deriveLogicals(sf.blocks, sf.r, sf.s, sf.K, sf.N, sf.colPerm);
  const H_sym = QECCMath.buildSymplectic(Hx, Hz);
  const d = QECCMath.computeDistance(H_sym, X_bar, Z_bar);
  return { N, K, d, Hx, Hz, X_bar, Z_bar, sf };
}

// Check that every symplectic row of L commutes with every stabilizer row of [Hx | Hz].
function checkCommute(L, Hx, Hz) {
  const N = Hx[0].length;
  const Lx = L.map((r) => r.slice(0, N));
  const Lz = L.map((r) => r.slice(N));
  return QECCMath.isZero(
    QECCMath.add(
      QECCMath.mul(Lx, QECCMath.transpose(Hz)),
      QECCMath.mul(Lz, QECCMath.transpose(Hx)),
    ),
  );
}

// Check that corresponding pairs (X_bar[i], Z_bar[i]) anticommute (SIP = 1).
function checkAnticommute(X_bar, Z_bar, N) {
  return X_bar.every((xRow, i) => {
    const zRow = Z_bar[i];
    let sip = 0;
    for (let j = 0; j < N; j++) {
      sip ^= (xRow[j] & zRow[j + N]) ^ (xRow[j + N] & zRow[j]);
    }
    return sip === 1;
  });
}

// Simulate describeEncoderCircuit on |0...0> using exact complex statevector arithmetic.
function simulateEncoderKet0(enc) {
  const dim = 1 << enc.n;
  const re = new Float64Array(dim);
  const im = new Float64Array(dim);
  re[0] = 1;
  const invSqrt2 = Math.SQRT1_2;

  const applyX = (q) => {
    const bit = 1 << (enc.n - 1 - q);
    for (let i = 0; i < dim; i++) {
      if ((i & bit) === 0) {
        const j = i | bit;
        [re[i], re[j]] = [re[j], re[i]];
        [im[i], im[j]] = [im[j], im[i]];
      }
    }
  };
  const applyH = (q) => {
    const bit = 1 << (enc.n - 1 - q);
    for (let i = 0; i < dim; i++) {
      if ((i & bit) === 0) {
        const j = i | bit;
        const r0 = re[i];
        const i0 = im[i];
        const r1 = re[j];
        const i1 = im[j];
        re[i] = (r0 + r1) * invSqrt2;
        im[i] = (i0 + i1) * invSqrt2;
        re[j] = (r0 - r1) * invSqrt2;
        im[j] = (i0 - i1) * invSqrt2;
      }
    }
  };
  const applyS = (q) => {
    const bit = 1 << (enc.n - 1 - q);
    for (let i = 0; i < dim; i++) {
      if (i & bit) {
        const r = re[i];
        const k = im[i];
        re[i] = -k;
        im[i] = r;
      }
    }
  };
  const applyCtrlPauli = (c, t, pauli) => {
    const cBit = 1 << (enc.n - 1 - c);
    const tBit = 1 << (enc.n - 1 - t);
    for (let i = 0; i < dim; i++) {
      if ((i & cBit) === 0) continue;
      if (pauli === "Z") {
        if (i & tBit) {
          re[i] = -re[i];
          im[i] = -im[i];
        }
      } else if ((i & tBit) === 0) {
        const j = i | tBit;
        const r0 = re[i];
        const i0 = im[i];
        const r1 = re[j];
        const i1 = im[j];
        if (pauli === "X") {
          re[i] = r1;
          im[i] = i1;
          re[j] = r0;
          im[j] = i0;
        } else {
          // Y|0> = i|1>, Y|1> = -i|0>
          re[i] = i1;
          im[i] = -r1;
          re[j] = -i0;
          im[j] = r0;
        }
      }
    }
  };

  for (const step of enc.steps) {
    if (step.type === "X") applyX(step.qubit);
    else if (step.type === "H") applyH(step.qubit);
    else if (step.type === "S") applyS(step.qubit);
    else if (step.type === "MULTI_CTRL") {
      for (const tgt of step.targets) applyCtrlPauli(step.control, tgt.qubit, tgt.pauli);
    }
  }
  return { re, im };
}

// Compute exact <psi|P|psi> expectation for a Hermitian Pauli row (hxRow, hzRow).
function pauliExpectation({ re, im }, hxRow, hzRow) {
  const n = hxRow.length;
  const dim = 1 << n;
  let acc = 0;
  for (let i = 0; i < dim; i++) {
    let j = i;
    let pRe = 1;
    let pIm = 0;
    for (let q = 0; q < n; q++) {
      const x = hxRow[q];
      const z = hzRow[q];
      const bit = (i >> (n - 1 - q)) & 1;
      if (x && z) {
        j ^= 1 << (n - 1 - q);
        const nr = bit ? pIm : -pIm;
        const ni = bit ? -pRe : pRe;
        pRe = nr;
        pIm = ni;
      } else if (x) {
        j ^= 1 << (n - 1 - q);
      } else if (z && bit) {
        pRe = -pRe;
        pIm = -pIm;
      }
    }
    const br = pRe * re[i] - pIm * im[i];
    const bi = pRe * im[i] + pIm * re[i];
    acc += re[j] * br + im[j] * bi;
  }
  return acc;
}

// Run all QECC algebra, encoder, and exporter unit tests.
export function runQECCTests() {
  const suite = createTestSuite("QECC Tests");
  const { test } = suite;

  console.log("\n§ QECC Preset Codes & Parameters");

  const expectedCodes = {
    "5-1-3-perfect": { N: 5, K: 1, d: 3 },
    "7-1-3-steane": { N: 7, K: 1, d: 3 },
    "9-1-3-shor": { N: 9, K: 1, d: 3 },
    "3-1-1-bitflip": { N: 3, K: 1, d: 1 },
  };

  for (const [pid, { N, K, d }] of Object.entries(expectedCodes)) {
    const r = fullPreset(pid);
    test("[[" + N + "," + K + "," + d + "]]: N=" + N, () => expect(r.N).toBe(N));
    test("[[" + N + "," + K + "," + d + "]]: K=" + K, () => expect(r.K).toBe(K));
    test("[[" + N + "," + K + "," + d + "]]: d=" + d + " (computeDistance)", () => expect(r.d).toBe(d));
  }

  console.log("\n§ QECC Logical Operators Commutativity");

  for (const pid of ["5-1-3-perfect", "7-1-3-steane", "9-1-3-shor"]) {
    const { Hx, Hz, X_bar, Z_bar, sf } = fullPreset(pid);
    test(pid + ": X̄ commutes with all stabilizers", () => {
      if (!checkCommute(X_bar, Hx, Hz)) {
        throw new Error("SIP≠0");
      }
    });
    test(pid + ": Z̄ commutes with all stabilizers", () => {
      if (!checkCommute(Z_bar, Hx, Hz)) {
        throw new Error("SIP≠0");
      }
    });
    test(pid + ": X̄ and Z̄ anticommute (SIP=1)", () => {
      if (!checkAnticommute(X_bar, Z_bar, sf.N)) {
        throw new Error("Anticommutation failed");
      }
    });
  }

  console.log("\n§ QECC Syndrome LUT Correctness");

  test("Steane: no-error syndrome = 000000", () => {
    const { Hx, Hz } = buildPCM("7-1-3-steane");
    const { lut } = QECCMath.buildSyndromeLUT(Hx, Hz);
    const noErr = lut.find((e) => /^I+$/.test(e.label));
    if (!noErr || noErr.syndromeStr !== "000000") {
      throw new Error("Got " + noErr?.syndromeStr);
    }
  });

  test("Steane: all single-qubit errors have non-zero syndrome", () => {
    const { Hx, Hz } = buildPCM("7-1-3-steane");
    const { lut } = QECCMath.buildSyndromeLUT(Hx, Hz);
    for (const e of lut) {
      if (/^I+$/.test(e.label)) continue;
      if (e.syndromeStr === "000000") {
        throw new Error("Error " + e.label + " maps to zero syndrome");
      }
    }
  });

  test("Steane: no degenerate syndromes", () => {
    const { Hx, Hz } = buildPCM("7-1-3-steane");
    const { hasDegeneracy } = QECCMath.buildSyndromeLUT(Hx, Hz);
    if (hasDegeneracy) {
      throw new Error("Unexpectedly degenerate");
    }
  });

  test("[[5,1,3]]: no degenerate syndromes", () => {
    const { Hx, Hz } = buildPCM("5-1-3-perfect");
    const { hasDegeneracy } = QECCMath.buildSyndromeLUT(Hx, Hz);
    if (hasDegeneracy) {
      throw new Error("Unexpectedly degenerate");
    }
  });

  console.log("\n§ gf4ToSymplectic Edge Cases");

  test("All-I(0): Hx=zeros, Hz=zeros", () => {
    const { Hx, Hz } = QECCMath.gf4ToSymplectic([[0, 0, 0]]);
    expect(Hx[0]).toEqual([0, 0, 0]);
    expect(Hz[0]).toEqual([0, 0, 0]);
  });

  test("All-X(1): Hx=ones, Hz=zeros", () => {
    const { Hx, Hz } = QECCMath.gf4ToSymplectic([[1, 1, 1]]);
    expect(Hx[0]).toEqual([1, 1, 1]);
    expect(Hz[0]).toEqual([0, 0, 0]);
  });

  test("All-Z(2): Hx=zeros, Hz=ones", () => {
    const { Hx, Hz } = QECCMath.gf4ToSymplectic([[2, 2, 2]]);
    expect(Hx[0]).toEqual([0, 0, 0]);
    expect(Hz[0]).toEqual([1, 1, 1]);
  });

  test("All-Y(3): Hx=ones, Hz=ones", () => {
    const { Hx, Hz } = QECCMath.gf4ToSymplectic([[3, 3, 3]]);
    expect(Hx[0]).toEqual([1, 1, 1]);
    expect(Hz[0]).toEqual([1, 1, 1]);
  });

  test("Mixed [0,1,2,3]", () => {
    const { Hx, Hz } = QECCMath.gf4ToSymplectic([[0, 1, 2, 3]]);
    expect(Hx[0]).toEqual([0, 1, 0, 1]);
    expect(Hz[0]).toEqual([0, 0, 1, 1]);
  });

  test("Single-cell [[0]]", () => {
    const { Hx, Hz } = QECCMath.gf4ToSymplectic([[0]]);
    expect(Hx[0]).toEqual([0]);
    expect(Hz[0]).toEqual([0]);
  });

  test("Multi-row: rows converted independently", () => {
    const { Hx, Hz } = QECCMath.gf4ToSymplectic([
      [1, 0],
      [0, 2],
    ]);
    expect(Hx[0]).toEqual([1, 0]);
    expect(Hz[0]).toEqual([0, 0]);
    expect(Hx[1]).toEqual([0, 0]);
    expect(Hz[1]).toEqual([0, 1]);
  });

  test("[[5,1,3]] GF(4) conversion passes SIP check", () => {
    const params = new URLSearchParams(QECCMath.PRESETS["5-1-3-perfect"].query);
    const G = QECCMath.parseMatrix(decodeURIComponent(params.get("h").replace(/\+/g, " ")));
    const { Hx, Hz } = QECCMath.gf4ToSymplectic(G);
    if (!QECCMath.checkSIP(Hx, Hz)) {
      throw new Error("SIP check failed");
    }
  });

  console.log("\n§ QECC Signed Standard Form & Encoder Verification");

  test("pauliMulPhase: XX · YY = -ZZ (phase = 2)", () => {
    expect(QECCMath.pauliMulPhase([1, 1], [0, 0], [1, 1], [1, 1])).toBe(2);
    expect(QECCMath.pauliMulPhase([1], [0], [1], [1])).toBe(1);
    expect(QECCMath.pauliMulPhase([1], [1], [1], [0])).toBe(3);
  });

  test("Presets have all-zero standard-form signs (no extra X gates)", () => {
    for (const pid of Object.keys(expectedCodes)) {
      const { sf } = fullPreset(pid);
      if (sf.xSigns.some((s) => s !== 0) || sf.zSigns.some((s) => s !== 0)) {
        throw new Error(pid + " unexpectedly had non-zero signs");
      }
    }
  });

  test("{XX, YY} encoder prepares exact +1 eigenstate of both XX and YY", () => {
    const Hx = [[1, 1], [1, 1]];
    const Hz = [[0, 0], [1, 1]];
    const sf = QECCMath.toStandardForm(Hx, Hz);
    expect(sf.zSigns).toEqual([1]);
    const enc = QECCMath.describeEncoderCircuit(2, 0, sf.r, sf.s, sf.blocks.E2, sf.hx_st, sf.hz_st, sf.colPerm, sf.xSigns, sf.zSigns);
    const sv = simulateEncoderKet0(enc);
    for (let i = 0; i < Hx.length; i++) {
      expect(pauliExpectation(sv, Hx[i], Hz[i])).toBeCloseTo(1, 9);
    }
  });

  test("S-twisted [[5,1,3]] encoder prepares exact +1 eigenstate of all 4 original stabilizers", () => {
    const p5x = [[1, 0, 0, 1, 0], [0, 1, 0, 0, 1], [1, 0, 1, 0, 0], [0, 1, 0, 1, 0]];
    const p5z = [[0, 1, 1, 0, 0], [0, 0, 1, 1, 0], [0, 0, 0, 1, 1], [1, 0, 0, 0, 1]];
    const Hx = p5x;
    const Hz = p5z.map((row, i) => row.map((v, j) => (j < 3 ? v ^ p5x[i][j] : v)));
    const sf = QECCMath.toStandardForm(Hx, Hz);
    const enc = QECCMath.describeEncoderCircuit(5, 1, sf.r, sf.s, sf.blocks.E2, sf.hx_st, sf.hz_st, sf.colPerm, sf.xSigns, sf.zSigns);
    const sv = simulateEncoderKet0(enc);
    for (let i = 0; i < Hx.length; i++) {
      expect(pauliExpectation(sv, Hx[i], Hz[i])).toBeCloseTo(1, 9);
    }
  });

  console.log("\n§ QECC Degeneracy, Fast-Path Distance & Exporter Regression Tests");

  test("[[9,1,3]] Shor code: degenerate yet 100% single-error correctable (Knill-Laflamme)", () => {
    const { Hx, Hz } = buildPCM("9-1-3-shor");
    const { lut, hasDegeneracy } = QECCMath.buildSyndromeLUT(Hx, Hz);
    expect(hasDegeneracy).toBe(true);
    expect(QECCMath.checkSingleErrorCorrection(lut, hasDegeneracy)).toBe(true);
  });

  test("[[4,2,2]] error-detecting code: d=2, not single-error correctable", () => {
    const Hx = [[1, 1, 1, 1], [0, 0, 0, 0]];
    const Hz = [[0, 0, 0, 0], [1, 1, 1, 1]];
    const sf = QECCMath.toStandardForm(Hx, Hz);
    const { X_bar, Z_bar } = QECCMath.deriveLogicals(sf.blocks, sf.r, sf.s, sf.K, sf.N, sf.colPerm);
    const d = QECCMath.computeDistance(QECCMath.buildSymplectic(Hx, Hz), X_bar, Z_bar);
    const { lut, hasDegeneracy } = QECCMath.buildSyndromeLUT(Hx, Hz);
    expect(d).toBe(2);
    expect(QECCMath.checkSingleErrorCorrection(lut, hasDegeneracy)).toBe(false);
    expect(lut.some((e) => e.status === "uncorrectable")).toBe(true);
  });

  test("Fast Path 2 computeDistance: [[15,7,3]] Hamming CSS (2K+r=22) and [[16,14,2]] CSS", () => {
    const H15 = Array.from({ length: 4 }, (_, b) =>
      Array.from({ length: 15 }, (_, c) => ((c + 1) >> b) & 1),
    );
    const { Hx: hx15, Hz: hz15 } = QECCMath.CODE_TYPES["dual-css"].buildPCM([H15]);
    const sf15 = QECCMath.toStandardForm(hx15, hz15);
    const log15 = QECCMath.deriveLogicals(sf15.blocks, sf15.r, sf15.s, sf15.K, sf15.N, sf15.colPerm);
    expect(QECCMath.computeDistance(QECCMath.buildSymplectic(hx15, hz15), log15.X_bar, log15.Z_bar)).toBe(3);

    const hx16 = [new Array(16).fill(1), new Array(16).fill(0)];
    const hz16 = [new Array(16).fill(0), new Array(16).fill(1)];
    const sf16 = QECCMath.toStandardForm(hx16, hz16);
    const log16 = QECCMath.deriveLogicals(sf16.blocks, sf16.r, sf16.s, sf16.K, sf16.N, sf16.colPerm);
    expect(QECCMath.computeDistance(QECCMath.buildSymplectic(hx16, hz16), log16.X_bar, log16.Z_bar)).toBe(2);
  });

  test("Qiskit and Cirq exporters track Pauli signs and use m = H.rows for redundant stabilizers", () => {
    const { Hx, Hz } = buildPCM("5-1-3-perfect");
    const redHx = [...Hx, Hx[0].map((v, j) => v ^ Hx[1][j])];
    const redHz = [...Hz, Hz[0].map((v, j) => v ^ Hz[1][j])];
    const sf = QECCMath.toStandardForm(redHx, redHz);
    const log = QECCMath.deriveLogicals(sf.blocks, sf.r, sf.s, sf.K, sf.N, sf.colPerm);
    const payload = {
      n: 5,
      k: 1,
      r: 4,
      r_sf: sf.r,
      Hx: redHx,
      Hz: redHz,
      permHx: redHx,
      permHz: redHz,
      isPermuted: false,
      colPerm: sf.colPerm,
      xBar: log.X_bar,
      zBar: log.Z_bar,
      xBarSt: log.X_bar_st,
      zBarSt: log.Z_bar_st,
    };
    const qiskit = exportQeccQiskit(payload);
    const cirq = exportQeccCirq(payload);
    for (const [name, code] of [["Qiskit", qiskit], ["Cirq", cirq]]) {
      if (!code.includes("def pauli_mul_phase(") || !code.includes("m_stabs = H.rows") || !code.includes("H_signs")) {
        throw new Error(name + " exporter missing signed standard form or H.rows support");
      }
    }
  });

  return suite.report();
}

// Auto-run if executed directly via CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  runQECCTests();
}
