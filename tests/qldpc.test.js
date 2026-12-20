// QUANTUM LABS — qLDPC Algebra & Decoder Tests
// Validates HGP, Bivariate Bicycle, Custom Sparse CSS constructions, parsers, and decoders.
// Run with: node tests/qldpc.test.js

import { QLDPCMath } from "../assets/js/tools/qldpc-simulator/qldpc-math.js";
import { QLDPCDecoder } from "../assets/js/tools/qldpc-simulator/qldpc-decoder.js";
import { QLDPCBlockModal } from "../assets/js/tools/qldpc-simulator/qldpc-block-modal.js";
import { createTestSuite, expect } from "./helpers.js";

// Build a preset code object by preset ID for test assertions.
function buildPreset(id) {
  const p = QLDPCMath.PRESETS[id];
  if (p.family === "hgp") {
    return QLDPCMath.buildHGP(
      QLDPCMath.parseBinaryMatrix(p.h1),
      QLDPCMath.parseBinaryMatrix(p.h2),
    );
  }
  return QLDPCMath.buildBB(
    p.l,
    p.m,
    p.a,
    p.b,
    QLDPCMath.parsePolynomial(p.a),
    QLDPCMath.parsePolynomial(p.b),
  );
}

// Compute Euclidean distance on a code grid respecting periodic torus boundaries.
function toricDist(code, a, b) {
  let dx = Math.abs(a.gx - b.gx);
  let dy = Math.abs(a.gy - b.gy);
  if (code.periodicX && dx > code.gridW / 2) dx = code.gridW - dx;
  if (code.periodicY && dy > code.gridH / 2) dy = code.gridH - dy;
  return Math.hypot(dx, dy);
}

// Assert that every X- and Z-check of a BB code has 4 local and 2 long-range couplers.
function assertBBToricCouplers(code) {
  const checkGroups = [
    [code.xSup, code.xCoords],
    [code.zSup, code.zCoords],
  ];
  for (const [sups, coords] of checkGroups) {
    for (let r = 0; r < sups.length; r++) {
      let local = 0;
      let nonlocal = 0;
      for (const q of sups[r]) {
        if (toricDist(code, coords[r], code.dataCoords[q]) <= code.localThreshold) local++;
        else nonlocal++;
      }
      expect(local).toBe(4);
      expect(nonlocal).toBe(2);
    }
  }
}

// Run all qLDPC math and decoder unit tests.
export function runQLDPCTests() {
  const suite = createTestSuite("qLDPC Tests");
  const { test } = suite;

  console.log("\n§ qLDPC Hypergraph Product (HGP) Presets");

  const expectedHGP = {
    "hgp-13-surface": { n: 13, k: 1, d: 3 },
    "hgp-18-toric":   { n: 18, k: 2, d: 3 },
    "hgp-27-hamrep":  { n: 27, k: 4, d: 3 },
    "hgp-58-hamham":  { n: 58, k: 16, d: 3 },
  };

  for (const [id, exp] of Object.entries(expectedHGP)) {
    const code = buildPreset(id);
    test(`${id}: exact [[${exp.n},${exp.k},${exp.d}]] & CSS orthogonal`, () => {
      expect(code.n).toBe(exp.n);
      expect(code.k).toBe(exp.k);
      expect(code.d).toBe(exp.d);
      expect(code.ortho).toBe(true);
      expect(code.xLogicals.length).toBe(exp.k);
      expect(code.zLogicals.length).toBe(exp.k);
    });
  }

  console.log("\n§ qLDPC Bivariate Bicycle (BB) Presets");

  const expectedBB = {
    "bb-18-tiny":   { n: 18, k: 4, d: 4, dExact: true, dX: 4, dZ: 4, lb: 4, wc: 6 },
    "bb-72-ibm":    { n: 72, k: 12, d: 6, dExact: true, dX: 6, dZ: 6, lb: 6, wc: 6 },
    "bb-90-ibm":    { n: 90, k: 8, d: "≤10", dExact: false, dX: 10, dZ: 10, lb: 6, wc: 6 },
    "bb-108-ibm":   { n: 108, k: 8, d: "≤10", dExact: false, dX: 10, dZ: 10, lb: 6, wc: 6 },
    "bb-144-gross": { n: 144, k: 12, d: "≤12", dExact: false, dX: 12, dZ: 12, lb: 6, wc: 6 },
  };

  for (const [id, exp] of Object.entries(expectedBB)) {
    const code = buildPreset(id);
    test(`${id}: dynamic [[${exp.n},${exp.k},${exp.d}]], wt-${exp.wc}, CSS valid`, () => {
      expect(code.n).toBe(exp.n);
      expect(code.k).toBe(exp.k);
      expect(code.d).toBe(exp.d);
      expect(code.dExact).toBe(exp.dExact);
      expect(code.dX).toBe(exp.dX);
      expect(code.dZ).toBe(exp.dZ);
      expect(code.dLowerBound).toBe(exp.lb);
      expect(code.wc).toBe(exp.wc);
      expect(code.ortho).toBe(true);
      expect(code.xLogicals.length).toBe(exp.k);
      expect(code.zLogicals.length).toBe(exp.k);
    });
  }

  test("No hardcoded preset dKnown shortcuts remain and builders ignore extra override arguments", () => {
    for (const [id, p] of Object.entries(QLDPCMath.PRESETS)) {
      expect("dKnown" in p, `${id} should not contain hardcoded dKnown: `).toBe(false);
    }
    const hgp = QLDPCMath.buildHGP([[1, 1, 0], [0, 1, 1]], [[1, 1, 0], [0, 1, 1]], 99);
    expect(hgp.d).toBe(3);
    const bb = QLDPCMath.buildBB(
      3, 3, "1 + x + y^2", "1 + y + x^2",
      QLDPCMath.parsePolynomial("1 + x + y^2"),
      QLDPCMath.parsePolynomial("1 + y + x^2"),
      99,
    );
    expect(bb.d).toBe(4);
  });

  test("MAX_QUBITS cap equals 144 (Gross Code ceiling)", () => {
    expect(QLDPCMath.MAX_QUBITS).toBe(144);
  });

  console.log("\n§ qLDPC Parsers & Custom Sparse CSS");

  test("parseBinaryMatrix rejects invalid tokens and ragged rows", () => {
    expect(QLDPCMath.parseBinaryMatrix("1 0 1\n0 1 0")).toEqual([[1, 0, 1], [0, 1, 0]]);
    expect(QLDPCMath.parseBinaryMatrix("1abc 0\n0 1")).toBe(null);
    expect(QLDPCMath.parseBinaryMatrix("2 0\n0 1")).toBe(null);
    expect(QLDPCMath.parseBinaryMatrix("1 0\n0 1 1")).toBe(null);
  });

  test("parsePolynomial parses carets, unicode superscripts, and rejects garbage", () => {
    expect(QLDPCMath.parsePolynomial("x^3 + y + y^2")).toEqual([[3, 0], [0, 1], [0, 2]]);
    expect(QLDPCMath.parsePolynomial("1 + x + y²")).toEqual([[0, 0], [1, 0], [0, 2]]);
    expect(QLDPCMath.parsePolynomial("1 + x*y")).toEqual([[0, 0], [1, 1]]);
    expect(QLDPCMath.parsePolynomial("x + ")).toBe(null);
    expect(QLDPCMath.parsePolynomial("z^2 + 1")).toBe(null);
  });

  test("Negative-exponent polynomials parse, format, reduce mod (l,m), and match transpose Gross/BB-72 distances", () => {
    const aNeg = QLDPCMath.parsePolynomial("x^-3 + y^-1 + y^-2");
    const bNeg = QLDPCMath.parsePolynomial("y^-3 + x^-1 + x^-2");
    expect(aNeg).toEqual([[-3, 0], [0, -1], [0, -2]]);
    expect(bNeg).toEqual([[0, -3], [-1, 0], [-2, 0]]);
    expect(QLDPCMath.parsePolynomial("x⁻³ + y⁻¹ + y⁻²")).toEqual([[-3, 0], [0, -1], [0, -2]]);
    expect(QLDPCMath.parsePolynomial("y⁻³ + x⁻¹ + x⁻²")).toEqual([[0, -3], [-1, 0], [-2, 0]]);
    expect(QLDPCMath.parsePolynomial("x^-12*y^-2 + 1")).toEqual([[-12, -2], [0, 0]]);
    expect(QLDPCMath.parsePolynomial("x⁻¹²y⁻² + 1")).toEqual([[-12, -2], [0, 0]]);
    expect(QLDPCMath.parsePolynomial("y^-2 * x^-12 + x^-3 y^-1")).toEqual([[-12, -2], [-3, -1]]);
    expect(QLDPCMath.parsePolynomial("x^−3 + y^−1")).toEqual([[-3, 0], [0, -1]]);
    expect(QLDPCMath.parsePolynomial("x\u00A0+\u00A0y^-2")).toEqual([[1, 0], [0, -2]]);
    expect(QLDPCMath.parsePolynomial("x ⁻³ + y ⁻¹")).toEqual([[-3, 0], [0, -1]]);
    expect(Object.is(QLDPCMath.parsePolynomial("x^-0")[0][0], 0)).toBe(true);

    // Reject bare minus, malformed exponents, subtraction, substring-spliced tokens, stray '*', and overflow
    for (const bad of [
      "-", "-x", "x - y", "x^-", "x--1", "x^--1", "x-1", "x^- 3",
      "x⁻", "⁻", "x⁻⁻³", "x³⁻²", "x^⁻³", "x^-3^-1", "x^-3.5", "x^-999999999999999999999",
      "y^x3", "y^x-3", "y^-x3", "y^1x2", "y^-1x2", "y^2x3", "y^1*x*2",
      "*x", "x*", "x**y", "x^*3", "x^-*3", "x^1*2", "x*+y",
    ]) {
      expect(QLDPCMath.parsePolynomial(bad), `bad='${bad}': `).toBe(null);
    }

    // Reduction modulo (l, m) including GF(2) cancellation between negative and positive congruent shifts
    expect(QLDPCMath.reducePolynomialTerms(aNeg, 12, 6)).toEqual([[9, 0], [0, 5], [0, 4]]);
    expect(QLDPCMath.reducePolynomialTerms(bNeg, 12, 6)).toEqual([[0, 3], [11, 0], [10, 0]]);
    expect(QLDPCMath.reducePolynomialTerms(QLDPCMath.parsePolynomial("x^-15 + x^9 + y^-7"), 12, 6)).toEqual([[0, 5]]);

    // KaTeX formatting wraps negative exponents in braces for ASCII, unicode minus, and unicode superscripts
    expect(QLDPCBlockModal.formatPolynomialTex("x^-3 + y^-1 + y^-2")).toBe("x^{-3} + y^{-1} + y^{-2}");
    expect(QLDPCBlockModal.formatPolynomialTex("x⁻³ + y⁻¹ + y⁻²")).toBe("x^{-3} + y^{-1} + y^{-2}");
    expect(QLDPCBlockModal.formatPolynomialTex("x ⁻³ + y ⁻¹")).toBe("x^{-3} + y^{-1}");
    expect(QLDPCBlockModal.formatPolynomialTex("x^−3 + y^−1")).toBe("x^{-3} + y^{-1}");
    expect(QLDPCBlockModal.formatPolynomialTex("x⁻¹² * y⁻² + 1")).toBe("x^{-12}y^{-2} + 1");
    expect(QLDPCBlockModal.formatPolynomialTex("x ^ -3 + y ^ 2")).toBe("x^{-3} + y^{2}");
    expect(QLDPCBlockModal.formatPolynomialTex("x^-3   y^-1 + 1")).toBe("x^{-3} y^{-1} + 1");
    expect(QLDPCBlockModal.formatPolynomialTex("x^-0 + y^0")).toBe("x^{0} + y^{0}");

    // Transpose Gross Code A^T = x^-3 + y^-1 + y^-2, B^T = y^-3 + x^-1 + x^-2 dynamically discovers d <= 12 (lb 6)
    const grossT = QLDPCMath.buildBB(12, 6, "x^-3 + y^-1 + y^-2", "y^-3 + x^-1 + x^-2", aNeg, bNeg);
    expect(grossT.n).toBe(144);
    expect(grossT.k).toBe(12);
    expect(grossT.d).toBe("≤12");
    expect(grossT.dX).toBe(12);
    expect(grossT.dZ).toBe(12);
    expect(grossT.dLowerBound).toBe(6);
    expect(grossT.dExact).toBe(false);
    expect(grossT.wc).toBe(6);
    expect(grossT.ortho).toBe(true);
    expect(grossT.meta.hasToricLayout).toBe(true);
    assertBBToricCouplers(grossT);

    // Transpose BB-72 Code using unicode superscript minus dynamically certifies exact [[72, 12, 6]]
    const bb72T = QLDPCMath.buildBB(
      6,
      6,
      "x⁻³ + y⁻¹ + y⁻²",
      "y⁻³ + x⁻¹ + x⁻²",
      QLDPCMath.parsePolynomial("x⁻³ + y⁻¹ + y⁻²"),
      QLDPCMath.parsePolynomial("y⁻³ + x⁻¹ + x⁻²"),
    );
    expect(bb72T.n).toBe(72);
    expect(bb72T.k).toBe(12);
    expect(bb72T.d).toBe(6);
    expect(bb72T.dX).toBe(6);
    expect(bb72T.dZ).toBe(6);
    expect(bb72T.dExact).toBe(true);
    expect(bb72T.wc).toBe(6);
    expect(bb72T.ortho).toBe(true);
    expect(bb72T.meta.hasToricLayout).toBe(true);
    assertBBToricCouplers(bb72T);
  });

  test("Custom Sparse CSS accepts Steane [[7,1,3]] and flags non-commuting matrices", () => {
    const steaneH = [
      [1, 0, 0, 1, 0, 1, 1],
      [0, 1, 0, 1, 1, 0, 1],
      [0, 0, 1, 0, 1, 1, 1],
    ];
    const steane = QLDPCMath.buildCustomCSS(steaneH, steaneH);
    expect(steane.ortho).toBe(true);
    expect(steane.n).toBe(7);
    expect(steane.k).toBe(1);

    const bad = QLDPCMath.buildCustomCSS([[1, 0, 0]], [[1, 1, 0]]);
    expect(bad.ortho).toBe(false);
  });

  console.log("\n§ qLDPC Algebra, Distance & Toric Layout");

  test("Logical operators form canonical anticommuting pairs (X_i · Z_j = δ_ij) across all 9 presets", () => {
    for (const id of Object.keys(QLDPCMath.PRESETS)) {
      const code = buildPreset(id);
      expect(code.xLogicals.length).toBe(code.k);
      expect(code.zLogicals.length).toBe(code.k);
      for (let i = 0; i < code.k; i++) {
        const synZ = QLDPCDecoder.computeSyndrome(code.zSup, code.xLogicals[i]);
        const synX = QLDPCDecoder.computeSyndrome(code.xSup, code.zLogicals[i]);
        expect(synZ.every((v) => v === 0)).toBe(true);
        expect(synX.every((v) => v === 0)).toBe(true);
        expect(QLDPCMath.inRowSpace(code.xLogicals[i], code.rxObj)).toBe(false);
        expect(QLDPCMath.inRowSpace(code.zLogicals[i], code.rzObj)).toBe(false);
        for (let j = 0; j < code.k; j++) {
          let dot = 0;
          for (let q = 0; q < code.n; q++) dot ^= code.xLogicals[i][q] & code.zLogicals[j][q];
          expect(dot).toBe(i === j ? 1 : 0);
        }
      }
    }
  });

  test("HGP Tillich-Zemor distance handles asymmetric transpose sectors and K=0", () => {
    // k1=1, k1T=0, k2=1, k2T=1 (with d2T=1 due to zero row): K = 1*1 + 0*1 = 1, exact d = 3 (not 1)
    const hgpAsym = QLDPCMath.buildHGP(
      [[1, 1, 0], [0, 1, 1]],
      [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
    );
    expect(hgpAsym.k).toBe(1);
    expect(hgpAsym.d).toBe(3);
    expect(hgpAsym.dExact).toBe(true);

    // k1=1, k1T=0, k2=0, k2T=1: K = 0 -> no logical distance
    const hgpZero = QLDPCMath.buildHGP(
      [[1, 1, 0], [0, 1, 1]],
      [[1, 0], [0, 1], [1, 1]],
    );
    expect(hgpZero.k).toBe(0);
    expect(hgpZero.d).toBe("—");
    expect(hgpZero.dExact).toBe(false);
  });

  test("Small Custom CSS codes compute exact distance (Steane [[7,1,3]], Shor [[9,1,3]])", () => {
    const steaneH = [
      [1, 0, 0, 1, 0, 1, 1],
      [0, 1, 0, 1, 1, 0, 1],
      [0, 0, 1, 0, 1, 1, 1],
    ];
    const steane = QLDPCMath.buildCustomCSS(steaneH, steaneH);
    expect(steane.d).toBe(3);
    expect(steane.dExact).toBe(true);

    const shorHx = [
      [1, 1, 1, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 1, 1, 1],
    ];
    const shorHz = [
      [1, 1, 0, 0, 0, 0, 0, 0, 0],
      [0, 1, 1, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 1, 1, 0, 0, 0, 0],
      [0, 0, 0, 0, 1, 1, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 1, 1, 0],
      [0, 0, 0, 0, 0, 0, 0, 1, 1],
    ];
    const shor = QLDPCMath.buildCustomCSS(shorHx, shorHz);
    expect(shor.n).toBe(9);
    expect(shor.k).toBe(1);
    expect(shor.d).toBe(3);
    expect(shor.dExact).toBe(true);
  });

  test("BB polynomial reduction mod 2 and ring-automorphism isomorphisms dynamically preserve Gross bounds", () => {
    // Duplicate monomial x^5 + x^5 cancels mod 2; swapped & monomial-shifted Gross code
    const aTerms = QLDPCMath.parsePolynomial("x^5 + x^5 + y^4 + x*y + x^2*y");
    const bTerms = QLDPCMath.parsePolynomial("x^4 + x*y + x*y^2");
    const isoGross = QLDPCMath.buildBB(12, 6, "y^4 + x*y + x^2*y", "x^4 + x*y + x*y^2", aTerms, bTerms);
    expect(isoGross.n).toBe(144);
    expect(isoGross.k).toBe(12);
    expect(isoGross.d).toBe("≤12");
    expect(isoGross.dX).toBe(12);
    expect(isoGross.dZ).toBe(12);
    expect(isoGross.dLowerBound).toBe(6);
    expect(isoGross.dExact).toBe(false);

    // Axis-swapped (l, m) = (6, 12) with x <-> y
    const swapGross = QLDPCMath.buildBB(
      6,
      12,
      "y^3 + x + x^2",
      "x^3 + y + y^2",
      QLDPCMath.parsePolynomial("y^3 + x + x^2"),
      QLDPCMath.parsePolynomial("x^3 + y + y^2"),
    );
    expect(swapGross.n).toBe(144);
    expect(swapGross.k).toBe(12);
    expect(swapGross.d).toBe("≤12");
    expect(swapGross.dX).toBe(12);
    expect(swapGross.dZ).toBe(12);
    expect(swapGross.dLowerBound).toBe(6);
    expect(swapGross.dExact).toBe(false);

    // Simultaneous inversion (x, y) -> (x^-1, y^-1) on Gross code: A^T = x^9 + y^5 + y^4, B^T = y^3 + x^11 + x^10
    const invGross = QLDPCMath.buildBB(
      12,
      6,
      "x^9 + y^5 + y^4",
      "y^3 + x^11 + x^10",
      QLDPCMath.parsePolynomial("x^9 + y^5 + y^4"),
      QLDPCMath.parsePolynomial("y^3 + x^11 + x^10"),
    );
    expect(invGross.n).toBe(144);
    expect(invGross.k).toBe(12);
    expect(invGross.d).toBe("≤12");
    expect(invGross.dX).toBe(12);
    expect(invGross.dZ).toBe(12);
    expect(invGross.dLowerBound).toBe(6);
    expect(invGross.dExact).toBe(false);

    // Zero-polynomial BB code (A = x+x, B = y+y) has exact d = 1 (never impossible "≤1")
    const zeroBB = QLDPCMath.buildBB(3, 3, "x + x", "y + y", [[1, 0], [1, 0]], [[0, 1], [0, 1]]);
    expect(zeroBB.n).toBe(18);
    expect(zeroBB.k).toBe(18);
    expect(zeroBB.d).toBe(1);
    expect(zeroBB.dExact).toBe(true);
  });

  test("Dynamic distance solver certifies non-preset BB and large Custom CSS codes and modal formats bounds honestly", () => {
    // Non-preset (4,2) weight-6 BB code [[72, 2, 6]]: dynamically proven exact d = 6, NOT a (3,3) depth-7 schedule
    const bb42 = QLDPCMath.buildBB(
      6,
      6,
      "x^3 + y + y^2 + y^3",
      "y^3 + x",
      QLDPCMath.parsePolynomial("x^3 + y + y^2 + y^3"),
      QLDPCMath.parsePolynomial("y^3 + x"),
    );
    expect(bb42.n).toBe(72);
    expect(bb42.k).toBe(2);
    expect(bb42.wcX).toBe(6);
    expect(bb42.wcZ).toBe(6);
    expect(bb42.d).toBe(6);
    expect(bb42.dExact).toBe(true);
    expect(QLDPCBlockModal.hasBalancedBBDepth7Schedule(bb42)).toBe(false);
    expect(QLDPCBlockModal.hasBalancedBBDepth7Schedule(buildPreset("bb-144-gross"))).toBe(true);

    // Direct sum of 4 Steane codes as Custom CSS (N=28, dim(ker)=16 > 14): dynamically proven exact d = 3
    const steaneH = [
      [1, 0, 0, 1, 0, 1, 1],
      [0, 1, 0, 1, 1, 0, 1],
      [0, 0, 1, 0, 1, 1, 1],
    ];
    const block4 = [];
    for (let b = 0; b < 4; b++) {
      for (const row of steaneH) {
        const full = new Array(28).fill(0);
        for (let c = 0; c < 7; c++) full[b * 7 + c] = row[c];
        block4.push(full);
      }
    }
    const steane4 = QLDPCMath.buildCustomCSS(block4, block4);
    expect(steane4.n).toBe(28);
    expect(steane4.k).toBe(4);
    expect(steane4.d).toBe(3);
    expect(steane4.dExact).toBe(true);

    // Modal distance TeX renders exact bb-72 and certified lower+ISD upper bounds on Gross code
    expect(QLDPCBlockModal.formatDistanceTex(buildPreset("bb-72-ibm"))).toBe("d_X = 6, \\quad d_Z = 6 \\;\\implies\\; d = 6");
    expect(QLDPCBlockModal.formatDistanceTex(buildPreset("bb-144-gross"))).toBe(
      "6 \\le d_X = d_Z \\le 12 \\;\\text{(exact lower bound,\\; ISD upper bound)}",
    );

    // HGP with large classical nullspace k1 = 17 > 14 ([18, 17, 2] parity x [3, 1, 3] rep -> [[56, 17, 2]])
    // dynamically certifies exact d1 = 2 and preserves full Tillich-Zemor breakdown
    const h1LargeK = [new Array(18).fill(1)];
    const h2Rep = [[1, 1, 0], [0, 1, 1]];
    const hgpLargeK = QLDPCMath.buildHGP(h1LargeK, h2Rep);
    expect(hgpLargeK.n).toBe(56);
    expect(hgpLargeK.k).toBe(17);
    expect(hgpLargeK.meta.d1).toBe(2);
    expect(hgpLargeK.meta.d2).toBe(3);
    expect(hgpLargeK.dX).toBe(3);
    expect(hgpLargeK.dZ).toBe(2);
    expect(hgpLargeK.d).toBe(2);
    expect(hgpLargeK.dExact).toBe(true);
    expect(QLDPCBlockModal.formatDistanceTex(hgpLargeK)).toBe("d_X = d_2 = 3, \\quad d_Z = d_1 = 2 \\;\\implies\\; d = 2");

    // Unstructured 82-qubit Custom CSS (two [[41, 1, 5]] surface codes, N = 82 > 48, dim(ker) = 42 > 14)
    // dynamically certifies exact d = 5 via w <= 4 Meet-in-the-Middle + QDistRnd ISD
    const rep5 = [
      [1, 1, 0, 0, 0],
      [0, 1, 1, 0, 0],
      [0, 0, 1, 1, 0],
      [0, 0, 0, 1, 1],
    ];
    const surf41 = QLDPCMath.buildHGP(rep5, rep5);
    const hx82 = [];
    const hz82 = [];
    for (let b = 0; b < 2; b++) {
      for (const row of surf41.Hx) {
        const full = new Array(82).fill(0);
        for (let c = 0; c < 41; c++) full[b * 41 + c] = row[c];
        hx82.push(full);
      }
      for (const row of surf41.Hz) {
        const full = new Array(82).fill(0);
        for (let c = 0; c < 41; c++) full[b * 41 + c] = row[c];
        hz82.push(full);
      }
    }
    const css82 = QLDPCMath.buildCustomCSS(hx82, hz82);
    expect(css82.n).toBe(82);
    expect(css82.k).toBe(2);
    expect(css82.d).toBe(5);
    expect(css82.dExact).toBe(true);
  });

  test("Permuted and reversed cyclic ring HGP seeds preserve periodic 2D layout while disjoint rings stay non-periodic", () => {
    const ring4 = [
      [1, 1, 0, 0],
      [0, 1, 1, 0],
      [0, 0, 1, 1],
      [1, 0, 0, 1],
    ];
    const ring4Rev = [
      [1, 0, 0, 1],
      [1, 1, 0, 0],
      [0, 1, 1, 0],
      [0, 0, 1, 1],
    ];
    const ring4Perm = [ring4[2], ring4[0], ring4[3], ring4[1]];
    const ring4ColPerm = ring4.map((row) => [row[2], row[0], row[3], row[1]]);

    for (const [H1, H2] of [[ring4Rev, ring4Rev], [ring4Perm, ring4ColPerm]]) {
      const code = QLDPCMath.buildHGP(H1, H2);
      expect(code.periodicX).toBe(true);
      expect(code.periodicY).toBe(true);
      for (const [sups, coords] of [[code.xSup, code.xCoords], [code.zSup, code.zCoords]]) {
        for (let r = 0; r < sups.length; r++) {
          for (const q of sups[r]) {
            expect(Math.abs(toricDist(code, coords[r], code.dataCoords[q]) - 1.0) < 1e-9).toBe(true);
          }
        }
      }
    }

    // Two disjoint 3-cycles (6x6) are NOT a single cyclic ring
    const twoRings = [
      [1, 1, 0, 0, 0, 0],
      [0, 1, 1, 0, 0, 0],
      [1, 0, 1, 0, 0, 0],
      [0, 0, 0, 1, 1, 0],
      [0, 0, 0, 0, 1, 1],
      [0, 0, 0, 1, 0, 1],
    ];
    const disjoint = QLDPCMath.buildHGP(twoRings, twoRings);
    expect(disjoint.periodicX).toBe(false);
    expect(disjoint.periodicY).toBe(false);
  });

  test("BB Lemma 4 toric layout gives exactly 4 local + 2 long-range couplers on all 5 BB presets", () => {
    for (const [id, p] of Object.entries(QLDPCMath.PRESETS)) {
      if (p.family !== "bb") continue;
      const code = buildPreset(id);
      expect(code.meta.hasToricLayout).toBe(true);
      assertBBToricCouplers(code);
    }

    // Planar Surface & Toric HGP codes have 0 long-range couplers on their 2D lattices
    for (const id of ["hgp-13-surface", "hgp-18-toric"]) {
      const code = buildPreset(id);
      for (let r = 0; r < code.xSup.length; r++) {
        for (const q of code.xSup[r]) {
          expect(toricDist(code, code.xCoords[r], code.dataCoords[q]) <= code.localThreshold).toBe(true);
        }
      }
    }
  });

  console.log("\n§ qLDPC Single-Error LUT & Iterative Decoders");

  test("Single-error LUT checks all colliding peers and zero-syndrome stabilizers vs logicals", () => {
    const bb = buildPreset("bb-18-tiny");
    const bad = bb.lut.filter((e) => e.status === "uncorrectable");
    expect(bad.length).toBe(0);

    // 3-way collision: H_Z = [[1, 1, 1]], H_X = [[1, 1, 0]] -> X_0, X_1, X_2 all share syndrome z1;
    // X_0 X_1 in S_X, but X_0 X_2 not in S_X => ALL three must be uncorrectable!
    const triple = QLDPCMath.buildCustomCSS([[1, 1, 0]], [[1, 1, 1]]);
    const xEntries = triple.lut.filter((e) => e.axis === "X" && e.qubit >= 0);
    expect(xEntries.every((e) => e.status === "uncorrectable")).toBe(true);

    // Zero-syndrome weight-1 stabilizer: H_X = [[1, 0, 0]], H_Z = [[0, 1, 1]] -> X_0 in S_X (degenerate with I),
    // while Z_1, Z_2 have zero X-syndrome, Z_1 Z_2 in S_Z, and are NOT in S_Z individually (uncorrectable with I, X_0).
    const wt1Stab = QLDPCMath.buildCustomCSS([[1, 0, 0]], [[0, 1, 1]]);
    const iEntry = wt1Stab.lut.find((e) => e.qubit === -1);
    const x0Entry = wt1Stab.lut.find((e) => e.label === "X_0");
    const z1Entry = wt1Stab.lut.find((e) => e.label === "Z_1");
    expect(iEntry.status).toBe("uncorrectable");
    expect(iEntry.peer).toBe("Z_1, Z_2");
    expect(x0Entry.status).toBe("uncorrectable");
    expect(x0Entry.peer).toBe("Z_1, Z_2");
    expect(z1Entry.status).toBe("uncorrectable");
    expect(z1Entry.peer).toBe("I, X_0");

    // Pure stabilizer state with weight-1 stabilizer X_0 and no logical errors: H_X=[[1,0]], H_Z=[[0,1]]
    const stabState = QLDPCMath.buildCustomCSS([[1, 0]], [[0, 1]]);
    expect(stabState.k).toBe(0);
    expect(stabState.lut.find((e) => e.label === "X_0").status).toBe("degenerate");
    expect(stabState.lut.find((e) => e.label === "Z_1").status).toBe("degenerate");
    expect(stabState.lut.find((e) => e.qubit === -1).status).toBe("degenerate");
  });

  test("Min-Sum BP handles weight-1 checks, extreme channel priors, stabilizer errors, and never produces NaN", () => {
    // Weight-1 check: H_Z = [[1, 0], [0, 1]] directly pins both qubits
    const sups = [[0], [1]];
    const err = new Uint8Array([1, 0]);
    const rxObj = QLDPCMath.rrefGF2([], 2);
    const res = QLDPCDecoder.decodeMinSumBP(sups, err, rxObj);
    expect(res.status).toBe("exact_recovered");
    expect(Array.from(res.corr)).toEqual([1, 0]);
    expect(Array.from(res.posteriorLLR).every((v) => Number.isFinite(v))).toBe(true);

    // Extreme p values (0, 1) and invalid alpha are safely sanitized without Infinity/NaN
    const resZeroP = QLDPCDecoder.decodeMinSumBP(sups, err, rxObj, { p: 0 });
    const resOneP = QLDPCDecoder.decodeMinSumBP(sups, err, rxObj, { p: 1, alpha: NaN });
    expect(Array.from(resZeroP.posteriorLLR).every((v) => Number.isFinite(v))).toBe(true);
    expect(Array.from(resOneP.posteriorLLR).every((v) => Number.isFinite(v))).toBe(true);

    // Injecting a pure stabilizer returns stab_recovered
    const bb = buildPreset("bb-18-tiny");
    const stabErr = Uint8Array.from(bb.Hx[0]);
    const stabRes = QLDPCDecoder.decodeMinSumBP(bb.zSup, stabErr, bb.rxObj);
    expect(stabRes.status).toBe("stab_recovered");
  });

  test("All PRESETS query strings decode back to exact preset definitions", () => {
    for (const p of Object.values(QLDPCMath.PRESETS)) {
      const params = new URLSearchParams(p.query);
      expect(params.get("qldpc")).toBe(p.family);
      if (p.family === "hgp") {
        expect(params.get("h1")).toBe(p.h1);
        expect(params.get("h2")).toBe(p.h2);
      } else if (p.family === "bb") {
        expect(Number(params.get("l"))).toBe(p.l);
        expect(Number(params.get("m"))).toBe(p.m);
        expect(params.get("a")).toBe(p.a);
        expect(params.get("b")).toBe(p.b);
      }
    }
  });

  test("Bit-Flip step inspector highlights faulty qubit q0 and recovers cleanly", () => {
    const surf = buildPreset("hgp-13-surface");
    const err = new Uint8Array(surf.n);
    err[0] = 1;
    const step0 = QLDPCDecoder.inspectBitFlipStep(surf.zSup, err, new Uint8Array(surf.n), surf.rxObj);
    expect(step0.violatedChecks.length > 0).toBe(true);
    expect(step0.topFlip.q).toBe(0);

    const res = QLDPCDecoder.decodeBitFlip(surf.zSup, err, surf.rxObj);
    expect(res.status === "exact_recovered" || res.status === "stab_recovered").toBe(true);
  });

  test("Min-Sum BP recovers multi-qubit errors on [[72,12,6]] and [[144,12,12]] Gross Code", () => {
    const bb72 = buildPreset("bb-72-ibm");
    const err72 = new Uint8Array(bb72.n);
    err72[0] = 1;
    err72[25] = 1;
    const res72 = QLDPCDecoder.decodeMinSumBP(bb72.zSup, err72, bb72.rxObj);
    expect(res72.status === "exact_recovered" || res72.status === "stab_recovered").toBe(true);

    const gross = buildPreset("bb-144-gross");
    const err144 = new Uint8Array(gross.n);
    err144[0] = 1;
    err144[40] = 1;
    err144[100] = 1;
    const res144 = QLDPCDecoder.decodeMinSumBP(gross.zSup, err144, gross.rxObj);
    expect(res144.status === "exact_recovered" || res144.status === "stab_recovered").toBe(true);
  });

  test("Injecting a logical operator yields zero syndrome and logical_error verdict", () => {
    const bb = buildPreset("bb-18-tiny");
    const xLog = bb.xLogicals[0];
    const res = QLDPCDecoder.decodeMinSumBP(bb.zSup, xLog, bb.rxObj);
    expect(res.status).toBe("logical_error");
  });

  return suite.report();
}

// Auto-run if executed directly via CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  runQLDPCTests();
}
