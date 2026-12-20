// QUANTUM LABS — QECC Math Engine
// Pure GF(2) stabilizer code algebra, standard form, logicals, and syndrome LUT. No DOM or UI dependencies.

import { GateMath } from "../../core/math-renderer.js";

export const QECCMath = (() => {
  "use strict";

  // Constants & Presets

  const MAX_QUBITS = 16;

  // GF(4) to Binary Symplectic Mapping
  //
  // Each GF(4) entry encodes a single-qubit Pauli operator as (x_bit, z_bit):
  //   0      | I | (0, 0)
  //   1      | X | (1, 0)
  //   2 (w)  | Z | (0, 1)
  //   3 (w2) | Y | (1, 1)  ← Y = iXZ carries both X and Z bits
  const GF4_MAP = [
    [0, 0], // 0 → I
    [1, 0], // 1 → X
    [0, 1], // 2 (w) → Z
    [1, 1], // 3 (w2) → Y
  ];

  // 2×2 complex Pauli gate matrices represented as [re, im] pairs:
  //   I = [[1, 0],[0, 1]],  X = [[0, 1],[1, 0]],
  //   Y = i·[[0,-1],[1, 0]], Z = [[1, 0],[0,-1]]
  const PAULI_GATES = {
    I: [[[1, 0], [0, 0]], [[0, 0], [1, 0]]],
    X: [[[0, 0], [1, 0]], [[1, 0], [0, 0]]],
    Y: [[[0, 0], [0, -1]], [[0, 1], [0, 0]]],
    Z: [[[1, 0], [0, 0]], [[0, 0], [-1, 0]]],
  };

  // Code-type validation and parity-check matrix assembly registry.
  const CODE_TYPES = {
    "dual-css": {
      label: "Dual-containing CSS",
      isCSS: true,
      validate([Hx]) {
        if (!Hx || !Hx.length) return { ok: false, error: `Matrix of ${GateMath.toHTML("H_X")} is empty.` };
        if (Hx.some((r) => r.length !== Hx[0].length)) {
          return { ok: false, error: `Matrix of ${GateMath.toHTML("H_X")} has ragged rows.` };
        }
        // Self-orthogonality: Hx · Hx^T = 0 mod 2
        if (!isZero(mul(Hx, transpose(Hx)))) {
          return { ok: false, error: `Stabilizers do not commute. Symplectic inner product ${GateMath.toHTML("SIP \\neq 0 \\pmod 2")}.` };
        }
        return { ok: true };
      },
      buildPCM([Hx]) {
        const r = Hx.length;
        const n = Hx[0].length;
        return {
          Hx: vstack(Hx, zeros(r, n)),
          Hz: vstack(zeros(r, n), Hx),
        };
      },
    },

    "nondual-css": {
      label: "Non-dual CSS",
      isCSS: true,
      validate([Hx, Hz]) {
        if (!Hx || !Hx.length) return { ok: false, error: `Matrix of ${GateMath.toHTML("H_X")} is empty.` };
        if (!Hz || !Hz.length) return { ok: false, error: `Matrix of ${GateMath.toHTML("H_Z")} is empty.` };
        if (Hx[0].length !== Hz[0].length) {
          return { ok: false, error: `Matrix of ${GateMath.toHTML("H_X")} and ${GateMath.toHTML("H_Z")} must have the same number of columns.` };
        }
        if (!isZero(mul(Hx, transpose(Hz)))) {
          return { ok: false, error: `Stabilizers do not commute. Symplectic inner product ${GateMath.toHTML("SIP \\neq 0 \\pmod 2")}.` };
        }
        return { ok: true };
      },
      buildPCM([Hx, Hz]) {
        const rx = Hx.length;
        const rz = Hz.length;
        const n = Hx[0].length;
        return {
          Hx: vstack(Hx, zeros(rz, n)),
          Hz: vstack(zeros(rx, n), Hz),
        };
      },
    },

    "non-css": {
      label: "Non-CSS",
      isCSS: false,
      validate([Hx, Hz]) {
        if (!Hx || !Hx.length) return { ok: false, error: `Matrix of ${GateMath.toHTML("H_X")} is empty.` };
        if (!Hz || !Hz.length) return { ok: false, error: `Matrix of ${GateMath.toHTML("H_Z")} is empty.` };
        if (Hx[0].length !== Hz[0].length) {
          return { ok: false, error: `Matrix of ${GateMath.toHTML("H_X")} and ${GateMath.toHTML("H_Z")} must have the same number of columns.` };
        }
        if (Hx.length !== Hz.length) {
          return { ok: false, error: `Matrix of ${GateMath.toHTML("H_X")} and ${GateMath.toHTML("H_Z")} must have the same number of rows for a non-CSS code.` };
        }
        const sip = add(mul(Hx, transpose(Hz)), mul(Hz, transpose(Hx)));
        if (!isZero(sip)) {
          return { ok: false, error: `Stabilizers do not commute. Symplectic inner product ${GateMath.toHTML("SIP \\neq 0 \\pmod 2")}.` };
        }
        return { ok: true };
      },
      buildPCM([Hx, Hz]) {
        return { Hx, Hz };
      },
    },

    custom: {
      label: "Custom (GF(4))",
      isCSS: false,
      validate([Hx, Hz]) {
        if (!Hx || !Hx.length) return { ok: false, error: `Matrix of ${GateMath.toHTML("H")} produced empty ${GateMath.toHTML("H_X")}.` };
        if (!Hz || !Hz.length) return { ok: false, error: `Matrix of ${GateMath.toHTML("H")} produced empty ${GateMath.toHTML("H_Z")}.` };
        const sip = add(mul(Hx, transpose(Hz)), mul(Hz, transpose(Hx)));
        if (!isZero(sip)) {
          return { ok: false, error: `Stabilizers do not commute. Symplectic inner product ${GateMath.toHTML("SIP \\neq 0 \\pmod 2")}.` };
        }
        return { ok: true };
      },
      buildPCM([Hx, Hz]) {
        return { Hx, Hz };
      },
    },
  };

  const PRESETS = {
    "3-1-1-bitflip": {
      id: "3-1-1-bitflip",
      name: "[[3, 1, 1]] Bit-Flip Code",
      codeType: "Non-CSS",
      query: "pcm=gf2&type=non-css&hx=0+0+0%0A0+0+0&hz=1+1+0%0A0+1+1",
    },
    "5-1-3-perfect": {
      id: "5-1-3-perfect",
      name: "[[5, 1, 3]] Perfect Code",
      codeType: "Custom",
      query: "pcm=gf4&type=custom&h=1+w+w+1+0%0A0+1+w+w+1%0A1+0+1+w+w%0Aw+1+0+1+w",
    },
    "7-1-3-steane": {
      id: "7-1-3-steane",
      name: "[[7, 1, 3]] Steane Code",
      codeType: "Dual-containing CSS",
      query: "pcm=gf2&type=dual-css&hx=1+0+0+1+0+1+1%0A0+1+0+1+1+0+1%0A0+0+1+0+1+1+1",
    },
    "9-1-3-shor": {
      id: "9-1-3-shor",
      name: "[[9, 1, 3]] Shor Code",
      codeType: "Non-dual containing CSS",
      query: "pcm=gf2&type=nondual-css&hx=1+1+1+1+1+1+0+0+0%0A0+0+0+1+1+1+1+1+1&hz=1+1+0+0+0+0+0+0+0%0A0+1+1+0+0+0+0+0+0%0A0+0+0+1+1+0+0+0+0%0A0+0+0+0+1+1+0+0+0%0A0+0+0+0+0+0+1+1+0%0A0+0+0+0+0+0+0+1+1",
    },
  };

  // Input Parsers & Validators

  // Parse a whitespace/comma-delimited GF(2) or GF(4) matrix string into a rectangular 2-D integer array.
  function parseMatrix(text) {
    const rows = text
      .trim()
      .split(/\n/)
      .filter((l) => l.trim().length > 0)
      .map((line) =>
        line
          .trim()
          .split(/[\s,]+/)
          .map((v) => {
            const lv = v.toLowerCase();
            if (lv === "w" || lv === "ω") return 2;
            if (lv === "w2" || lv === "w^2" || lv === "ω2" || lv === "ω²") return 3;
            if (/^-?\d+$/.test(v)) return parseInt(v, 10);
            return null;
          }),
      );

    for (const row of rows) {
      if (row.some((v) => v === null)) return null;
      if (row.length !== rows[0].length) return null;
    }
    return rows.length > 0 ? rows : null;
  }

  // Validate that all matrix entries are binary (0 or 1).
  function validateGF2(M) {
    return M.every((row) => row.every((v) => v === 0 || v === 1));
  }

  // Validate that all matrix entries are in GF(4) ({0, 1, 2, 3}).
  function validateGF4(M) {
    return M.every((row) => row.every((v) => v >= 0 && v <= 3));
  }

  // Convert a GF(4) generator matrix G (m×n) to binary symplectic blocks { Hx, Hz }.
  function gf4ToSymplectic(G) {
    const m = G.length;
    const n = G[0].length;
    const Hx = zeros(m, n);
    const Hz = zeros(m, n);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        const [x, z] = GF4_MAP[G[i][j]];
        Hx[i][j] = x;
        Hz[i][j] = z;
      }
    }
    return { Hx, Hz };
  }

  // GF(2) Linear Algebra
  //
  // All arithmetic is mod 2: 1+1 = 0, 1·1 = 1, 0+x = x.
  // Matrices are plain 2-D arrays of 0/1 integers.

  // Create an m×n zero matrix.
  function zeros(m, n) {
    return Array.from({ length: m }, () => new Array(n).fill(0));
  }

  // Create an m×m identity matrix.
  function eye(m) {
    const I = zeros(m, m);
    for (let i = 0; i < m; i++) I[i][i] = 1;
    return I;
  }

  // Deep-clone a 2-D matrix.
  function clone(M) {
    return M.map((row) => row.slice());
  }

  // Add two same-sized matrices over GF(2): C = A + B mod 2.
  function add(A, B) {
    if (!A.length || !B.length) return [];
    const m = A.length;
    const n = A[0].length;
    const C = zeros(m, n);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        C[i][j] = (A[i][j] + B[i][j]) & 1;
      }
    }
    return C;
  }

  // Multiply two matrices over GF(2): C = A · B mod 2.
  function mul(A, B) {
    if (!A.length || !B.length || !B[0] || B[0].length === 0) {
      return zeros(A.length, B[0] ? B[0].length : 0);
    }
    const m = A.length;
    const k = A[0].length;
    const n = B[0].length;
    const C = zeros(m, n);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        let s = 0;
        for (let p = 0; p < k; p++) s += A[i][p] * B[p][j];
        C[i][j] = s & 1;
      }
    }
    return C;
  }

  // Return the transpose of matrix M.
  function transpose(M) {
    if (!M.length || !M[0] || M[0].length === 0) return [];
    const rows = M.length;
    const cols = M[0].length;
    const T = zeros(cols, rows);
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        T[j][i] = M[i][j];
      }
    }
    return T;
  }

  // Check whether all entries of M are zero.
  function isZero(M) {
    return M.every((row) => row.every((v) => v === 0));
  }

  // RREF (Reduced Row Echelon Form) over GF(2).
  // Gauss-Jordan elimination returning { rref, pivotCols }.
  function rrefGF2(M) {
    const mat = clone(M);
    const rows = mat.length;
    const cols = mat[0].length;
    const pivotCols = [];
    let pivotRow = 0;

    for (let col = 0; col < cols && pivotRow < rows; col++) {
      let found = -1;
      for (let r = pivotRow; r < rows; r++) {
        if (mat[r][col] === 1) {
          found = r;
          break;
        }
      }
      if (found === -1) continue;

      [mat[pivotRow], mat[found]] = [mat[found], mat[pivotRow]];
      pivotCols.push(col);

      for (let r = 0; r < rows; r++) {
        if (r !== pivotRow && mat[r][col] === 1) {
          for (let c = 0; c < cols; c++) {
            mat[r][c] = (mat[r][c] + mat[pivotRow][c]) & 1;
          }
        }
      }
      pivotRow++;
    }

    return { rref: mat, pivotCols };
  }

  // Compute the GF(2) rank of matrix M.
  function rank(M) {
    return rrefGF2(M).rref.filter((row) => row.some((v) => v !== 0)).length;
  }

  // Nullspace ker(M) over GF(2): returns basis vectors v satisfying M·v = 0 mod 2.
  // Builds one basis vector per free (non-pivot) column by back-substituting RREF pivots.
  function nullspaceGF2(M) {
    const cols = M[0].length;
    const { rref: R, pivotCols } = rrefGF2(M);

    const freeCols = [];
    for (let c = 0; c < cols; c++) {
      if (!pivotCols.includes(c)) freeCols.push(c);
    }

    const basis = [];
    for (const fc of freeCols) {
      const v = new Array(cols).fill(0);
      v[fc] = 1;
      for (let i = 0; i < pivotCols.length; i++) {
        v[pivotCols[i]] = R[i][fc];
      }
      basis.push(v);
    }
    return basis;
  }

  // Horizontally stack two matrices [A | B].
  function hstack(A, B) {
    if (!A.length || !A[0] || A[0].length === 0) return clone(B);
    if (!B.length || !B[0] || B[0].length === 0) return clone(A);
    if (A.length !== B.length) {
      throw new Error(`hstack: row count mismatch (${A.length} vs ${B.length})`);
    }
    return A.map((row, i) => [...row, ...B[i]]);
  }

  // Vertically stack two matrices [A; B].
  function vstack(A, B) {
    if (A[0].length !== B[0].length) {
      throw new Error(`vstack: column count mismatch (${A[0].length} vs ${B[0].length})`);
    }
    return [...clone(A), ...clone(B)];
  }

  // Block-diagonal concatenation: [A 0; 0 B].
  // For CSS codes, X and Z stabilizers decouple into:
  //   H = [ Hx   0 ]   (top rows = pure X stabilizers)
  //       [  0  Hz ]   (bottom rows = pure Z stabilizers)
  function blockDiag(A, B) {
    const nA = A[0].length;
    const nB = B[0].length;
    const top = A.map((row) => [...row, ...new Array(nB).fill(0)]);
    const bot = B.map((row) => [...new Array(nA).fill(0), ...row]);
    return [...top, ...bot];
  }

  // Build symplectic PCM H = [Hx | Hz] (m × 2N).
  // Columns 0..N-1 are X components; columns N..2N-1 are Z components.
  function buildSymplectic(Hx, Hz) {
    return hstack(Hx, Hz);
  }

  // Build CSS block-diagonal symplectic PCM H = [Hx 0; 0 Hz] ((mx+mz) × 2N).
  // Used for dual-containing CSS (Hx = Hz) and non-dual CSS codes.
  function buildBlockDiag(Hx, Hz) {
    const mx = Hx.length;
    const N = Hx[0].length;
    const mz = Hz.length;
    return vstack(hstack(Hx, zeros(mx, N)), hstack(zeros(mz, N), Hz));
  }

  // Symplectic Inner Product (SIP) validation.
  // Two Pauli strings commute iff SIP(a, b) = (ax·bz + az·bx) mod 2 = 0.
  // Matrix form: Hx·Hz^T + Hz·Hx^T = 0 (mod 2) (reduces to Hx·Hz^T = 0 for CSS).
  function checkSIP(Hx, Hz) {
    const sip = add(mul(Hx, transpose(Hz)), mul(Hz, transpose(Hx)));
    return isZero(sip);
  }

  // Code Parameters [[N, K, r]] from assembled PCM H = [Hx | Hz] (m × 2N):
  //   N = cols(Hx)  (physical qubits)
  //   r = rank(H)   (independent stabilizer generators; handles redundant rows m > r)
  //   K = N - r     (logical qubits)
  function computeNKr(Hx, Hz) {
    const N = Hx[0].length;
    const r = rank(buildSymplectic(Hx, Hz));
    return { N, K: N - r, r };
  }

  // Standard Form, Logical Operators & Distance

  // Compute the mod-4 phase exponent p in {0, 1, 2, 3} of multiplying two N-qubit
  // Hermitian Pauli operators: P(hxA, hzA) · P(hxB, hzB) = i^p · P(hxA ⊕ hxB, hzA ⊕ hzB).
  // For commuting operators, p is always 0 (+1) or 2 (-1).
  function pauliMulPhase(hxA, hzA, hxB, hzB) {
    let phase = 0;
    for (let q = 0; q < hxA.length; q++) {
      const ax = hxA[q];
      const az = hzA[q];
      const bx = hxB[q];
      const bz = hzB[q];
      if ((ax === 0 && az === 0) || (bx === 0 && bz === 0) || (ax === bx && az === bz)) {
        continue;
      }
      if (
        (ax === 1 && az === 0 && bx === 1 && bz === 1) ||
        (ax === 1 && az === 1 && bx === 0 && bz === 1) ||
        (ax === 0 && az === 1 && bx === 1 && bz === 0)
      ) {
        phase = (phase + 1) & 3;
      } else {
        phase = (phase + 3) & 3;
      }
    }
    return phase;
  }

  // Gottesman Standard Form via symplectic Gaussian elimination on H = [Hx | Hz]:
  //
  //          ←── r ──→ ←─ N-K-r ─→ ←── K ──→   ←── r ──→ ←─ N-K-r ─→ ←── K ──→
  // H_st = [     I         A1        A2     |       B          C1          C2     ]  ← r rows
  //        [     0          0         0     |       D1          I          E2     ]  ← s = N-K-r rows
  //
  // Phase 1: RREF on Hx (cols 0..N-1), applying identical signed row ops to both hx and hz;
  //          permute r X-pivot columns to [0, r) so top-left Hx = I_r.
  // Phase 2: RREF on Hz for zero-Hx rows (cols r..N-1), propagating to top r rows' Hz;
  //          permute s Z-pivot columns to [r, r+s), leaving K data qubits in [r+s, N).
  //
  // colPerm[i] = original physical qubit index now at standard-form column i.
  // Returns { r, s, K, N, colPerm, hx_st, hz_st, signs, xSigns, zSigns, blocks: { A1, A2, B, C1, C2, D1, E2 } }.
  function toStandardForm(Hx, Hz) {
    const m = Hx.length;
    const N = Hx[0].length;

    let hx = clone(Hx);
    let hz = clone(Hz);
    const signs = new Array(m).fill(0);
    let colPerm = Array.from({ length: N }, (_, i) => i);

    function applyColPerm(order) {
      hx = hx.map((row) => order.map((c) => row[c]));
      hz = hz.map((row) => order.map((c) => row[c]));
      colPerm = order.map((c) => colPerm[c]);
    }

    // Phase 1: RREF on Hx block
    let pivotRow = 0;
    const xPivotCols = [];

    for (let col = 0; col < N && pivotRow < m; col++) {
      let found = -1;
      for (let row = pivotRow; row < m; row++) {
        if (hx[row][col] === 1) {
          found = row;
          break;
        }
      }
      if (found === -1) continue;

      [hx[pivotRow], hx[found]] = [hx[found], hx[pivotRow]];
      [hz[pivotRow], hz[found]] = [hz[found], hz[pivotRow]];
      [signs[pivotRow], signs[found]] = [signs[found], signs[pivotRow]];
      xPivotCols.push(col);

      for (let row = 0; row < m; row++) {
        if (row !== pivotRow && hx[row][col] === 1) {
          const phase = pauliMulPhase(hx[row], hz[row], hx[pivotRow], hz[pivotRow]);
          signs[row] ^= signs[pivotRow] ^ (phase === 2 ? 1 : 0);
          for (let c = 0; c < N; c++) {
            hx[row][c] ^= hx[pivotRow][c];
            hz[row][c] ^= hz[pivotRow][c];
          }
        }
      }
      pivotRow++;
    }

    const r = xPivotCols.length;
    const xFreeCols = Array.from({ length: N }, (_, i) => i).filter((c) => !xPivotCols.includes(c));
    applyColPerm([...xPivotCols, ...xFreeCols]);

    // Phase 2: RREF on Hz for zero-Hx rows
    let pivotRow2 = r;
    const zPivotCols = [];

    for (let col = r; col < N && pivotRow2 < m; col++) {
      let found = -1;
      for (let row = pivotRow2; row < m; row++) {
        if (hz[row][col] === 1) {
          found = row;
          break;
        }
      }
      if (found === -1) continue;

      [hx[pivotRow2], hx[found]] = [hx[found], hx[pivotRow2]];
      [hz[pivotRow2], hz[found]] = [hz[found], hz[pivotRow2]];
      [signs[pivotRow2], signs[found]] = [signs[found], signs[pivotRow2]];
      zPivotCols.push(col);

      for (let row = 0; row < m; row++) {
        if (row !== pivotRow2 && hz[row][col] === 1) {
          const phase = pauliMulPhase(hx[row], hz[row], hx[pivotRow2], hz[pivotRow2]);
          signs[row] ^= signs[pivotRow2] ^ (phase === 2 ? 1 : 0);
          for (let c = 0; c < N; c++) {
            hx[row][c] ^= hx[pivotRow2][c];
            hz[row][c] ^= hz[pivotRow2][c];
          }
        }
      }
      pivotRow2++;
    }

    const s = zPivotCols.length;
    const K = N - r - s;
    const zFreeCols = Array.from({ length: N - r }, (_, i) => r + i).filter((c) => !zPivotCols.includes(c));
    applyColPerm([
      ...Array.from({ length: r }, (_, i) => i),
      ...zPivotCols,
      ...zFreeCols,
    ]);

    // Extract standard-form sub-blocks:
    //   Top rows    [0, r):    Hx = [I  A1  A2],  Hz = [B   C1  C2]
    //   Bottom rows [r, r+s):  Hx = [0   0   0],  Hz = [D1   I  E2]
    const sliceCols = (rows, from, to) => rows.map((row) => row.slice(from, to));
    const topHx = hx.slice(0, r);
    const topHz = hz.slice(0, r);
    const botHz = hz.slice(r, r + s);

    const A1 = sliceCols(topHx, r, r + s);
    const A2 = sliceCols(topHx, r + s, N);
    const B = sliceCols(topHz, 0, r);
    const C1 = sliceCols(topHz, r, r + s);
    const C2 = sliceCols(topHz, r + s, N);
    const D1 = sliceCols(botHz, 0, r);
    const E2 = sliceCols(botHz, r + s, N);

    return {
      r,
      s,
      K,
      N,
      colPerm,
      hx_st: hx,
      hz_st: hz,
      signs,
      xSigns: signs.slice(0, r),
      zSigns: signs.slice(r, r + s),
      blocks: { A1, A2, B, C1, C2, D1, E2 },
    };
  }

  // Derive canonical logical operators X̄ and Z̄ from standard-form blocks:
  //
  //   X̄ = [ 0_{K×r}  E2^T_{K×s}  I_K  |  (E2^T·C1^T + C2^T)_{K×r}  0_{K×s}  0_{K×K} ]
  //   Z̄ = [ 0_{K×r}   0_{K×s}    0_K  |  A2^T_{K×r}                 0_{K×s}  I_K     ]
  //
  // Returns X_bar / Z_bar unpermuted back to physical qubit order via colPerm^{-1},
  // alongside standard-form X_bar_st / Z_bar_st.
  function deriveLogicals({ A2, C1, C2, E2 }, r, s, K, N, colPerm) {
    if (K === 0) {
      return { X_bar: [], Z_bar: [], X_bar_st: [], Z_bar_st: [] };
    }

    const A2T = transpose(A2);
    const C2T = transpose(C2);
    const E2T = s > 0 ? transpose(E2) : zeros(K, 0);
    const C1T = s > 0 ? transpose(C1) : zeros(0, r);

    const zKr = zeros(K, r);
    const zKs = zeros(K, s);
    const zKK = zeros(K, K);
    const IK = eye(K);

    const ZcorrX = s > 0 ? add(mul(E2T, C1T), C2T) : clone(C2T);

    const X_bar = hstack(
      hstack(hstack(zKr, E2T), IK),
      hstack(hstack(ZcorrX, zKs), zKK),
    );

    const Z_bar = hstack(
      hstack(hstack(zKr, zKs), zKK),
      hstack(hstack(A2T, zKs), IK),
    );

    const unpermute = (M) =>
      M.map((row) => {
        const orig = new Array(2 * N).fill(0);
        for (let i = 0; i < N; i++) {
          orig[colPerm[i]] = row[i];
          orig[colPerm[i] + N] = row[i + N];
        }
        return orig;
      });

    return {
      X_bar: unpermute(X_bar),
      Z_bar: unpermute(Z_bar),
      X_bar_st: X_bar,
      Z_bar_st: Z_bar,
    };
  }

  // Compute exact code distance by finding the minimum weight of a non-trivial logical operator:
  //   K > 0: d = min { weight(E) : E ∈ N(S) \ S }
  //   K = 0: d = min { weight(E) : E ∈ S \ {I} }  (stabilizer state distance)
  //
  // Reduces H_basis via RREF (eliminating redundant rows), packs symplectic vectors into 32-bit
  // masks, and switches between Gray-code coset enumeration (2K + r <= 18) and weight-increasing
  // search bounded by the Quantum Singleton Bound.
  function computeDistance(H_basis, X_bar, Z_bar) {
    const n =
      H_basis.length > 0 && H_basis[0]?.length
        ? H_basis[0].length / 2
        : X_bar.length > 0 && X_bar[0]?.length
          ? X_bar[0].length / 2
          : 0;
    if (n === 0) return 0;

    const K = X_bar.length;

    const { rref: stabRref, pivotCols } =
      H_basis.length > 0 ? rrefGF2(H_basis) : { rref: [], pivotCols: [] };
    const r = pivotCols.length;
    const stabBasis = stabRref.slice(0, r);

    const popcount = (x) => {
      x = x - ((x >>> 1) & 0x55555555);
      x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
      return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
    };

    const packRow = (row) => {
      let vx = 0;
      let vz = 0;
      for (let q = 0; q < n; q++) {
        if (row[q]) vx |= 1 << q;
        if (row[n + q]) vz |= 1 << q;
      }
      return [vx, vz];
    };

    const stabX = new Int32Array(r);
    const stabZ = new Int32Array(r);
    for (let i = 0; i < r; i++) {
      const [vx, vz] = packRow(stabBasis[i]);
      stabX[i] = vx;
      stabZ[i] = vz;
    }

    const isInStabilizer = (vx, vz) => {
      let rx = vx;
      let rz = vz;
      for (let i = 0; i < r; i++) {
        const pc = pivotCols[i];
        const bit = pc < n ? (rx >>> pc) & 1 : (rz >>> (pc - n)) & 1;
        if (bit) {
          rx ^= stabX[i];
          rz ^= stabZ[i];
        }
      }
      return rx === 0 && rz === 0;
    };

    const commutesWithStabilizers = (vx, vz) => {
      for (let i = 0; i < r; i++) {
        const symp = (vx & stabZ[i]) ^ (vz & stabX[i]);
        if (popcount(symp) & 1) return false;
      }
      return true;
    };

    // Stabilizer state (K = 0): minimum weight of a non-identity stabilizer in S \ {I}
    if (K === 0) {
      if (r === 0) return n;
      let minW = n;
      const total = 1 << r;
      let curX = 0;
      let curZ = 0;
      let prevGray = 0;
      for (let i = 1; i < total; i++) {
        const gray = i ^ (i >>> 1);
        const bitIdx = 31 - Math.clz32(gray ^ prevGray);
        curX ^= stabX[bitIdx];
        curZ ^= stabZ[bitIdx];
        prevGray = gray;
        const w = popcount(curX | curZ);
        if (w > 0 && w < minW) {
          minW = w;
          if (minW === 1) return 1;
        }
      }
      return minW;
    }

    if (r === 0) return 1;

    // Fast path 1: Gray-code coset enumeration when 2K + r <= 18
    if (2 * K + r <= 18) {
      const logicalGens = vstack(X_bar, Z_bar);
      const numLog = logicalGens.length;
      const logX = new Int32Array(numLog);
      const logZ = new Int32Array(numLog);
      for (let i = 0; i < numLog; i++) {
        const [vx, vz] = packRow(logicalGens[i]);
        logX[i] = vx;
        logZ[i] = vz;
      }

      const numStab = 1 << r;
      const allStabX = new Int32Array(numStab);
      const allStabZ = new Int32Array(numStab);
      let sx = 0;
      let sz = 0;
      let prevG = 0;
      for (let i = 1; i < numStab; i++) {
        const g = i ^ (i >>> 1);
        const b = 31 - Math.clz32(g ^ prevG);
        sx ^= stabX[b];
        sz ^= stabZ[b];
        prevG = g;
        allStabX[i] = sx;
        allStabZ[i] = sz;
      }

      let minDistance = n;
      const numCosets = 1 << numLog;
      let repX = 0;
      let repZ = 0;
      let prevCG = 0;
      for (let i = 1; i < numCosets; i++) {
        const cg = i ^ (i >>> 1);
        const b = 31 - Math.clz32(cg ^ prevCG);
        repX ^= logX[b];
        repZ ^= logZ[b];
        prevCG = cg;

        for (let sIdx = 0; sIdx < numStab; sIdx++) {
          const w = popcount((repX ^ allStabX[sIdx]) | (repZ ^ allStabZ[sIdx]));
          if (w < minDistance) {
            minDistance = w;
            if (minDistance === 1) return 1;
          }
        }
      }
      return minDistance;
    }

    // Fast path 2: Weight-increasing search bounded by the Quantum Singleton Bound
    const maxPossibleD = Math.min(n, Math.floor((n - K) / 2) + 1);
    const hasLogicalOfWeight = (targetW) => {
      let found = false;
      const dfs = (startQ, rem, vx, vz) => {
        if (found) return;
        if (rem === 0) {
          if (commutesWithStabilizers(vx, vz) && !isInStabilizer(vx, vz)) {
            found = true;
          }
          return;
        }
        const limit = n - rem;
        for (let q = startQ; q <= limit; q++) {
          const bit = 1 << q;
          dfs(q + 1, rem - 1, vx | bit, vz);
          if (found) return;
          dfs(q + 1, rem - 1, vx, vz | bit);
          if (found) return;
          dfs(q + 1, rem - 1, vx | bit, vz | bit);
          if (found) return;
        }
      };
      dfs(0, targetW, 0, 0);
      return found;
    };

    for (let w = 1; w <= maxPossibleD; w++) {
      if (hasLogicalOfWeight(w)) return w;
    }
    return maxPossibleD;
  }

  // Syndrome LUT
  //
  // By the stabilizer formalism, Pauli syndrome extraction reduces to GF(2):
  //   s_i = (Hx_i · ez + Hz_i · ex) mod 2
  // where ex[j] = 1 for X/Y errors and ez[j] = 1 for Y/Z errors (O(r·N) per error).

  // Enumerate all 3N + 1 single-qubit Pauli errors (including identity I…I).
  function enumerateSingleErrors(N) {
    const errors = [
      {
        label: "I".repeat(N),
        ex: new Array(N).fill(0),
        ez: new Array(N).fill(0),
      },
    ];
    for (const [p, ex, ez] of [["X", 1, 0], ["Y", 1, 1], ["Z", 0, 1]]) {
      for (let j = 0; j < N; j++) {
        const exV = new Array(N).fill(0);
        exV[j] = ex;
        const ezV = new Array(N).fill(0);
        ezV[j] = ez;
        errors.push({
          label: "I".repeat(j) + p + "I".repeat(N - j - 1),
          ex: exV,
          ez: ezV,
        });
      }
    }
    return errors;
  }

  // Compute the GF(2) syndrome bit vector s_i = (Hx_i · ez + Hz_i · ex) mod 2.
  function computeSyndrome(Hx, Hz, ex, ez) {
    const m = Hx.length;
    const N = Hx[0].length;
    return Array.from({ length: m }, (_, i) => {
      let bit = 0;
      for (let j = 0; j < N; j++) {
        bit ^= (Hx[i][j] & ez[j]) ^ (Hz[i][j] & ex[j]);
      }
      return bit;
    });
  }

  // Build the raw single-qubit syndrome table without degeneracy classification.
  function buildRawSyndromeLUT(Hx, Hz) {
    const N = Hx[0].length;
    return enumerateSingleErrors(N).map((e) => {
      const s = computeSyndrome(Hx, Hz, e.ex, e.ez);
      return { label: e.label, syndrome: s, syndromeStr: s.join("") };
    });
  }

  // Build single-qubit (t=1) syndrome LUT with Knill-Laflamme degeneracy classification:
  //   correction    — Pauli string to apply (first error mapped to this syndrome)
  //   degeneracy    — null if unique, else comma-joined peer labels sharing the syndrome
  //   isCorrectable — true if unique OR every peer pair (E_a, E_b) satisfies E_a·E_b ∈ S
  //   status        — "non-degenerate" | "degenerate" (correctable) | "uncorrectable" (collision ∉ S)
  // Returns { lut, hasDegeneracy, hasUncorrectable }.
  function buildSyndromeLUT(Hx, Hz) {
    const N = Hx[0].length;
    const errors = enumerateSingleErrors(N);

    const fullH = Hx.map((row, i) => [...row, ...Hz[i]]);
    const { rref: stabRref, pivotCols } = rrefGF2(fullH);

    function isInStabilizerGroup(exA, ezA, exB, ezB) {
      const vec = new Array(2 * N);
      for (let j = 0; j < N; j++) {
        vec[j] = exA[j] ^ exB[j];
        vec[N + j] = ezA[j] ^ ezB[j];
      }
      for (let row = 0; row < pivotCols.length; row++) {
        const pc = pivotCols[row];
        if (vec[pc] === 1) {
          for (let c = pc; c < 2 * N; c++) {
            vec[c] ^= stabRref[row][c];
          }
        }
      }
      return vec.every((b) => b === 0);
    }

    const entries = errors.map((e) => ({
      label: e.label,
      ex: e.ex,
      ez: e.ez,
      syndromeStr: computeSyndrome(Hx, Hz, e.ex, e.ez).join(""),
    }));

    const synMap = new Map();
    entries.forEach((e) => {
      if (!synMap.has(e.syndromeStr)) synMap.set(e.syndromeStr, []);
      synMap.get(e.syndromeStr).push(e);
    });

    const groupCorrectable = new Map();
    for (const [syn, group] of synMap.entries()) {
      if (group.length <= 1) {
        groupCorrectable.set(syn, true);
      } else {
        const ref = group[0];
        const allEquivModS = group
          .slice(1)
          .every((other) => isInStabilizerGroup(ref.ex, ref.ez, other.ex, other.ez));
        groupCorrectable.set(syn, allEquivModS);
      }
    }

    let hasDegeneracy = false;
    let hasUncorrectable = false;
    const lut = entries.map((e) => {
      const group = synMap.get(e.syndromeStr);
      const isShared = group.length > 1;
      const degeneracy = isShared
        ? group.filter((g) => g.label !== e.label).map((g) => g.label).join(", ")
        : null;
      const isCorrectable = groupCorrectable.get(e.syndromeStr);
      const status = !isShared
        ? "non-degenerate"
        : isCorrectable
          ? "degenerate"
          : "uncorrectable";
      if (isShared) hasDegeneracy = true;
      if (!isCorrectable) hasUncorrectable = true;
      return {
        label: e.label,
        syndromeStr: e.syndromeStr,
        correction: group[0].label,
        degeneracy,
        isCorrectable,
        status,
      };
    });

    return { lut, hasDegeneracy, hasUncorrectable };
  }

  // Check whether all single-qubit errors satisfy the Knill-Laflamme correction condition.
  function checkSingleErrorCorrection(lut, hasDegeneracy) {
    if (Array.isArray(lut) && lut.length > 0 && typeof lut[0].isCorrectable === "boolean") {
      return lut.every((e) => e.isCorrectable);
    }
    return !hasDegeneracy;
  }

  // Circuit Descriptors

  // Describe each stabilizer generator as a Pauli string and per-qubit gate list.
  function describeStabilizerCircuit(n, k, Hx, Hz) {
    const r = Hx.length;
    const generators = Hx.map((hxRow, i) => {
      const gates = [];
      const chars = [];
      for (let j = 0; j < n; j++) {
        const x = hxRow[j];
        const z = Hz[i][j];
        if (x === 1 && z === 1) {
          gates.push({ qubit: j, pauli: "Y" });
          chars.push("Y");
        } else if (x === 1) {
          gates.push({ qubit: j, pauli: "X" });
          chars.push("X");
        } else if (z === 1) {
          gates.push({ qubit: j, pauli: "Z" });
          chars.push("Z");
        } else {
          chars.push("I");
        }
      }
      return { index: i + 1, label: `g${i + 1}`, pauliStr: chars.join(""), gates };
    });
    return { n, k, r, generators };
  }

  // Build the Gottesman standard-form encoder gate sequence in physical qubit order:
  //   Phase 0: X on ancillas whose standard-form row acquired a -1 Pauli sign
  //   Phase 1: Controlled-X from data qubits (n-k..n-1) to Z-pivots (r..r+s-1) via E2
  //   Phase 2: H (and S if X_i = Z_i = 1) on X-pivots (0..r-1), then controlled-Pauli targets from [Hx_st | Hz_st]
  // Returns { n, k, r, s, steps, dataQubits }.
  function describeEncoderCircuit(n, k, r, s, E2, hx_st, hz_st, colPerm = null, xSigns = null, zSigns = null) {
    const steps = [];
    const phys = (q) => (colPerm && colPerm[q] !== undefined ? colPerm[q] : q);

    // Phase 0: Initialize ancillas whose standard-form row carries a -1 Pauli sign
    for (let i = 0; i < r; i++) {
      if (xSigns?.[i] === 1) steps.push({ type: "X", qubit: phys(i) });
    }
    for (let j = 0; j < s; j++) {
      if (zSigns?.[j] === 1) steps.push({ type: "X", qubit: phys(r + j) });
    }

    // Phase 1: Map data parities to Z-pivots via E2 block
    for (let i = 0; i < k; i++) {
      const targets = [];
      for (let j = 0; j < s; j++) {
        if (E2[j] && E2[j][i] === 1) {
          targets.push({ qubit: phys(r + j), pauli: "X" });
        }
      }
      if (targets.length > 0) {
        steps.push({ type: "MULTI_CTRL", control: phys(n - k + i), targets });
      }
    }

    // Phase 2: Stabilizer generation from X-pivots
    for (let i = 0; i < r; i++) {
      steps.push({ type: "H", qubit: phys(i) });
      if (hx_st[i]?.[i] === 1 && hz_st[i]?.[i] === 1) {
        steps.push({ type: "S", qubit: phys(i) });
      }

      const targets = [];
      for (let j = 0; j < n; j++) {
        if (i === j || (j > i && j < r)) continue;
        const x = hx_st[i] ? hx_st[i][j] : 0;
        const z = hz_st[i] ? hz_st[i][j] : 0;

        if (x === 1 && z === 1) {
          targets.push({ qubit: phys(j), pauli: "Y" });
        } else if (x === 1) {
          targets.push({ qubit: phys(j), pauli: "X" });
        } else if (z === 1) {
          targets.push({ qubit: phys(j), pauli: "Z" });
        }
      }
      if (targets.length > 0) {
        steps.push({ type: "MULTI_CTRL", control: phys(i), targets });
      }
    }

    const dataQubits = [];
    for (let i = 0; i < k; i++) {
      dataQubits.push(phys(n - k + i));
    }

    return { n, k, r, s, steps, dataQubits };
  }

  // Complex Hilbert-Space Simulation
  //
  // Explicit 2^N × 2^N complex statevector/operator pipeline (practical for N <= 12):
  //   1. buildStabilizerOps(Hx, Hz)     → [w_1, …, w_r]
  //   2. buildCodespaceProjector(ws, N) → w_all = ∏ (I + w_i) / 2
  //   3. buildKet0N(N)                  → |00…0⟩
  //   4. encodeKet0L(w_all, ket0N)      → normalize(w_all |00…0⟩) = |0_L⟩

  function cAdd([ar, ai], [br, bi]) {
    return [ar + br, ai + bi];
  }

  function cMul([ar, ai], [br, bi]) {
    return [ar * br - ai * bi, ar * bi + ai * br];
  }

  function cScale([r, i], s) {
    return [r * s, i * s];
  }

  function cAbs2([r, i]) {
    return r * r + i * i;
  }

  function cZeros(m, n) {
    return Array.from({ length: m }, () => Array.from({ length: n }, () => [0, 0]));
  }

  function cEye(n) {
    const M = cZeros(n, n);
    for (let i = 0; i < n; i++) M[i][i] = [1, 0];
    return M;
  }

  // Multiply two complex matrices A (m×k) and B (k×n).
  function cMatMul(A, B) {
    const m = A.length;
    const k = A[0].length;
    const n = B[0].length;
    const C = cZeros(m, n);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        for (let p = 0; p < k; p++) {
          C[i][j] = cAdd(C[i][j], cMul(A[i][p], B[p][j]));
        }
      }
    }
    return C;
  }

  // Compute the Kronecker product A ⊗ B of two complex matrices.
  function cKron(A, B) {
    const m = A.length;
    const n = A[0].length;
    const p = B.length;
    const q = B[0].length;
    const C = cZeros(m * p, n * q);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        for (let r = 0; r < p; r++) {
          for (let s = 0; s < q; s++) {
            C[i * p + r][j * q + s] = cMul(A[i][j], B[r][s]);
          }
        }
      }
    }
    return C;
  }

  // Multiply complex matrix A (m×n) by column vector v (length n).
  function cMatVec(A, v) {
    const m = A.length;
    const n = v.length;
    const res = Array.from({ length: m }, () => [0, 0]);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        res[i] = cAdd(res[i], cMul(A[i][j], v[j]));
      }
    }
    return res;
  }

  // Build the 2^N × 2^N complex stabilizer operator for a single symplectic row.
  function buildStabilizerOp(Hx_row, Hz_row) {
    const N = Hx_row.length;
    let op = null;
    for (let j = 0; j < N; j++) {
      const x = Hx_row[j];
      const z = Hz_row[j];
      let gate;
      if (x === 1 && z === 1) gate = PAULI_GATES.Y;
      else if (x === 1) gate = PAULI_GATES.X;
      else if (z === 1) gate = PAULI_GATES.Z;
      else gate = PAULI_GATES.I;
      op = op === null ? gate : cKron(op, gate);
    }
    return op;
  }

  // Build all r complex stabilizer operators from Hx and Hz.
  function buildStabilizerOps(Hx, Hz) {
    return Hx.map((row, i) => buildStabilizerOp(row, Hz[i]));
  }

  // Build the codespace projector ∏ (I + w_i) / 2.
  function buildCodespaceProjector(stabilizers, N) {
    const dim = 1 << N;
    let proj = cEye(dim);
    for (const w of stabilizers) {
      const Pi = cZeros(dim, dim);
      for (let i = 0; i < dim; i++) {
        for (let j = 0; j < dim; j++) {
          const identity = i === j ? [1, 0] : [0, 0];
          Pi[i][j] = cScale(cAdd(identity, w[i][j]), 0.5);
        }
      }
      proj = cMatMul(proj, Pi);
    }
    return proj;
  }

  // Build the N-qubit computational zero state |00…0⟩.
  function buildKet0N(N) {
    const dim = 1 << N;
    const ket = Array.from({ length: dim }, () => [0, 0]);
    ket[0] = [1, 0];
    return ket;
  }

  // Project |00…0⟩ onto the codespace and normalize to obtain |0_L⟩.
  function encodeKet0L(wAll, ket0N) {
    const ket = cMatVec(wAll, ket0N);
    const norm = Math.sqrt(ket.reduce((acc, c) => acc + cAbs2(c), 0));
    if (norm >= 1e-10) {
      return ket.map((c) => cScale(c, 1 / norm));
    }
    // Fallback when |00…0⟩ is orthogonal to the codespace: scan basis columns of wAll
    const dim = wAll.length;
    for (let col = 1; col < dim; col++) {
      const colVec = wAll.map((row) => row[col]);
      const colNorm = Math.sqrt(colVec.reduce((acc, c) => acc + cAbs2(c), 0));
      if (colNorm >= 1e-10) {
        return colVec.map((c) => cScale(c, 1 / colNorm));
      }
    }
    return ket;
  }

  return {
    MAX_QUBITS,
    PAULI_GATES,
    CODE_TYPES,
    PRESETS,
    parseMatrix,
    validateGF2,
    validateGF4,
    gf4ToSymplectic,
    zeros,
    eye,
    clone,
    add,
    mul,
    transpose,
    isZero,
    rrefGF2,
    rank,
    nullspaceGF2,
    hstack,
    vstack,
    blockDiag,
    buildSymplectic,
    buildBlockDiag,
    checkSIP,
    computeNKr,
    pauliMulPhase,
    toStandardForm,
    deriveLogicals,
    computeDistance,
    enumerateSingleErrors,
    computeSyndrome,
    buildRawSyndromeLUT,
    buildSyndromeLUT,
    checkSingleErrorCorrection,
    describeStabilizerCircuit,
    describeEncoderCircuit,
    buildStabilizerOp,
    buildStabilizerOps,
    buildCodespaceProjector,
    buildKet0N,
    encodeKet0L,
  };
})();
