// QUANTUM LABS — qLDPC Math Engine
// Pure GF(2) algebraic engine for Hypergraph Product (HGP), Bivariate Bicycle (BB),
// and Custom Sparse CSS codes. No DOM or UI dependencies.

export const QLDPCMath = (() => {
  "use strict";

  // Constants & Presets

  const MAX_QUBITS = 144;

  const CODE_FAMILIES = {
    hgp: {
      id: "hgp",
      label: "Hypergraph Product",
      shortLabel: "HGP",
    },
    bb: {
      id: "bb",
      label: "Bivariate Bicycle",
      shortLabel: "BB",
    },
    custom: {
      id: "custom",
      label: "Custom Sparse CSS",
      shortLabel: "CSS",
    },
  };

  const PRESETS = {
    "hgp-13-surface": {
      id: "hgp-13-surface",
      name: "[[13, 1, 3]] Surface Code",
      codeType: "Hypergraph Product",
      family: "hgp",
      dKnown: 3,
      h1: "1 1 0\n0 1 1",
      h2: "1 1 0\n0 1 1",
      query: "qldpc=hgp&h1=1+1+0%0A0+1+1&h2=1+1+0%0A0+1+1",
    },
    "hgp-18-toric": {
      id: "hgp-18-toric",
      name: "[[18, 2, 3]] Toric Code",
      codeType: "Hypergraph Product",
      family: "hgp",
      dKnown: 3,
      h1: "1 1 0\n0 1 1\n1 0 1",
      h2: "1 1 0\n0 1 1\n1 0 1",
      query: "qldpc=hgp&h1=1+1+0%0A0+1+1%0A1+0+1&h2=1+1+0%0A0+1+1%0A1+0+1",
    },
    "hgp-27-hamrep": {
      id: "hgp-27-hamrep",
      name: "[[27, 4, 3]] Hamming × Rep",
      codeType: "Hypergraph Product",
      family: "hgp",
      dKnown: 3,
      h1: "1 0 0 1 0 1 1\n0 1 0 1 1 0 1\n0 0 1 0 1 1 1",
      h2: "1 1 0\n0 1 1",
      query: "qldpc=hgp&h1=1+0+0+1+0+1+1%0A0+1+0+1+1+0+1%0A0+0+1+0+1+1+1&h2=1+1+0%0A0+1+1",
    },
    "hgp-58-hamham": {
      id: "hgp-58-hamham",
      name: "[[58, 16, 3]] Hamming × Hamming",
      codeType: "Hypergraph Product",
      family: "hgp",
      dKnown: 3,
      h1: "1 0 0 1 0 1 1\n0 1 0 1 1 0 1\n0 0 1 0 1 1 1",
      h2: "1 0 0 1 0 1 1\n0 1 0 1 1 0 1\n0 0 1 0 1 1 1",
      query: "qldpc=hgp&h1=1+0+0+1+0+1+1%0A0+1+0+1+1+0+1%0A0+0+1+0+1+1+1&h2=1+0+0+1+0+1+1%0A0+1+0+1+1+0+1%0A0+0+1+0+1+1+1",
    },
    "bb-18-tiny": {
      id: "bb-18-tiny",
      name: "[[18, 4, 4]] Tiny BB Code",
      codeType: "Bivariate Bicycle",
      family: "bb",
      dKnown: 4,
      l: 3,
      m: 3,
      a: "1 + x + y^2",
      b: "1 + y + x^2",
      query: "qldpc=bb&l=3&m=3&a=1+%2B+x+%2B+y%5E2&b=1+%2B+y+%2B+x%5E2",
    },
    "bb-72-ibm": {
      id: "bb-72-ibm",
      name: "[[72, 12, 6]] IBM BB Code",
      codeType: "Bivariate Bicycle",
      family: "bb",
      dKnown: 6,
      l: 6,
      m: 6,
      a: "x^3 + y + y^2",
      b: "y^3 + x + x^2",
      query: "qldpc=bb&l=6&m=6&a=x%5E3+%2B+y+%2B+y%5E2&b=y%5E3+%2B+x+%2B+x%5E2",
    },
    "bb-90-ibm": {
      id: "bb-90-ibm",
      name: "[[90, 8, 10]] IBM BB Code",
      codeType: "Bivariate Bicycle",
      family: "bb",
      dKnown: 10,
      l: 15,
      m: 3,
      a: "x^9 + y + y^2",
      b: "1 + x^2 + x^7",
      query: "qldpc=bb&l=15&m=3&a=x%5E9+%2B+y+%2B+y%5E2&b=1+%2B+x%5E2+%2B+x%5E7",
    },
    "bb-108-ibm": {
      id: "bb-108-ibm",
      name: "[[108, 8, 10]] IBM BB Code",
      codeType: "Bivariate Bicycle",
      family: "bb",
      dKnown: 10,
      l: 9,
      m: 6,
      a: "x^3 + y + y^2",
      b: "y^3 + x + x^2",
      query: "qldpc=bb&l=9&m=6&a=x%5E3+%2B+y+%2B+y%5E2&b=y%5E3+%2B+x+%2B+x%5E2",
    },
    "bb-144-gross": {
      id: "bb-144-gross",
      name: "[[144, 12, 12]] Gross Code",
      codeType: "Bivariate Bicycle",
      family: "bb",
      dKnown: 12,
      l: 12,
      m: 6,
      a: "x^3 + y + y^2",
      b: "y^3 + x + x^2",
      query: "qldpc=bb&l=12&m=6&a=x%5E3+%2B+y+%2B+y%5E2&b=y%5E3+%2B+x+%2B+x%5E2",
    },
  };

  // Input Parsers

  // Parse a binary (0/1) matrix string into a rectangular 2-D array.
  function parseBinaryMatrix(text) {
    if (typeof text !== "string") return null;
    const lines = text
      .trim()
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) return null;

    const rows = lines.map((line) =>
      line.split(/[\s,]+/).map((tok) => (/^[01]$/.test(tok) ? Number(tok) : null)),
    );
    const cols = rows[0].length;
    if (cols === 0) return null;
    for (const row of rows) {
      if (row.length !== cols || row.some((v) => v === null)) return null;
    }
    return rows;
  }

  // Normalize unicode superscripts (including superscript minus) into caret exponents for polynomial parsing.
  function normalizeSuperscripts(str) {
    const map = {
      "⁻": "-",
      "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
      "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
    };
    return str.replace(/⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (seq) => `^${seq.split("").map((ch) => map[ch]).join("")}`);
  }

  // Parse a bivariate polynomial over GF(2) (e.g. "x^3 + y + y^2" or "x^-3 + y^-1 + y^-2") into [[dx, dy], ...].
  function parsePolynomial(text) {
    if (typeof text !== "string") return null;
    const normalized = normalizeSuperscripts(text).replace(/−/g, "-").trim().toLowerCase();
    if (!normalized) return null;

    const parts = normalized.split("+").map((p) => p.trim());
    if (parts.some((p) => p.length === 0)) return null;

    const monomialXY = /^x(?:\s*\^\s*(-?\d+))?(?:(?:\s*(?:\*\s*)?)(y)(?:\s*\^\s*(-?\d+))?)?$/;
    const monomialYX = /^y(?:\s*\^\s*(-?\d+))?(?:(?:\s*(?:\*\s*)?)(x)(?:\s*\^\s*(-?\d+))?)?$/;
    const parseExp = (raw) => {
      if (raw === undefined) return 1;
      const val = parseInt(raw, 10) || 0;
      return Number.isSafeInteger(val) ? val : null;
    };

    const rawTerms = [];
    for (const part of parts) {
      if (part === "1") {
        rawTerms.push([0, 0]);
        continue;
      }
      const mxy = part.match(monomialXY);
      if (mxy) {
        const dx = parseExp(mxy[1]);
        const dy = mxy[2] ? parseExp(mxy[3]) : 0;
        if (dx === null || dy === null) return null;
        rawTerms.push([dx, dy]);
        continue;
      }
      const myx = part.match(monomialYX);
      if (myx) {
        const dy = parseExp(myx[1]);
        const dx = myx[2] ? parseExp(myx[3]) : 0;
        if (dx === null || dy === null) return null;
        rawTerms.push([dx, dy]);
        continue;
      }
      return null;
    }
    return rawTerms.length > 0 ? rawTerms : null;
  }

  // GF(2) Linear Algebra

  // Compute Reduced Row Echelon Form over GF(2) using Uint8Array rows.
  function rrefGF2(rows, cols) {
    const m = rows.map((r) => Uint8Array.from(r));
    const piv = [];
    let p = 0;

    for (let c = 0; c < cols && p < m.length; c++) {
      let found = -1;
      for (let r = p; r < m.length; r++) {
        if (m[r][c]) {
          found = r;
          break;
        }
      }
      if (found === -1) continue;

      [m[p], m[found]] = [m[found], m[p]];
      piv.push(c);

      for (let r = 0; r < m.length; r++) {
        if (r !== p && m[r][c]) {
          for (let j = c; j < cols; j++) {
            m[r][j] ^= m[p][j];
          }
        }
      }
      p++;
    }

    return { rref: m.slice(0, p), piv, rank: p };
  }

  // Compute a GF(2) basis for the nullspace ker(M) from its RREF.
  function nullspaceGF2(rrefObj, cols) {
    const pivSet = new Set(rrefObj.piv);
    const freeCols = [];
    for (let c = 0; c < cols; c++) {
      if (!pivSet.has(c)) freeCols.push(c);
    }

    return freeCols.map((fc) => {
      const vec = new Uint8Array(cols);
      vec[fc] = 1;
      for (let i = 0; i < rrefObj.piv.length; i++) {
        if (rrefObj.rref[i][fc]) {
          vec[rrefObj.piv[i]] = 1;
        }
      }
      return vec;
    });
  }

  // Test whether binary vector vec lies in the rowspace of rrefObj over GF(2).
  function inRowSpace(vec, rrefObj) {
    const tmp = Uint8Array.from(vec);
    for (let i = 0; i < rrefObj.piv.length; i++) {
      const pc = rrefObj.piv[i];
      if (tmp[pc]) {
        const row = rrefObj.rref[i];
        for (let j = pc; j < tmp.length; j++) {
          tmp[j] ^= row[j];
        }
      }
    }
    for (let i = 0; i < tmp.length; i++) {
      if (tmp[i]) return false;
    }
    return true;
  }

  // Reduce bivariate polynomial terms modulo (l, m) and cancel duplicates over GF(2).
  function reducePolynomialTerms(terms, l, m) {
    const counts = new Map();
    for (const [dx, dy] of terms) {
      const rx = ((dx % l) + l) % l;
      const ry = ((dy % m) + m) % m;
      const key = `${rx},${ry}`;
      counts.set(key, (counts.get(key) || 0) ^ 1);
    }
    const reduced = [];
    for (const [key, parity] of counts.entries()) {
      if (parity) {
        const [rx, ry] = key.split(",").map(Number);
        reduced.push([rx, ry]);
      }
    }
    return reduced;
  }

  // Invert a square binary matrix over GF(2) using Gauss-Jordan elimination.
  function invertMatrixGF2(mat) {
    const k = mat.length;
    if (k === 0) return [];
    const aug = mat.map((row, i) => {
      const r = new Uint8Array(2 * k);
      for (let j = 0; j < k; j++) r[j] = row[j];
      r[k + i] = 1;
      return r;
    });

    for (let c = 0; c < k; c++) {
      let piv = -1;
      for (let r = c; r < k; r++) {
        if (aug[r][c]) {
          piv = r;
          break;
        }
      }
      if (piv === -1) return null;
      [aug[c], aug[piv]] = [aug[piv], aug[c]];

      for (let r = 0; r < k; r++) {
        if (r !== c && aug[r][c]) {
          for (let j = c; j < 2 * k; j++) {
            aug[r][j] ^= aug[c][j];
          }
        }
      }
    }
    return aug.map((row) => row.slice(k));
  }

  // Logical Basis & Distance

  // Pair X and Z logical bases into canonical anticommuting pairs (X_i . Z_j = delta_ij mod 2).
  function canonicalizeLogicalPairs(xLogicals, zLogicals, n) {
    const k = xLogicals.length;
    if (k === 0 || zLogicals.length !== k) {
      return { xLogicals, zLogicals };
    }
    const gram = Array.from({ length: k }, (_, i) => {
      const row = new Uint8Array(k);
      for (let j = 0; j < k; j++) {
        let dot = 0;
        for (let q = 0; q < n; q++) dot ^= xLogicals[i][q] & zLogicals[j][q];
        row[j] = dot;
      }
      return row;
    });
    const inv = invertMatrixGF2(gram);
    if (!inv) return { xLogicals, zLogicals };

    const pairedZ = Array.from({ length: k }, (_, i) => {
      const vec = new Uint8Array(n);
      for (let j = 0; j < k; j++) {
        if (inv[j][i]) {
          for (let q = 0; q < n; q++) vec[q] ^= zLogicals[j][q];
        }
      }
      return vec;
    });
    return { xLogicals, zLogicals: pairedZ };
  }

  // Greedily reduce a logical vector's Hamming weight modulo its own stabilizer rows.
  function reduceWeightModStabilizers(vec, stabRows) {
    const v = Uint8Array.from(vec);
    let weight = 0;
    for (let q = 0; q < v.length; q++) weight += v[q];

    let improved = true;
    while (improved) {
      improved = false;
      for (let r = 0; r < stabRows.length; r++) {
        const row = stabRows[r];
        let nextWeight = 0;
        for (let q = 0; q < v.length; q++) nextWeight += v[q] ^ row[q];
        if (nextWeight < weight) {
          for (let q = 0; q < v.length; q++) v[q] ^= row[q];
          weight = nextWeight;
          improved = true;
        }
      }
    }
    return v;
  }

  // Derive k logical operators spanning ker(H_other) / rowspace(H_same).
  function deriveLogicalBasis(rrefSame, rrefOther, n) {
    const ker = nullspaceGF2(rrefOther, n);
    const pivMap = new Map();
    for (let i = 0; i < rrefSame.piv.length; i++) {
      pivMap.set(rrefSame.piv[i], Uint8Array.from(rrefSame.rref[i]));
    }

    const logicals = [];
    for (const v of ker) {
      const tmp = Uint8Array.from(v);
      let lead = -1;
      for (let c = 0; c < n; c++) {
        if (!tmp[c]) continue;
        if (pivMap.has(c)) {
          const row = pivMap.get(c);
          for (let j = c; j < n; j++) {
            tmp[j] ^= row[j];
          }
        } else {
          lead = c;
          break;
        }
      }
      if (lead !== -1) {
        pivMap.set(lead, tmp);
        logicals.push(v);
      }
    }
    return logicals;
  }

  // Extract index support lists from a list of binary rows.
  function extractSupports(rows) {
    return rows.map((row) => {
      const sup = [];
      for (let i = 0; i < row.length; i++) {
        if (row[i]) sup.push(i);
      }
      return sup;
    });
  }

  // Verify the CSS orthogonality condition Hx * Hz^T = 0 (mod 2).
  function checkCSSOrthogonal(xSupports, Hz) {
    for (let i = 0; i < xSupports.length; i++) {
      const sup = xSupports[i];
      for (let j = 0; j < Hz.length; j++) {
        let dot = 0;
        for (let k = 0; k < sup.length; k++) {
          dot ^= Hz[j][sup[k]];
        }
        if (dot) return false;
      }
    }
    return true;
  }

  // Compute exact classical code distance via Gray-code nullspace search when dim <= 14.
  function computeClassicalDistance(H) {
    const cols = H[0].length;
    const rr = rrefGF2(H, cols);
    const ker = nullspaceGF2(rr, cols);
    if (ker.length === 0) return Infinity;
    if (ker.length > 14) return null;

    let best = cols + 1;
    const v = new Uint8Array(cols);
    let prevGray = 0;
    const total = 1 << ker.length;
    for (let i = 1; i < total; i++) {
      const gray = i ^ (i >> 1);
      const diff = gray ^ prevGray;
      prevGray = gray;
      const bit = 31 - Math.clz32(diff);
      const basisRow = ker[bit];
      let w = 0;
      for (let c = 0; c < cols; c++) {
        v[c] ^= basisRow[c];
        w += v[c];
      }
      if (w < best) best = w;
    }
    return best;
  }

  // Compute exact minimum logical weight over ker(H_other) \ rowspace(H_same) when dim <= 14.
  function computeExactSectorDistance(rrefSame, rrefOther, n, maxDim = 14) {
    const ker = nullspaceGF2(rrefOther, n);
    if (ker.length === 0) return Infinity;
    if (ker.length > maxDim) return null;

    let best = n + 1;
    const v = new Uint8Array(n);
    let prevGray = 0;
    const total = 1 << ker.length;
    for (let i = 1; i < total; i++) {
      const gray = i ^ (i >> 1);
      const diff = gray ^ prevGray;
      prevGray = gray;
      const bit = 31 - Math.clz32(diff);
      const basisRow = ker[bit];
      let w = 0;
      for (let c = 0; c < n; c++) {
        v[c] ^= basisRow[c];
        w += v[c];
      }
      if (w < best && !inRowSpace(v, rrefSame)) {
        best = w;
        if (best === 1) return 1;
      }
    }
    return best <= n ? best : Infinity;
  }

  // Count 4-cycles in a check matrix (pairs of checks sharing >= 2 qubits).
  function countFourCycles(supports) {
    let cycles = 0;
    for (let i = 0; i < supports.length; i++) {
      const setA = new Set(supports[i]);
      for (let j = i + 1; j < supports.length; j++) {
        let shared = 0;
        for (const q of supports[j]) {
          if (setA.has(q)) shared++;
        }
        if (shared >= 2) {
          cycles += (shared * (shared - 1)) / 2;
        }
      }
    }
    return cycles;
  }

  // Single-Error Syndrome LUT

  // Build single-qubit (t=1) CSS syndrome LUT classifying non-degenerate, degenerate, and uncorrectable errors.
  function buildSingleErrorLUT(code) {
    const { n, xSup, zSup, rxObj, rzObj } = code;
    const entries = [
      {
        label: "I",
        latex: "I",
        axis: "X",
        qubit: -1,
        key: "I:0",
        checks: [],
        syndromeText: "0",
      },
    ];

    const addAxis = (axis, sups, sym) => {
      for (let q = 0; q < n; q++) {
        const hit = [];
        for (let i = 0; i < sups.length; i++) {
          if (sups[i].includes(q)) hit.push(i + 1);
        }
        entries.push({
          label: `${axis}_${q}`,
          latex: `${axis}_{${q}}`,
          axis,
          qubit: q,
          key: `${axis}:${hit.join(",")}`,
          checks: hit,
          syndromeText: hit.length > 0 ? hit.map((i) => `${sym}${i}`).join(" ") : "0",
        });
      }
    };

    addAxis("X", zSup, "z");
    addAxis("Z", xSup, "x");

    const groups = new Map();
    for (const entry of entries) {
      if (entry.qubit < 0) continue;
      if (!groups.has(entry.key)) groups.set(entry.key, []);
      groups.get(entry.key).push(entry);
    }

    const zeroX = groups.get("X:") || [];
    const zeroZ = groups.get("Z:") || [];
    const zeroGroup = [entries[0], ...zeroX, ...zeroZ];

    // Check Knill-Laflamme equivalence E_a E_b in S for any pair of zero-syndrome CSS errors
    const areZeroPeersEquivalent = (a, b) => {
      const dx = new Uint8Array(n);
      const dz = new Uint8Array(n);
      if (a.qubit >= 0) (a.axis === "X" ? dx : dz)[a.qubit] ^= 1;
      if (b.qubit >= 0) (b.axis === "X" ? dx : dz)[b.qubit] ^= 1;
      return inRowSpace(dx, rxObj) && inRowSpace(dz, rzObj);
    };

    return entries.map((entry) => {
      if (entry.qubit < 0 || entry.checks.length === 0) {
        if (zeroGroup.length === 1) {
          return { ...entry, status: "non-degenerate", peer: null };
        }
        const otherPeers = zeroGroup.filter((p) => p !== entry);
        const nonEquivPeers = otherPeers.filter((other) => !areZeroPeersEquivalent(entry, other));
        const isDegenerate = nonEquivPeers.length === 0;
        const peerLabels = (isDegenerate ? otherPeers : nonEquivPeers).map((p) => p.label).join(", ");
        return {
          ...entry,
          status: isDegenerate ? "degenerate" : "uncorrectable",
          peer: peerLabels,
        };
      }

      const stabRref = entry.axis === "X" ? rxObj : rzObj;
      const peers = groups.get(entry.key);
      if (peers.length === 1) {
        return { ...entry, status: "non-degenerate", peer: null };
      }

      // Knill-Laflamme check: every colliding peer must satisfy E_a E_b in S
      const otherPeers = peers.filter((p) => p !== entry);
      const nonEquivPeers = [];
      for (const other of otherPeers) {
        const diff = new Uint8Array(n);
        diff[entry.qubit] = 1;
        diff[other.qubit] = 1;
        if (!inRowSpace(diff, stabRref)) {
          nonEquivPeers.push(other);
        }
      }
      const isDegenerate = nonEquivPeers.length === 0;
      const peerLabels = (isDegenerate ? otherPeers : nonEquivPeers).map((p) => p.label).join(", ");
      return {
        ...entry,
        status: isDegenerate ? "degenerate" : "uncorrectable",
        peer: peerLabels,
      };
    });
  }

  // Canonicalize a BB polynomial modulo (l, m) and monomial shifts for isomorphism matching.
  function canonicalBBPolyKey(l, m, terms) {
    const red = reducePolynomialTerms(terms, l, m);
    if (red.length === 0) return "";
    let best = null;
    for (const [sx, sy] of red) {
      const shifted = red
        .map(([dx, dy]) => {
          const nx = (((dx - sx) % l) + l) % l;
          const ny = (((dy - sy) % m) + m) % m;
          return `${nx},${ny}`;
        })
        .sort()
        .join("|");
      if (best === null || shifted < best) best = shifted;
    }
    return best;
  }

  // Match known proven preset distances under BB monomial shifts, A/B swaps, axis swaps, and inversions.
  function matchPresetDistance(family, meta) {
    if (family === "bb") {
      const variants = [];
      const signs = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
      for (const swapAxes of [false, true]) {
        const vl = swapAxes ? meta.m : meta.l;
        const vm = swapAxes ? meta.l : meta.m;
        for (const [sx, sy] of signs) {
          const mapTerms = (terms) =>
            terms.map(([dx, dy]) => (swapAxes ? [sy * dy, sx * dx] : [sx * dx, sy * dy]));
          variants.push({
            l: vl,
            m: vm,
            aKey: canonicalBBPolyKey(vl, vm, mapTerms(meta.aTerms)),
            bKey: canonicalBBPolyKey(vl, vm, mapTerms(meta.bTerms)),
          });
        }
      }
      for (const p of Object.values(PRESETS)) {
        if (p.family !== "bb") continue;
        const pA = canonicalBBPolyKey(p.l, p.m, parsePolynomial(p.a));
        const pB = canonicalBBPolyKey(p.l, p.m, parsePolynomial(p.b));
        for (const v of variants) {
          if (p.l === v.l && p.m === v.m) {
            if ((pA === v.aKey && pB === v.bKey) || (pA === v.bKey && pB === v.aKey)) {
              return p.dKnown;
            }
          }
        }
      }
    }
    return null;
  }

  // Code Analysis & Finalization

  // Compute full code metrics, canonical logical operators, and single-error LUT for any CSS construction.
  function finalizeCode(raw) {
    const { Hx, Hz, n } = raw;
    const rxObj = rrefGF2(Hx, n);
    const rzObj = rrefGF2(Hz, n);
    const k = Math.max(0, n - rxObj.rank - rzObj.rank);

    const xSup = extractSupports(Hx);
    const zSup = extractSupports(Hz);
    const ortho = checkCSSOrthogonal(xSup, Hz);

    const xWeights = xSup.map((s) => s.length);
    const zWeights = zSup.map((s) => s.length);
    const wcX = xWeights.length ? Math.max(...xWeights) : 0;
    const wcZ = zWeights.length ? Math.max(...zWeights) : 0;
    const wc = Math.max(wcX, wcZ);

    const degX = new Array(n).fill(0);
    const degZ = new Array(n).fill(0);
    xSup.forEach((s) => s.forEach((q) => degX[q]++));
    zSup.forEach((s) => s.forEach((q) => degZ[q]++));
    const wvX = degX.length ? Math.max(...degX) : 0;
    const wvZ = degZ.length ? Math.max(...degZ) : 0;
    let wv = 0;
    for (let q = 0; q < n; q++) {
      if (degX[q] + degZ[q] > wv) wv = degX[q] + degZ[q];
    }

    const fourCyclesX = countFourCycles(xSup);
    const fourCyclesZ = countFourCycles(zSup);
    const fourCycles = fourCyclesX + fourCyclesZ;

    let xLogicals = [];
    let zLogicals = [];
    if (ortho && k > 0) {
      const rawX = deriveLogicalBasis(rxObj, rzObj, n);
      const rawZ = deriveLogicalBasis(rzObj, rxObj, n);
      const paired = canonicalizeLogicalPairs(rawX, rawZ, n);
      xLogicals = paired.xLogicals.map((v) => reduceWeightModStabilizers(v, Hx));
      zLogicals = paired.zLogicals.map((v) => reduceWeightModStabilizers(v, Hz));
    }

    let d = raw.d;
    let dX = raw.dX ?? null;
    let dZ = raw.dZ ?? null;
    let dExact = raw.dExact === true;

    if (k === 0) {
      d = "—";
      dX = null;
      dZ = null;
      dExact = false;
    } else if (d == null) {
      // Exact search when both ker(Hz) and ker(Hx) are small enough (dim <= 14)
      if (ortho && n - rzObj.rank <= 14 && n - rxObj.rank <= 14) {
        const exDX = computeExactSectorDistance(rxObj, rzObj, n, 14);
        const exDZ = computeExactSectorDistance(rzObj, rxObj, n, 14);
        if (exDX !== null && exDZ !== null && Number.isFinite(exDX) && Number.isFinite(exDZ)) {
          dX = exDX;
          dZ = exDZ;
          d = Math.min(exDX, exDZ);
          dExact = true;
        }
      }
      if (d == null) {
        const matched = matchPresetDistance(raw.family, raw.meta);
        if (matched !== null) {
          d = matched;
          dExact = true;
        } else if (xLogicals.length > 0 || zLogicals.length > 0) {
          const minW = Math.min(
            ...xLogicals.map((v) => v.reduce((a, b) => a + b, 0)),
            ...zLogicals.map((v) => v.reduce((a, b) => a + b, 0)),
          );
          if (minW === 1) {
            d = 1;
            dExact = true;
          } else {
            d = `≤${minW}`;
            dExact = false;
          }
        } else {
          d = "—";
        }
      }
    }

    const code = {
      ...raw,
      rxObj,
      rzObj,
      k,
      d,
      dX,
      dZ,
      dExact,
      rate: n > 0 ? k / n : 0,
      xSup,
      zSup,
      wc,
      wcX,
      wcZ,
      wv,
      wvX,
      wvZ,
      fourCycles,
      fourCyclesX,
      fourCyclesZ,
      ortho,
      xLogicals,
      zLogicals,
    };

    code.lut = ortho ? buildSingleErrorLUT(code) : [];
    return code;
  }

  // Hypergraph Product (HGP)

  // Test whether a classical parity-check matrix is a cyclic ring repetition code (e.g. Toric seed).
  function isCyclicRingMatrix(H) {
    const r = H.length;
    const n = H[0].length;
    if (r !== n || n < 3) return false;
    for (let i = 0; i < r; i++) {
      let wt = 0;
      for (let j = 0; j < n; j++) wt += H[i][j];
      if (wt !== 2 || !H[i][i] || !H[i][(i + 1) % n]) return false;
    }
    return true;
  }

  // Construct a Hypergraph Product (Tillich-Zemor) CSS code from two classical binary matrices H1, H2.
  function buildHGP(H1, H2, dKnown = null) {
    const r1 = H1.length;
    const n1 = H1[0].length;
    const r2 = H2.length;
    const n2 = H2[0].length;
    const nL = n1 * n2;
    const nR = r1 * r2;
    const n = nL + nR;

    const Hx = Array.from({ length: r1 * n2 }, () => new Uint8Array(n));
    for (let a = 0; a < r1; a++) {
      for (let b = 0; b < n1; b++) {
        if (!H1[a][b]) continue;
        for (let j = 0; j < n2; j++) {
          Hx[a * n2 + j][b * n2 + j] ^= 1;
        }
      }
    }
    for (let a = 0; a < r1; a++) {
      for (let j = 0; j < n2; j++) {
        for (let c = 0; c < r2; c++) {
          if (H2[c][j]) {
            Hx[a * n2 + j][nL + a * r2 + c] ^= 1;
          }
        }
      }
    }

    const Hz = Array.from({ length: n1 * r2 }, () => new Uint8Array(n));
    for (let b = 0; b < n1; b++) {
      for (let c = 0; c < r2; c++) {
        for (let j = 0; j < n2; j++) {
          if (H2[c][j]) {
            Hz[b * r2 + c][b * n2 + j] ^= 1;
          }
        }
      }
    }
    for (let a = 0; a < r1; a++) {
      for (let b = 0; b < n1; b++) {
        if (!H1[a][b]) continue;
        for (let c = 0; c < r2; c++) {
          Hz[b * r2 + c][nL + a * r2 + c] ^= 1;
        }
      }
    }

    const rk1 = rrefGF2(H1, n1).rank;
    const rk2 = rrefGF2(H2, n2).rank;
    const k1 = n1 - rk1;
    const k1T = r1 - rk1;
    const k2 = n2 - rk2;
    const k2T = r2 - rk2;
    const kTotal = k1 * k2 + k1T * k2T;

    // Exact Tillich-Zemor distance theorem:
    // d_X = min(d_2 if k1*k2 > 0, d_1^T if k1T*k2T > 0)
    // d_Z = min(d_1 if k1*k2 > 0, d_2^T if k1T*k2T > 0)
    let d = dKnown;
    let dX = null;
    let dZ = null;
    let dExact = dKnown !== null;
    let d1 = null;
    let d2 = null;
    let d1T = null;
    let d2T = null;

    if (kTotal > 0) {
      const H1T = Array.from({ length: n1 }, (_, c) => H1.map((row) => row[c]));
      const H2T = Array.from({ length: n2 }, (_, c) => H2.map((row) => row[c]));
      if (k1 > 0 && k2 > 0) {
        d1 = computeClassicalDistance(H1);
        d2 = computeClassicalDistance(H2);
      }
      if (k1T > 0 && k2T > 0) {
        d1T = computeClassicalDistance(H1T);
        d2T = computeClassicalDistance(H2T);
      }
      if (d === null) {
        const dxTerms = [];
        const dzTerms = [];
        if (k1 > 0 && k2 > 0) {
          dxTerms.push(d2);
          dzTerms.push(d1);
        }
        if (k1T > 0 && k2T > 0) {
          dxTerms.push(d1T);
          dzTerms.push(d2T);
        }
        if (!dxTerms.includes(null) && !dzTerms.includes(null)) {
          dX = Math.min(...dxTerms);
          dZ = Math.min(...dzTerms);
          const minD = Math.min(dX, dZ);
          if (Number.isFinite(minD)) {
            d = minD;
            dExact = true;
          }
        }
      }
    }

    // Interleaved 2D product grid: aligns planar Surface/Toric seeds to nearest-neighbor distance 1.0
    const periodicX = isCyclicRingMatrix(H1);
    const periodicY = isCyclicRingMatrix(H2);
    const gridW = Math.max(2 * n1, 2 * r1);
    const gridH = Math.max(2 * n2, 2 * r2);

    const dataCoords = [];
    for (let b = 0; b < n1; b++) {
      for (let j = 0; j < n2; j++) {
        dataCoords.push({ gx: 2 * b + 0.5, gy: 2 * j + 0.5, lbl: `V(${b},${j})` });
      }
    }
    for (let a = 0; a < r1; a++) {
      for (let c = 0; c < r2; c++) {
        dataCoords.push({ gx: 2 * a + 1.5, gy: 2 * c + 1.5, lbl: `C(${a},${c})` });
      }
    }
    const xCoords = [];
    for (let a = 0; a < r1; a++) {
      for (let j = 0; j < n2; j++) {
        xCoords.push({ gx: 2 * a + 1.5, gy: 2 * j + 0.5, lbl: `X(${a},${j})` });
      }
    }
    const zCoords = [];
    for (let b = 0; b < n1; b++) {
      for (let c = 0; c < r2; c++) {
        zCoords.push({ gx: 2 * b + 0.5, gy: 2 * c + 1.5, lbl: `Z(${b},${c})` });
      }
    }

    return finalizeCode({
      family: "hgp",
      Hx,
      Hz,
      n,
      splitCol: nL,
      d,
      dX,
      dZ,
      dExact,
      meta: { H1, H2, r1, n1, r2, n2, k1, k1T, k2, k2T, d1, d2, d1T, d2T },
      gridW,
      gridH,
      periodicX,
      periodicY,
      localThreshold: 1.05,
      dataCoords,
      xCoords,
      zCoords,
    });
  }

  // Bivariate Bicycle (BB)

  // Find a Bravyi et al. (2024) Lemma 4 toric embedding yielding 4 nearest-neighbor local edges per check.
  function findBBToricLayout(l, m, aTerms, bTerms) {
    const N = l * m;
    const mod = (v, p) => ((v % p) + p) % p;
    const add = ([x1, y1], [x2, y2]) => [mod(x1 + x2, l), mod(y1 + y2, m)];
    const sub = ([x1, y1], [x2, y2]) => [mod(x1 - x2, l), mod(y1 - y2, m)];
    const ord = (g) => {
      let cur = [0, 0];
      let steps = 0;
      do {
        cur = add(cur, g);
        steps++;
      } while ((cur[0] !== 0 || cur[1] !== 0) && steps <= N);
      return steps;
    };

    let best = null;
    for (let i = 0; i < aTerms.length; i++) {
      for (let j = i + 1; j < aTerms.length; j++) {
        const gA = sub(aTerms[j], aTerms[i]);
        const oA = ord(gA);
        if (oA < 2) continue;
        for (let p = 0; p < bTerms.length; p++) {
          for (let q = p + 1; q < bTerms.length; q++) {
            const gB = sub(bTerms[q], bTerms[p]);
            const oB = ord(gB);
            if (oB < 2 || oA * oB !== N) continue;

            const posMap = new Map();
            let valid = true;
            for (let u = 0; u < oB && valid; u++) {
              for (let v = 0; v < oA; v++) {
                const gx = mod(u * gB[0] + v * gA[0], l);
                const gy = mod(u * gB[1] + v * gA[1], m);
                const key = gx * m + gy;
                if (posMap.has(key)) {
                  valid = false;
                  break;
                }
                posMap.set(key, [u, v]);
              }
            }
            if (!valid || posMap.size !== N) continue;

            const score =
              (gB[0] === 1 && gB[1] === 0 && gA[0] === 0 && gA[1] === 1 ? 100 : 0) +
              (oB >= oA ? 10 : 0);
            if (!best || score > best.score) {
              best = { a1: aTerms[i], b1: bTerms[p], gA, gB, mu: oB, lam: oA, posMap, score };
            }
          }
        }
      }
    }
    return best;
  }

  // Construct a Bivariate Bicycle (Bravyi et al.) CSS code over F2[x,y]/(x^l - 1, y^m - 1).
  function buildBB(l, m, aStr, bStr, aTerms, bTerms, dKnown = null) {
    const N = l * m;
    const n = 2 * N;
    const idx = (i, j) => (((i % l) + l) % l) * m + (((j % m) + m) % m);
    const reducedA = reducePolynomialTerms(aTerms, l, m);
    const reducedB = reducePolynomialTerms(bTerms, l, m);

    const buildPolyMatrix = (terms) => {
      const M = Array.from({ length: N }, () => new Uint8Array(N));
      for (let i = 0; i < l; i++) {
        for (let j = 0; j < m; j++) {
          const r = idx(i, j);
          for (const [dx, dy] of terms) {
            M[r][idx(i + dx, j + dy)] ^= 1;
          }
        }
      }
      return M;
    };

    const A = buildPolyMatrix(reducedA);
    const B = buildPolyMatrix(reducedB);

    const Hx = A.map((row, r) => {
      const out = new Uint8Array(n);
      out.set(row, 0);
      out.set(B[r], N);
      return out;
    });
    const Hz = Array.from({ length: N }, (_, r) => {
      const out = new Uint8Array(n);
      for (let c = 0; c < N; c++) {
        out[c] = B[c][r];
        out[N + c] = A[c][r];
      }
      return out;
    });

    const toric = findBBToricLayout(l, m, reducedA, reducedB);
    let gridW = l;
    let gridH = m;
    let localThreshold = 0.55;
    let dataCoords;
    let xCoords;
    let zCoords;

    if (toric) {
      const { mu, lam, a1, b1, posMap } = toric;
      gridW = mu;
      gridH = lam;
      dataCoords = new Array(n);
      xCoords = new Array(N);
      zCoords = new Array(N);

      for (let i = 0; i < l; i++) {
        for (let j = 0; j < m; j++) {
          const k = idx(i, j);
          const [ux, vx] = posMap.get(k);
          xCoords[k] = { gx: ux + 0.75, gy: vx + 0.75, lbl: `X(${i},${j})` };

          const [ul, vl] = posMap.get(idx(i - a1[0], j - a1[1]));
          dataCoords[k] = { gx: ul + 0.75, gy: vl + 0.25, lbl: `L(${i},${j})` };

          const [ur, vr] = posMap.get(idx(i - b1[0], j - b1[1]));
          dataCoords[N + k] = { gx: ur + 0.25, gy: vr + 0.75, lbl: `R(${i},${j})` };

          const [uz, vz] = posMap.get(idx(i - a1[0] - b1[0], j - a1[1] - b1[1]));
          zCoords[k] = { gx: uz + 0.25, gy: vz + 0.25, lbl: `Z(${i},${j})` };
        }
      }
    } else {
      localThreshold = 0.75;
      dataCoords = [];
      for (let i = 0; i < l; i++) {
        for (let j = 0; j < m; j++) {
          dataCoords.push({ gx: i + 0.25, gy: j + 0.25, lbl: `L(${i},${j})` });
        }
      }
      for (let i = 0; i < l; i++) {
        for (let j = 0; j < m; j++) {
          dataCoords.push({ gx: i + 0.75, gy: j + 0.75, lbl: `R(${i},${j})` });
        }
      }
      xCoords = [];
      zCoords = [];
      for (let i = 0; i < l; i++) {
        for (let j = 0; j < m; j++) {
          xCoords.push({ gx: i + 0.75, gy: j + 0.25, lbl: `X(${i},${j})` });
          zCoords.push({ gx: i + 0.25, gy: j + 0.75, lbl: `Z(${i},${j})` });
        }
      }
    }

    return finalizeCode({
      family: "bb",
      Hx,
      Hz,
      n,
      splitCol: N,
      d: dKnown,
      dExact: dKnown !== null,
      meta: { l, m, aStr, bStr, aTerms: reducedA, bTerms: reducedB, hasToricLayout: Boolean(toric) },
      gridW,
      gridH,
      periodicX: true,
      periodicY: true,
      localThreshold,
      dataCoords,
      xCoords,
      zCoords,
    });
  }

  // Custom Sparse CSS

  // Construct a Custom Sparse CSS code directly from user-entered Hx and Hz binary matrices.
  function buildCustomCSS(hxArr, hzArr) {
    const n = hxArr[0].length;
    const Hx = hxArr.map((r) => Uint8Array.from(r));
    const Hz = hzArr.map((r) => Uint8Array.from(r));

    const dataCoords = Array.from({ length: n }, (_, q) => ({
      gx: q + 0.5,
      gy: 1.5,
      lbl: `q${q}`,
    }));
    const xCoords = Hx.map((_, i) => ({
      gx: ((i + 0.5) * n) / Math.max(1, Hx.length),
      gy: 0.4,
      lbl: `X${i}`,
    }));
    const zCoords = Hz.map((_, i) => ({
      gx: ((i + 0.5) * n) / Math.max(1, Hz.length),
      gy: 2.6,
      lbl: `Z${i}`,
    }));

    return finalizeCode({
      family: "custom",
      Hx,
      Hz,
      n,
      splitCol: -1,
      d: null,
      dExact: false,
      meta: { mx: Hx.length, mz: Hz.length },
      gridW: Math.max(4, n),
      gridH: 3,
      periodicX: false,
      periodicY: false,
      localThreshold: Infinity,
      dataCoords,
      xCoords,
      zCoords,
    });
  }

  return {
    MAX_QUBITS,
    CODE_FAMILIES,
    PRESETS,
    parseBinaryMatrix,
    parsePolynomial,
    reducePolynomialTerms,
    rrefGF2,
    nullspaceGF2,
    inRowSpace,
    deriveLogicalBasis,
    canonicalizeLogicalPairs,
    checkCSSOrthogonal,
    computeClassicalDistance,
    computeExactSectorDistance,
    countFourCycles,
    buildSingleErrorLUT,
    buildHGP,
    buildBB,
    buildCustomCSS,
  };
})();
