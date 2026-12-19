// QUANTUM LABS — Entanglement Math
// Computes Von Neumann entropy, reduced density matrices, Wootters concurrence,
// Peres-Horodecki PPT negativity, 3-tangle, Scott Q1/Q2, and 4-tangle for 2–4 qubits.

export const EntanglementMath = (() => {
  "use strict";

  // Unified numerical tolerances matched to amplitude threshold eps_0 = 1e-7:
  // eigenvalues/weights scale as eps_0^2 (1e-14), PPT/concurrence as eps_0 (1e-7),
  // and Von Neumann entropy / mutual information as -eps_0^2 log2(eps_0^2) (~5e-13).
  const EIG_TOL = 1e-14;
  const PPT_TOL = 1e-7;
  const CONC_TOL = 2e-7;
  const CORR_TOL = 1e-13;
  const MAXIMAL_TOL = 5e-4;

  const TOLERANCES = Object.freeze({
    EIG_TOL,
    PPT_TOL,
    CONC_TOL,
    CORR_TOL,
    MAXIMAL_TOL,
  });

  // Canonical display labels shared across Entanglement Tracker and Entanglement Modal
  const CLASSIFICATION_LABELS = {
    SEPARABLE: "Separable",
    CORRELATED: "Correlated",
    BISEPARABLE: "Biseparable",
    ENTANGLED: "Entangled",
    "PARTIALLY ENTANGLED": "Partially Entangled",
    "MAXIMALLY ENTANGLED": "Maximally Entangled",
  };

  // Format a classification key for display
  function formatClassification(key) {
    return CLASSIFICATION_LABELS[key] || key;
  }

  // Numerically safe log2: returns 0 for values <= 0 (avoids -Infinity)
  function safeLog2(x) {
    return x <= EIG_TOL ? 0 : Math.log2(x);
  }

  // Binary Shannon entropy h(x) = -x log2(x) - (1-x) log2(1-x)
  function binaryEntropy(x) {
    const p = Math.max(0, Math.min(1, x));
    return -(p * safeLog2(p) + (1 - p) * safeLog2(1 - p));
  }

  // Complex arithmetic helpers
  function cMul(a, b) {
    return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  }
  function cAdd(a, b) {
    return [a[0] + b[0], a[1] + b[1]];
  }
  function cSub(a, b) {
    return [a[0] - b[0], a[1] - b[1]];
  }
  function cScale(a, s) {
    return [a[0] * s, a[1] * s];
  }
  function cProd4(a, b, c, d) {
    return cMul(cMul(a, b), cMul(c, d));
  }

  // Population count of an integer bitmask
  function popcount(x) {
    let c = 0;
    let v = x;
    while (v) {
      v &= v - 1;
      c++;
    }
    return c;
  }

  // Compute the 2x2 reduced density matrix for a single qubit by
  // tracing out all other qubits from the full state vector.
  // Returns flat array [rho00, rho01, rho10, rho11] with each entry [re, im].
  function reducedDensityMatrix(stateReal, stateImag, numQubits, targetQubit) {
    const size = 1 << numQubits;
    const bit = numQubits - 1 - targetQubit;
    const mask = 1 << bit;

    const rho = [
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
    ];

    for (let i = 0; i < size; i++) {
      const iRow = i & mask ? 1 : 0;
      for (let j = 0; j < size; j++) {
        if ((i ^ j) === mask || (i ^ j) === 0) {
          const jCol = j & mask ? 1 : 0;
          const idx = iRow * 2 + jCol;
          rho[idx][0] +=
            stateReal[i] * stateReal[j] + stateImag[i] * stateImag[j];
          rho[idx][1] +=
            stateImag[i] * stateReal[j] - stateReal[i] * stateImag[j];
        }
      }
    }
    return rho;
  }

  // Analytic eigenvalues of a 2x2 Hermitian matrix [[a, b], [b*, d]]
  function eigenvalues2x2(rho) {
    const a = rho[0][0];
    const d = rho[3][0];
    const bRe = 0.5 * (rho[1][0] + rho[2][0]);
    const bIm = 0.5 * (rho[1][1] - rho[2][1]);
    const bMag2 = bRe * bRe + bIm * bIm;
    const disc = Math.sqrt(Math.max(0, (a - d) * (a - d) + 4 * bMag2));
    const l1 = 0.5 * (a + d + disc);
    const det = Math.max(0, a * d - bMag2);
    const l2 = l1 > 1e-15 ? Math.max(0, det / l1) : 0;
    return [l1, l2];
  }

  // Align a normalized eigenvector's scalar U(1) global phase with a reference branch
  // (falling back to making the first significant amplitude real and positive).
  function alignVectorPhase(vecRe, vecIm, refRe = null, refIm = null) {
    const dim = vecRe.length;
    let cosPhase = 1;
    let sinPhase = 0;
    let aligned = false;

    if (refRe && refIm) {
      let dotRe = 0;
      let dotIm = 0;
      for (let k = 0; k < dim; k++) {
        dotRe += vecRe[k] * refRe[k] + vecIm[k] * refIm[k];
        dotIm += vecRe[k] * refIm[k] - vecIm[k] * refRe[k];
      }
      const mag = Math.hypot(dotRe, dotIm);
      if (mag > 1e-15) {
        cosPhase = dotRe / mag;
        sinPhase = dotIm / mag;
        aligned = true;
      }
    }

    if (!aligned) {
      for (let k = 0; k < dim; k++) {
        const mag = Math.hypot(vecRe[k], vecIm[k]);
        if (mag > 1e-9) {
          cosPhase = vecRe[k] / mag;
          sinPhase = -vecIm[k] / mag;
          break;
        }
      }
    }

    const outRe = new Array(dim);
    const outIm = new Array(dim);
    for (let k = 0; k < dim; k++) {
      const r = vecRe[k];
      const im = vecIm[k];
      outRe[k] = r * cosPhase - im * sinPhase;
      outIm[k] = r * sinPhase + im * cosPhase;
    }
    return { real: outRe, imag: outIm };
  }

  // O(N) partial trace and phase-aligned analytic principal eigenvector for a single qubit
  function getBlochState(stateReal, stateImag, numQubits, targetQubit) {
    const size = 1 << numQubits;
    const mask = 1 << (numQubits - 1 - targetQubit);

    let rho00 = 0,
      rho11 = 0,
      rho01_real = 0,
      rho01_imag = 0;
    let bestNormSq = 0;
    let bestR0 = 0,
      bestI0 = 0,
      bestR1 = 0,
      bestI1 = 0;

    for (let i = 0; i < size; i++) {
      if ((i & mask) === 0) {
        const j = i | mask;
        const r0 = stateReal[i],
          i0 = stateImag[i];
        const r1 = stateReal[j],
          i1 = stateImag[j];
        rho00 += r0 * r0 + i0 * i0;
        rho11 += r1 * r1 + i1 * i1;
        rho01_real += r0 * r1 + i0 * i1;
        rho01_imag += i0 * r1 - r0 * i1;

        const branchSq = r0 * r0 + i0 * i0 + r1 * r1 + i1 * i1;
        if (branchSq > bestNormSq) {
          bestNormSq = branchSq;
          bestR0 = r0;
          bestI0 = i0;
          bestR1 = r1;
          bestI1 = i1;
        }
      }
    }

    const purity = Math.max(
      0,
      Math.min(
        1,
        rho00 * rho00 +
          rho11 * rho11 +
          2 * (rho01_real * rho01_real + rho01_imag * rho01_imag),
      ),
    );

    if (numQubits === 1) {
      return {
        purity,
        a_real: stateReal[0] || 0,
        a_imag: stateImag[0] || 0,
        b_real: stateReal[1] || 0,
        b_imag: stateImag[1] || 0,
      };
    }

    // Extract the exact principal eigenvector of the 2x2 Hermitian reduced density matrix
    const bMag2 = rho01_real * rho01_real + rho01_imag * rho01_imag;
    const disc = Math.sqrt(Math.max(0, (rho00 - rho11) * (rho00 - rho11) + 4 * bMag2));
    const lambdaMax = 0.5 * (rho00 + rho11 + disc);

    let vRe0 = 0,
      vIm0 = 0,
      vRe1 = 0,
      vIm1 = 0;

    if (bMag2 <= 1e-30) {
      if (rho00 >= rho11) {
        vRe0 = 1;
      } else {
        vRe1 = 1;
      }
    } else if (rho00 >= rho11) {
      const v0 = lambdaMax - rho11;
      const v1Re = rho01_real;
      const v1Im = -rho01_imag;
      const norm = Math.hypot(v0, v1Re, v1Im);
      vRe0 = v0 / norm;
      vRe1 = v1Re / norm;
      vIm1 = v1Im / norm;
    } else {
      const bMag = Math.sqrt(bMag2);
      const scale = (lambdaMax - rho00) / bMag;
      const v0 = bMag;
      const v1Re = rho01_real * scale;
      const v1Im = -rho01_imag * scale;
      const norm = Math.hypot(v0, v1Re, v1Im);
      vRe0 = v0 / norm;
      vRe1 = v1Re / norm;
      vIm1 = v1Im / norm;
    }

    const phased = alignVectorPhase(
      [vRe0, vRe1],
      [vIm0, vIm1],
      bestNormSq > 1e-15 ? [bestR0, bestR1] : null,
      bestNormSq > 1e-15 ? [bestI0, bestI1] : null,
    );

    return {
      purity,
      a_real: phased.real[0],
      a_imag: phased.imag[0],
      b_real: phased.real[1],
      b_imag: phased.imag[1],
    };
  }

  // Von Neumann entropy for a single qubit
  function vonNeumannEntropy(stateReal, stateImag, numQubits, qubit) {
    const rho = reducedDensityMatrix(stateReal, stateImag, numQubits, qubit);
    const [l1, l2] = eigenvalues2x2(rho);
    return Math.max(0, -(l1 * safeLog2(l1) + l2 * safeLog2(l2)));
  }

  // Project |Psi> onto each computational basis state |e> of the traced-out environment.
  // Yields branches with weight > minWeight such that rho_S = sum_e |phi_e><phi_e|.
  function projectEnvironmentBranches(
    stateReal,
    stateImag,
    numQubits,
    keepQubits,
    minWeight = EIG_TOL,
  ) {
    const k = keepQubits.length;
    const subDim = 1 << k;
    const keepSet = new Set(keepQubits);
    const envQubits = [];
    for (let q = 0; q < numQubits; q++) {
      if (!keepSet.has(q)) {
        envQubits.push(q);
      }
    }
    const envCount = envQubits.length;
    const envDim = 1 << envCount;
    const branches = [];

    for (let e = 0; e < envDim; e++) {
      const vecReal = new Float64Array(subDim);
      const vecImag = new Float64Array(subDim);
      let weight = 0;

      for (let s = 0; s < subDim; s++) {
        let fullIdx = 0;
        for (let pos = 0; pos < k; pos++) {
          const bitVal = (s >> (k - 1 - pos)) & 1;
          if (bitVal) {
            fullIdx |= 1 << (numQubits - 1 - keepQubits[pos]);
          }
        }
        for (let ep = 0; ep < envCount; ep++) {
          const bitVal = (e >> (envCount - 1 - ep)) & 1;
          if (bitVal) {
            fullIdx |= 1 << (numQubits - 1 - envQubits[ep]);
          }
        }
        const re = stateReal[fullIdx] || 0;
        const im = stateImag[fullIdx] || 0;
        vecReal[s] = re;
        vecImag[s] = im;
        weight += re * re + im * im;
      }

      if (weight > minWeight) {
        branches.push({
          envBits: envCount > 0 ? e.toString(2).padStart(envCount, "0") : "",
          envQubits,
          vecReal,
          vecImag,
          weight,
        });
      }
    }

    return branches;
  }

  // Compute the 2^k x 2^k reduced density matrix for any ordered qubit subset
  function reducedDensityMatrixSubset(stateReal, stateImag, numQubits, qubits) {
    const k = qubits.length;
    const dim = 1 << k;
    const rho = Array.from({ length: dim * dim }, () => [0, 0]);
    const branches = projectEnvironmentBranches(
      stateReal,
      stateImag,
      numQubits,
      qubits,
      0,
    );

    for (const branch of branches) {
      const vr = branch.vecReal;
      const vi = branch.vecImag;
      for (let r = 0; r < dim; r++) {
        const rr = vr[r],
          ri = vi[r];
        if (rr === 0 && ri === 0) {
          continue;
        }
        for (let c = 0; c < dim; c++) {
          const cr = vr[c],
            ci = vi[c];
          if (cr === 0 && ci === 0) {
            continue;
          }
          const idx = r * dim + c;
          rho[idx][0] += rr * cr + ri * ci;
          rho[idx][1] += ri * cr - rr * ci;
        }
      }
    }

    return rho;
  }

  // Compute the 4x4 reduced density matrix for a qubit pair (qA, qB)
  function reducedDensityMatrix2(stateReal, stateImag, numQubits, qA, qB) {
    return reducedDensityMatrixSubset(stateReal, stateImag, numQubits, [qA, qB]);
  }

  // Frobenius purity Tr(rho^2) = sum_{r,c} |rho_{rc}|^2 for a Hermitian dim x dim matrix
  function matrixPurity(rho, dim) {
    let sum = 0;
    for (let i = 0; i < dim * dim; i++) {
      sum += rho[i][0] * rho[i][0] + rho[i][1] * rho[i][1];
    }
    return Math.max(0, Math.min(1, sum));
  }

  // Cyclic Jacobi diagonalization of a 2d x 2d real symmetric embedding of a d x d
  // complex Hermitian matrix K = [[Re(rho), -Im(rho)], [Im(rho), Re(rho)]].
  // Returns sorted eigenvalues and (optionally) orthonormal complex eigenvectors.
  function eigendecomposeHermitian(rho, dim, clampNonNeg = true, needVectors = false) {
    const N = dim * 2;
    const K = Array.from({ length: N }, () => new Float64Array(N));
    const V = needVectors
      ? Array.from({ length: N }, (_, i) => {
          const col = new Float64Array(N);
          col[i] = 1;
          return col;
        })
      : null;

    // Symmetrize Hermitian input cleanly into K
    for (let r = 0; r < dim; r++) {
      for (let c = r; c < dim; c++) {
        const re = 0.5 * (rho[r * dim + c][0] + rho[c * dim + r][0]);
        const im =
          r === c ? 0 : 0.5 * (rho[r * dim + c][1] - rho[c * dim + r][1]);
        K[r][c] = re;
        K[c][r] = re;
        K[r + dim][c + dim] = re;
        K[c + dim][r + dim] = re;
        K[r][c + dim] = -im;
        K[c + dim][r] = -im;
        K[r + dim][c] = im;
        K[c][r + dim] = im;
      }
    }

    const maxSweeps = 50;
    for (let sweep = 0; sweep < maxSweeps; sweep++) {
      let rotated = false;
      for (let p = 0; p < N; p++) {
        for (let q = p + 1; q < N; q++) {
          const apq = K[p][q];
          const absApq = Math.abs(apq);
          const app = K[p][p];
          const aqq = K[q][q];
          const relTol = 1e-15 * (Math.abs(app) + Math.abs(aqq));
          if (absApq <= Math.max(1e-30, relTol)) {
            continue;
          }
          rotated = true;

          const phi = (aqq - app) / (2 * apq);
          const t =
            (phi >= 0 ? 1 : -1) / (Math.abs(phi) + Math.sqrt(1 + phi * phi));
          const c = 1 / Math.sqrt(1 + t * t);
          const s = t * c;
          const tau = s / (1 + c);

          K[p][p] = app - t * apq;
          K[q][q] = aqq + t * apq;
          K[p][q] = 0;
          K[q][p] = 0;

          for (let i = 0; i < N; i++) {
            if (i !== p && i !== q) {
              const kip = K[i][p];
              const kiq = K[i][q];
              K[i][p] = kip - s * (kiq + tau * kip);
              K[p][i] = K[i][p];
              K[i][q] = kiq + s * (kip - tau * kiq);
              K[q][i] = K[i][q];
            }
          }

          if (needVectors) {
            for (let i = 0; i < N; i++) {
              const vip = V[i][p];
              const viq = V[i][q];
              V[i][p] = vip - s * (viq + tau * vip);
              V[i][q] = viq + s * (vip - tau * viq);
            }
          }
        }
      }

      if (!rotated) {
        break;
      }
    }

    const indexed = [];
    for (let i = 0; i < N; i++) {
      const val = clampNonNeg ? Math.max(0, K[i][i]) : K[i][i];
      indexed.push({ val, col: i });
    }
    indexed.sort((a, b) => b.val - a.val);

    // Every complex eigenvalue appears with multiplicity 2 in the 2d x 2d real embedding
    const eigenvalues = [];
    for (let k = 0; k < dim; k++) {
      eigenvalues.push((indexed[2 * k].val + indexed[2 * k + 1].val) / 2);
    }
    if (!needVectors) {
      return { eigenvalues, eigenvectors: null };
    }

    // Extract d orthonormal complex eigenvectors via two-pass modified Gram-Schmidt.
    // By trace of the orthogonal projector on any 2M-dim real eigenspace, at least one column
    // retains normSq >= 1 / dim, whereas redundant i|v> partners collapse to ~0 (< 1e-24).
    const indepTol = 0.25 / dim;
    const eigenvectors = [];

    for (let idx = 0; idx < N && eigenvectors.length < dim; idx++) {
      const col = indexed[idx].col;
      const zr = new Float64Array(dim);
      const zi = new Float64Array(dim);
      for (let r = 0; r < dim; r++) {
        zr[r] = V[r][col];
        zi[r] = V[r + dim][col];
      }

      // Two passes of Gram-Schmidt against previously accepted complex eigenvectors
      for (let pass = 0; pass < 2; pass++) {
        for (const qv of eigenvectors) {
          let dotR = 0,
            dotI = 0;
          for (let r = 0; r < dim; r++) {
            dotR += qv.re[r] * zr[r] + qv.im[r] * zi[r];
            dotI += qv.re[r] * zi[r] - qv.im[r] * zr[r];
          }
          for (let r = 0; r < dim; r++) {
            zr[r] -= dotR * qv.re[r] - dotI * qv.im[r];
            zi[r] -= dotR * qv.im[r] + dotI * qv.re[r];
          }
        }
      }

      let normSq = 0;
      for (let r = 0; r < dim; r++) {
        normSq += zr[r] * zr[r] + zi[r] * zi[r];
      }
      if (normSq > indepTol) {
        const norm = Math.sqrt(normSq);
        for (let r = 0; r < dim; r++) {
          zr[r] /= norm;
          zi[r] /= norm;
        }
        eigenvectors.push({ re: zr, im: zi });
      }
    }

    // Fallback: complete orthonormal basis if needed
    for (let e = 0; e < dim && eigenvectors.length < dim; e++) {
      const zr = new Float64Array(dim);
      const zi = new Float64Array(dim);
      zr[e] = 1;
      for (let pass = 0; pass < 2; pass++) {
        for (const qv of eigenvectors) {
          let dotR = 0,
            dotI = 0;
          for (let r = 0; r < dim; r++) {
            dotR += qv.re[r] * zr[r] + qv.im[r] * zi[r];
            dotI += qv.re[r] * zi[r] - qv.im[r] * zr[r];
          }
          for (let r = 0; r < dim; r++) {
            zr[r] -= dotR * qv.re[r] - dotI * qv.im[r];
            zi[r] -= dotR * qv.im[r] + dotI * qv.re[r];
          }
        }
      }
      let normSq = 0;
      for (let r = 0; r < dim; r++) {
        normSq += zr[r] * zr[r] + zi[r] * zi[r];
      }
      if (normSq > indepTol) {
        const norm = Math.sqrt(normSq);
        for (let r = 0; r < dim; r++) {
          zr[r] /= norm;
          zi[r] /= norm;
        }
        eigenvectors.push({ re: zr, im: zi });
      }
    }

    return { eigenvalues, eigenvectors };
  }

  // Deterministic eigenvalues of a dim x dim Hermitian matrix (dim = 2, 4, 8)
  function eigenvaluesHermitian(rho, dim, clampNonNeg = true) {
    if (dim === 2) {
      const eigs = eigenvalues2x2(rho);
      return clampNonNeg ? eigs.map((v) => Math.max(0, v)) : eigs;
    }
    return eigendecomposeHermitian(rho, dim, clampNonNeg, false).eigenvalues;
  }

  // Eigenvalues of a 4x4 Hermitian matrix
  function eigenvalues4x4(rho, clampNonNeg = true) {
    return eigenvaluesHermitian(rho, 4, clampNonNeg);
  }

  // Von Neumann entropy from an eigenvalue list
  function entropyFromEigenvalues(eigs) {
    let s = 0;
    for (const l of eigs) {
      if (l > EIG_TOL) {
        s -= l * Math.log2(l);
      }
    }
    return Math.max(0, s);
  }

  // Von Neumann entropy for a 2-qubit subsystem
  function vonNeumannEntropy2(stateReal, stateImag, numQubits, qA, qB) {
    const rho = reducedDensityMatrix2(stateReal, stateImag, numQubits, qA, qB);
    return entropyFromEigenvalues(eigenvalues4x4(rho, true));
  }

  // Partial transpose of a k-qubit density matrix with respect to local positions in [0..k-1]
  function partialTransposeSubset(rho, k, transposePositions) {
    const dim = 1 << k;
    let tMask = 0;
    for (const pos of transposePositions) {
      tMask |= 1 << (k - 1 - pos);
    }
    const keepMask = (dim - 1) ^ tMask;
    const pt = Array.from({ length: dim * dim }, () => [0, 0]);

    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        const oldR = (r & keepMask) | (c & tMask);
        const oldC = (c & keepMask) | (r & tMask);
        const oldIdx = oldR * dim + oldC;
        const newIdx = r * dim + c;
        pt[newIdx][0] = rho[oldIdx][0];
        pt[newIdx][1] = rho[oldIdx][1];
      }
    }
    return pt;
  }

  // Peres-Horodecki PPT criterion, Negativity, and Logarithmic Negativity
  function computePPTSubset(rho, k, transposePositions) {
    const dim = 1 << k;
    const rhoPT = partialTransposeSubset(rho, k, transposePositions);
    const eigsPT = eigenvaluesHermitian(rhoPT, dim, false);
    let rawNegativity = 0;
    for (const l of eigsPT) {
      if (l < -EIG_TOL) {
        rawNegativity += -l;
      }
    }
    const isEntangled = rawNegativity > PPT_TOL;
    const negativity = isEntangled ? rawNegativity : 0;
    const minEig = isEntangled ? eigsPT[dim - 1] : Math.max(0, eigsPT[dim - 1]);
    const logNegativity = Math.log2(2 * negativity + 1);

    return {
      rhoPT,
      eigsPT,
      minEig,
      negativity,
      logNegativity,
      isEntangled,
    };
  }

  // Peres-Horodecki PPT criterion for a 2-qubit 4x4 density matrix (transpose on qubit B)
  function computePPT(rho) {
    return computePPTSubset(rho, 2, [1]);
  }

  // Complex matrix multiplication C = A * B for flat dim x dim arrays of [re, im]
  function matMulComplex(A, B, dim) {
    const C = Array.from({ length: dim * dim }, () => [0, 0]);
    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        let re = 0,
          im = 0;
        for (let k = 0; k < dim; k++) {
          const a = A[r * dim + k];
          const b = B[k * dim + c];
          re += a[0] * b[0] - a[1] * b[1];
          im += a[0] * b[1] + a[1] * b[0];
        }
        C[r * dim + c][0] = re;
        C[r * dim + c][1] = im;
      }
    }
    return C;
  }

  // Exact Wootters Concurrence C(rho) and Entanglement of Formation E_F(rho) for any 2-qubit state.
  // Uses the Hermitian positive semi-definite form M = sqrt(rho) * rho_tilde * sqrt(rho).
  function computeConcurrence(rhoAB) {
    const dim = 4;
    // sigma_y (x) sigma_y maps |x> -> (-1)^wt(x) * (-1) |3-x>, i.e. anti-diagonal [0,0,0,-1], [0,0,1,0], [0,1,0,0], [-1,0,0,0]
    const syySign = [-1, 1, 1, -1];
    const rhoTilde = Array.from({ length: 16 }, () => [0, 0]);
    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        const sign = syySign[r] * syySign[c];
        const src = rhoAB[(3 - r) * dim + (3 - c)];
        // Complex conjugate of rhoAB
        rhoTilde[r * dim + c][0] = sign * src[0];
        rhoTilde[r * dim + c][1] = -sign * src[1];
      }
    }

    const { eigenvalues, eigenvectors } = eigendecomposeHermitian(
      rhoAB,
      dim,
      true,
      true,
    );

    // Construct Hermitian sqrt(rho) = sum_k sqrt(lambda_k) |v_k><v_k|
    const sqrtRho = Array.from({ length: 16 }, () => [0, 0]);
    for (let k = 0; k < dim; k++) {
      if (eigenvalues[k] <= 1e-15) {
        continue;
      }
      const s = Math.sqrt(eigenvalues[k]);
      const v = eigenvectors[k];
      for (let r = 0; r < dim; r++) {
        for (let c = 0; c < dim; c++) {
          const idx = r * dim + c;
          sqrtRho[idx][0] += s * (v.re[r] * v.re[c] + v.im[r] * v.im[c]);
          sqrtRho[idx][1] += s * (v.im[r] * v.re[c] - v.re[r] * v.im[c]);
        }
      }
    }

    const M = matMulComplex(matMulComplex(sqrtRho, rhoTilde, dim), sqrtRho, dim);
    const mEigs = eigenvaluesHermitian(M, dim, true);
    const rawSingular = mEigs.map((v) => (v <= 1e-15 ? 0 : Math.sqrt(v)));
    const singularValues =
      rawSingular[0] <= CONC_TOL ? [0, 0, 0, 0] : rawSingular;
    const rawConc = Math.max(
      0,
      Math.min(
        1,
        singularValues[0] -
          singularValues[1] -
          singularValues[2] -
          singularValues[3],
      ),
    );
    const concurrence = rawConc > CONC_TOL ? rawConc : 0;
    const oneMinusC2 = Math.max(0, 1 - concurrence * concurrence);
    const x = 0.5 * (1 + (oneMinusC2 <= 1e-15 ? 0 : Math.sqrt(oneMinusC2)));
    const entanglementOfFormation = concurrence > 0 ? binaryEntropy(x) : 0;

    return {
      rhoTilde,
      singularValues,
      concurrence,
      entanglementOfFormation,
    };
  }

  // Exact Coffman-Kundu-Wootters 3-tangle tau_3 = 4|d1 - 2*d2 + 4*d3| for a 3-qubit pure state
  function computeThreeTangle(stateReal, stateImag) {
    const a = Array.from({ length: 8 }, (_, i) => [
      stateReal[i] || 0,
      stateImag[i] || 0,
    ]);

    const d1 = [
      cProd4(a[0], a[0], a[7], a[7]),
      cProd4(a[1], a[1], a[6], a[6]),
      cProd4(a[2], a[2], a[5], a[5]),
      cProd4(a[4], a[4], a[3], a[3]),
    ].reduce(cAdd, [0, 0]);

    const d2 = [
      cProd4(a[0], a[7], a[3], a[4]),
      cProd4(a[0], a[7], a[5], a[2]),
      cProd4(a[0], a[7], a[6], a[1]),
      cProd4(a[3], a[4], a[5], a[2]),
      cProd4(a[3], a[4], a[6], a[1]),
      cProd4(a[5], a[2], a[6], a[1]),
    ].reduce(cAdd, [0, 0]);

    const d3 = cAdd(
      cProd4(a[0], a[6], a[5], a[3]),
      cProd4(a[7], a[1], a[2], a[4]),
    );

    const comb = cAdd(cSub(d1, cScale(d2, 2)), cScale(d3, 4));
    const rawTau3 = Math.min(1, 4 * Math.hypot(comb[0], comb[1]));
    const tau3 = rawTau3 > EIG_TOL ? rawTau3 : 0;

    return { tau3, d1, d2, d3 };
  }

  // Exact Wong-Christensen / Luque-Thibon 4-tangle tau_4 = |<Psi*|sigma_y^(x4)|Psi>|^2
  // for a 4-qubit pure state: sum_{x=0}^{15} (-1)^wt(x) c_x c_{15-x}.
  function computeFourTangle(stateReal, stateImag) {
    let sumRe = 0,
      sumIm = 0;
    const terms = [];

    for (let x = 0; x < 8; x++) {
      const comp = 15 - x;
      const sign = popcount(x) % 2 === 0 ? 1 : -1;
      const a = [stateReal[x] || 0, stateImag[x] || 0];
      const b = [stateReal[comp] || 0, stateImag[comp] || 0];
      const prod = cMul(a, b);
      // Both x and 15-x have the same Hamming weight parity (wt(x)+wt(15-x)=4)
      const contribRe = 2 * sign * prod[0];
      const contribIm = 2 * sign * prod[1];
      sumRe += contribRe;
      sumIm += contribIm;
      if (Math.hypot(contribRe, contribIm) > PPT_TOL) {
        terms.push({
          x,
          comp,
          sign,
          a,
          b,
          contrib: [contribRe, contribIm],
        });
      }
    }

    const rawTau4 = Math.min(1, sumRe * sumRe + sumIm * sumIm);
    const tau4 = rawTau4 > EIG_TOL ? rawTau4 : 0;
    return { tau4, sum: [sumRe, sumIm], terms: tau4 > 0 ? terms : [] };
  }

  // Compute full pairwise derivation data for a qubit pair (qA, qB)
  function computePairDerivation(stateReal, stateImag, numQubits, qA, qB) {
    const rhoA = reducedDensityMatrix(stateReal, stateImag, numQubits, qA);
    const eigsA = eigenvalues2x2(rhoA);
    const sA = entropyFromEigenvalues(eigsA);
    const purityA = matrixPurity(rhoA, 2);
    const detA = Math.max(0, eigsA[0] * eigsA[1]);

    const rhoB = reducedDensityMatrix(stateReal, stateImag, numQubits, qB);
    const eigsB = eigenvalues2x2(rhoB);
    const sB = entropyFromEigenvalues(eigsB);
    const purityB = matrixPurity(rhoB, 2);
    const detB = Math.max(0, eigsB[0] * eigsB[1]);

    const branches = projectEnvironmentBranches(stateReal, stateImag, numQubits, [
      qA,
      qB,
    ]);
    const rhoAB = reducedDensityMatrix2(stateReal, stateImag, numQubits, qA, qB);
    const eigsAB = eigenvalues4x4(rhoAB, true);
    const sAB = entropyFromEigenvalues(eigsAB);
    const purityAB = matrixPurity(rhoAB, 4);

    const mutualInfo = Math.max(0, sA + sB - sAB);
    const condA_givenB = sAB - sB;
    const condB_givenA = sAB - sA;

    const ppt = computePPT(rhoAB);
    const wootters = computeConcurrence(rhoAB);
    const isEntangled = ppt.isEntangled || wootters.concurrence > CONC_TOL;
    const hasCorrelation = isEntangled || mutualInfo > CORR_TOL;
    const correlationDegree = Math.min(1, Math.max(0, mutualInfo / 2));
    const entanglementDegree = isEntangled ? wootters.concurrence : 0;

    let classification = "SEPARABLE";
    let statusKind = "separable";
    if (isEntangled) {
      statusKind = "entangled";
      classification =
        wootters.concurrence * wootters.concurrence > 1 - MAXIMAL_TOL &&
        ppt.isEntangled
          ? "MAXIMALLY ENTANGLED"
          : "PARTIALLY ENTANGLED";
    } else if (hasCorrelation) {
      classification = "CORRELATED";
      statusKind = "correlated";
    }

    return {
      qA,
      qB,
      branches,
      rhoA,
      eigsA,
      sA,
      purityA,
      detA,
      rhoB,
      eigsB,
      sB,
      purityB,
      detB,
      rhoAB,
      eigsAB,
      sAB,
      purityAB,
      mutualInfo,
      condA_givenB,
      condB_givenA,
      rhoPT: ppt.rhoPT,
      eigsPT: ppt.eigsPT,
      minPPTEig: ppt.minEig,
      negativity: ppt.negativity,
      logNegativity: ppt.logNegativity,
      pptEntangled: ppt.isEntangled,
      rhoTilde: wootters.rhoTilde,
      woottersValues: wootters.singularValues,
      concurrence: wootters.concurrence,
      entanglementOfFormation: wootters.entanglementOfFormation,
      isEntangled,
      hasCorrelation,
      entanglementDegree,
      correlationDegree,
      classification,
      statusKind,
    };
  }

  // Summary metrics for a qubit pair (qA, qB)
  function computePairMetrics(stateReal, stateImag, numQubits, qA, qB) {
    const d = computePairDerivation(stateReal, stateImag, numQubits, qA, qB);
    const cleanSigned = (v) => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3);

    return {
      sA: d.sA.toFixed(3),
      sB: d.sB.toFixed(3),
      sAB: d.sAB.toFixed(3),
      mutualInfo: d.mutualInfo.toFixed(3),
      mutualInfoRaw: d.mutualInfo,
      condA_givenB: cleanSigned(d.condA_givenB),
      condB_givenA: cleanSigned(d.condB_givenA),
      condA_givenBRaw: d.condA_givenB,
      condB_givenARaw: d.condB_givenA,
      minPPTEig: cleanSigned(d.minPPTEig),
      minPPTEigRaw: d.minPPTEig,
      negativity: d.negativity.toFixed(3),
      negativityRaw: d.negativity,
      logNegativity: d.logNegativity.toFixed(3),
      concurrence: d.concurrence.toFixed(3),
      concurrenceRaw: d.concurrence,
      entanglementOfFormation: d.entanglementOfFormation.toFixed(3),
      purityA: d.purityA.toFixed(3),
      purityB: d.purityB.toFixed(3),
      purityAB: d.purityAB.toFixed(3),
      isEntangled: d.isEntangled,
      hasCorrelation: d.hasCorrelation,
      entanglementDegree: d.entanglementDegree,
      correlationDegree: d.correlationDegree,
      pptEntangled: d.pptEntangled,
      classification: d.classification,
      statusKind: d.statusKind,
    };
  }

  // Compute full tripartite (3-qubit) derivation for any 3-qubit subset (qA, qB, qC)
  function computeTripletDerivation(stateReal, stateImag, numQubits, qA, qB, qC) {
    const qubits = [qA, qB, qC];
    const branches = projectEnvironmentBranches(
      stateReal,
      stateImag,
      numQubits,
      qubits,
    );
    const rhoABC = reducedDensityMatrixSubset(
      stateReal,
      stateImag,
      numQubits,
      qubits,
    );
    const purityABC = matrixPurity(rhoABC, 8);
    // Always diagonalize rhoABC dynamically (never skip eigendecomposition or assume purity)
    const { eigenvalues: eigsABC, eigenvectors: vecsABC } =
      eigendecomposeHermitian(rhoABC, 8, true, true);
    const sABC = entropyFromEigenvalues(eigsABC);
    const rankABC = eigsABC.filter((l) => l > EIG_TOL).length;
    const isPure = numQubits === 3 || rankABC <= 1;

    // Single-qubit and pairwise entropies within the triplet
    const singleEntropies = [];
    const singleSchmidtRanks = [];
    for (const q of qubits) {
      const rhoQ = reducedDensityMatrix(stateReal, stateImag, numQubits, q);
      const eigsQ = eigenvalues2x2(rhoQ);
      singleEntropies.push(entropyFromEigenvalues(eigsQ));
      singleSchmidtRanks.push(eigsQ.filter((l) => l > EIG_TOL).length);
    }
    const pairCombos = [
      [qA, qB],
      [qA, qC],
      [qB, qC],
    ];
    const pairEntropies = pairCombos.map(([u, v]) =>
      vonNeumannEntropy2(stateReal, stateImag, numQubits, u, v),
    );

    const totalCorrelation = Math.max(
      0,
      singleEntropies[0] + singleEntropies[1] + singleEntropies[2] - sABC,
    );
    // Quantum interaction information I_3 = S(A)+S(B)+S(C)-S(AB)-S(AC)-S(BC)+S(ABC)
    const interactionInfo =
      singleEntropies[0] +
      singleEntropies[1] +
      singleEntropies[2] -
      pairEntropies[0] -
      pairEntropies[1] -
      pairEntropies[2] +
      sABC;

    // 1-vs-2 mutual informations I(q_k : rest) and partial-transpose negativities
    const cuts = qubits.map((q, idx) => {
      const otherIdx = [0, 1, 2].filter((i) => i !== idx);
      const otherQubits = otherIdx.map((i) => qubits[i]);
      const pairIdx = 2 - idx;
      const sOther = pairEntropies[pairIdx];
      const mutual = Math.max(0, singleEntropies[idx] + sOther - sABC);
      const rawCond = sABC - sOther;
      const condEntropy = Math.abs(rawCond) < CORR_TOL ? 0 : rawCond;
      const ppt = computePPTSubset(rhoABC, 3, [idx]);
      return {
        qubit: q,
        other: otherQubits,
        entropy: singleEntropies[idx],
        schmidtRank: singleSchmidtRanks[idx],
        otherEntropy: sOther,
        mutualInfo: mutual,
        condEntropy,
        minPPTEig: ppt.minEig,
        negativity: ppt.negativity,
        logNegativity: ppt.logNegativity,
        isNPT: ppt.isEntangled,
      };
    });

    const tripartiteNegativity = Math.cbrt(
      cuts[0].negativity * cuts[1].negativity * cuts[2].negativity,
    );
    const maxNegativity = Math.max(
      cuts[0].negativity,
      cuts[1].negativity,
      cuts[2].negativity,
    );
    const nptCutCount = cuts.filter((c) => c.isNPT).length;

    // Extract pure 3-qubit state vector from rhoABC principal eigenvector when pure
    let pureState = null;
    let threeTangle = null;
    let ckwMonogamy = null;

    if (isPure) {
      let vecR, vecI;
      if (numQubits === 3 && qA === 0 && qB === 1 && qC === 2) {
        let normSq = 0;
        for (let i = 0; i < 8; i++) {
          const r = stateReal[i] || 0;
          const im = stateImag[i] || 0;
          normSq += r * r + im * im;
        }
        const norm = normSq > 1e-15 ? Math.sqrt(normSq) : 1;
        vecR = Array.from({ length: 8 }, (_, i) => (stateReal[i] || 0) / norm);
        vecI = Array.from({ length: 8 }, (_, i) => (stateImag[i] || 0) / norm);
      } else {
        let domBranch = null;
        for (const branch of branches) {
          if (!domBranch || branch.weight > domBranch.weight) {
            domBranch = branch;
          }
        }
        const phased = alignVectorPhase(
          vecsABC[0].re,
          vecsABC[0].im,
          domBranch ? domBranch.vecReal : null,
          domBranch ? domBranch.vecImag : null,
        );
        vecR = phased.real;
        vecI = phased.imag;
      }
      pureState = { real: vecR, imag: vecI };
      threeTangle = computeThreeTangle(vecR, vecI);

      // CKW monogamy: C_{A(BC)}^2 = 4 det(rho_A) = C_{AB}^2 + C_{AC}^2 + tau_3
      const rhoA = reducedDensityMatrix(vecR, vecI, 3, 0);
      const detA = Math.max(
        0,
        rhoA[0][0] * rhoA[3][0] -
          (rhoA[1][0] * rhoA[1][0] + rhoA[1][1] * rhoA[1][1]),
      );
      const cABCSq = Math.min(1, 4 * detA);
      const cAB = computeConcurrence(reducedDensityMatrix2(vecR, vecI, 3, 0, 1))
        .concurrence;
      const cAC = computeConcurrence(reducedDensityMatrix2(vecR, vecI, 3, 0, 2))
        .concurrence;
      ckwMonogamy = {
        cABCSq,
        cABSq: cAB * cAB,
        cACSq: cAC * cAC,
        tau3: threeTangle.tau3,
      };
    }

    const envQubits = branches[0]?.envQubits || [];
    const tracedQubit = envQubits.length === 1 ? envQubits[0] : null;

    // Determine exact 3-qubit classification
    let classification = "SEPARABLE";
    let statusKind = "separable";
    let description = "Separable product state — all three qubits are independent.";
    let factors = [[qA], [qB], [qC]];

    if (isPure) {
      const entCuts = cuts.filter((c) => c.schmidtRank > 1);
      if (entCuts.length === 0) {
        classification = "SEPARABLE";
        statusKind = "separable";
        factors = [[qA], [qB], [qC]];
      } else if (entCuts.length < 3) {
        classification = "BISEPARABLE";
        statusKind = "correlated";
        const isolated = cuts.find((c) => c.schmidtRank <= 1);
        factors = isolated
          ? [isolated.other, [isolated.qubit]]
          : [[qA, qB, qC]];
        description =
          "Biseparable state — one qubit factors out from an entangled pair across a zero-entropy cut.";
      } else {
        const minCut3 = Math.min(...cuts.map((c) => c.entropy));
        const purities3 = [0, 1, 2].map((i) =>
          matrixPurity(
            reducedDensityMatrix(pureState.real, pureState.imag, 3, i),
            2,
          ),
        );
        const meyerWallach3 =
          (2 / 3) * purities3.reduce((acc, p) => acc + (1 - p), 0);
        const isMaximal3 =
          minCut3 > 1 - MAXIMAL_TOL &&
          meyerWallach3 > 1 - MAXIMAL_TOL &&
          threeTangle.tau3 > 1 - MAXIMAL_TOL;
        classification = isMaximal3
          ? "MAXIMALLY ENTANGLED"
          : "PARTIALLY ENTANGLED";
        statusKind = "entangled";
        factors = [[qA, qB, qC]];
        if (isMaximal3) {
          description =
            "Maximally entangled 3-qubit state — all single-qubit marginals are maximally mixed (S = 1, Q₁ = 1, τ₃ = 1).";
        } else if (threeTangle.tau3 > EIG_TOL) {
          description =
            "Partially entangled genuine 3-qubit state — all 1-vs-2 cuts are entangled with non-zero 3-tangle (τ₃ > 0).";
        } else {
          const hasPairwise =
            ckwMonogamy.cABSq > CONC_TOL * CONC_TOL ||
            ckwMonogamy.cACSq > CONC_TOL * CONC_TOL ||
            computeConcurrence(
              reducedDensityMatrix2(pureState.real, pureState.imag, 3, 1, 2),
            ).concurrence > CONC_TOL;
          description = hasPairwise
            ? "Partially entangled genuine 3-qubit state — all 1-vs-2 cuts are entangled with zero 3-tangle (τ₃ = 0, retaining pairwise entanglement)."
            : "Partially entangled genuine 3-qubit state — all 1-vs-2 cuts are entangled with vanishing 3-tangle (τ₃ ≈ 0).";
        }
      }
    } else {
      // Mixed 3-qubit reduced state; check dynamic rank before invoking rank <= 2 PPT theorems
      const lowInfoCuts = cuts.filter((c) => c.mutualInfo < CORR_TOL);
      const decoupledCut = lowInfoCuts.length === 1 ? lowInfoCuts[0] : null;
      const pptCut = cuts.find((c) => !c.isNPT);
      const envNote =
        tracedQubit !== null
          ? `q${tracedQubit}`
          : envQubits.length > 1
            ? `{${envQubits.map((q) => `q${q}`).join(", ")}}`
            : "the traced-out environment";
      if (nptCutCount === 3) {
        classification = "PARTIALLY ENTANGLED";
        statusKind = "entangled";
        factors = [[qA, qB, qC]];
        description =
          "Mixed entangled 3-qubit subsystem — all three 1-vs-2 bipartitions violate the PPT criterion (tripartite negativity N₃ > 0).";
      } else if (nptCutCount > 0 && pptCut) {
        classification = "BISEPARABLE";
        statusKind = "correlated";
        factors = [pptCut.other, [pptCut.qubit]];
        const nptText =
          nptCutCount === 2
            ? "the other two bipartitions are NPT"
            : `${nptCutCount} bipartition is NPT`;
        description =
          pptCut.mutualInfo < CORR_TOL
            ? `Biseparable reduced state — qubit q${pptCut.qubit} is independent of {q${pptCut.other[0]}, q${pptCut.other[1]}} (I = 0) while the remaining pair is entangled.`
            : rankABC <= 2
              ? `Biseparable reduced state (rank ${rankABC} ≤ 2) — strictly separable across the PPT cut {q${pptCut.qubit}} | {q${pptCut.other[0]}, q${pptCut.other[1]}} (I = ${pptCut.mutualInfo.toFixed(3)}), while ${nptText} (max N = ${maxNegativity.toFixed(3)}).`
              : `Mixed reduced state (rank ${rankABC}) — PPT across {q${pptCut.qubit}} | {q${pptCut.other[0]}, q${pptCut.other[1]}} (I = ${pptCut.mutualInfo.toFixed(3)}), while ${nptText} (max N = ${maxNegativity.toFixed(3)}).`;
      } else if (totalCorrelation < CORR_TOL) {
        classification = "SEPARABLE";
        statusKind = "separable";
        description = "No correlations remain within this 3-qubit subsystem.";
      } else {
        classification = "CORRELATED";
        statusKind = "correlated";
        factors = decoupledCut
          ? [decoupledCut.other, [decoupledCut.qubit]]
          : [[qA, qB, qC]];
        const sepQualifier =
          rankABC <= 2
            ? `all 1-vs-2 partial transposes are positive (fully separable for rank ${rankABC} ≤ 2)`
            : `all 1-vs-2 partial transposes are positive (PPT, rank ${rankABC})`;
        description = decoupledCut
          ? `Separable correlated (PPT) reduced state — qubit q${decoupledCut.qubit} is uncorrelated with {q${decoupledCut.other[0]}, q${decoupledCut.other[1]}} (I = 0); the remaining pair retains separable correlation (classical and/or quantum discord) inherited from ${envNote}.`
          : `Separable correlated (PPT) reduced state — ${sepQualifier}, retaining separable correlation (classical and/or quantum discord) inherited from ${envNote}.`;
      }
    }

    return {
      qubits,
      qA,
      qB,
      qC,
      envQubits,
      tracedQubit,
      branches,
      rhoABC,
      eigsABC,
      rankABC,
      sABC,
      purityABC,
      isPure,
      pureState,
      singleEntropies,
      pairEntropies,
      totalCorrelation,
      interactionInfo,
      cuts,
      tripartiteNegativity,
      maxNegativity,
      nptCutCount,
      threeTangle,
      ckwMonogamy,
      factors,
      classification,
      statusKind,
      description,
    };
  }

  // Summary metrics for a 3-qubit subset (qA, qB, qC)
  function computeTripletMetrics(stateReal, stateImag, numQubits, qA, qB, qC) {
    const d = computeTripletDerivation(
      stateReal,
      stateImag,
      numQubits,
      qA,
      qB,
      qC,
    );
    return {
      qubits: d.qubits,
      qA,
      qB,
      qC,
      isPure: d.isPure,
      purity: d.purityABC.toFixed(3),
      sABC: d.sABC.toFixed(3),
      totalCorrelation: d.totalCorrelation.toFixed(3),
      totalCorrelationRaw: d.totalCorrelation,
      interactionInfo: d.interactionInfo.toFixed(3),
      tripartiteNegativity: d.tripartiteNegativity.toFixed(3),
      tripartiteNegativityRaw: d.tripartiteNegativity,
      maxNegativity: d.maxNegativity.toFixed(3),
      maxNegativityRaw: d.maxNegativity,
      nptCutCount: d.nptCutCount,
      tau3: d.threeTangle ? d.threeTangle.tau3.toFixed(3) : null,
      tau3Raw: d.threeTangle ? d.threeTangle.tau3 : null,
      classification: d.classification,
      statusKind: d.statusKind,
      description: d.description,
    };
  }

  // Enumerate all unique bipartition left-subsets of size 1..floor(n/2)
  function enumerateBipartitions(numQubits) {
    const subsets = [];
    const maxSize = Math.floor(numQubits / 2);

    function collect(start, targetSize, current) {
      if (current.length === targetSize) {
        subsets.push([...current]);
        return;
      }
      for (let q = start; q < numQubits; q++) {
        current.push(q);
        collect(q + 1, targetSize, current);
        current.pop();
      }
    }

    for (let size = 1; size <= maxSize; size++) {
      if (size * 2 === numQubits) {
        // Fix qubit 0 in the left partition to avoid counting complementary half-splits twice
        collect(1, size, [0]);
      } else {
        collect(0, size, []);
      }
    }
    return subsets;
  }

  // Compute exact n-qubit multipartite system analysis dynamically across all 2^(n-1)-1 cuts:
  // bipartition cuts, exact separable factor partition, Meyer-Wallach Q1,
  // Scott Q2 (n >= 4), 3-tangle (n = 3), and 4-tangle (n = 4).
  function computeSystemMetrics(stateReal, stateImag, numQubits) {
    const allQubits = Array.from({ length: numQubits }, (_, i) => i);
    const singleRhos = [];
    const singleEigs = [];
    const singlePurities = [];
    const singleEntropies = [];

    for (let q = 0; q < numQubits; q++) {
      const rho = reducedDensityMatrix(stateReal, stateImag, numQubits, q);
      const eigs = eigenvalues2x2(rho);
      const entropy = entropyFromEigenvalues(eigs);
      const purity = matrixPurity(rho, 2);
      singleRhos.push(rho);
      singleEigs.push(eigs);
      singleEntropies.push(entropy);
      singlePurities.push(purity);
    }

    // Dynamically evaluate every unique bipartition cut
    const cuts = [];
    const bipartitions = enumerateBipartitions(numQubits);
    for (const left of bipartitions) {
      const size = left.length;
      const right = allQubits.filter((i) => !left.includes(i));
      const rho =
        size === 1
          ? singleRhos[left[0]]
          : reducedDensityMatrixSubset(stateReal, stateImag, numQubits, left);
      const eigs =
        size === 1
          ? singleEigs[left[0]]
          : eigenvaluesHermitian(rho, 1 << size, true);
      const entropy = size === 1 ? singleEntropies[left[0]] : entropyFromEigenvalues(eigs);
      const purity = size === 1 ? singlePurities[left[0]] : matrixPurity(rho, 1 << size);
      const schmidtRank = eigs.filter((l) => l > EIG_TOL).length;
      cuts.push({
        left,
        right,
        size,
        rho,
        eigs,
        purity,
        schmidtRank,
        entropy,
        condEntropy: entropy > EIG_TOL ? -entropy : 0,
        maxEntropy: size,
        isSeparable: schmidtRank <= 1,
      });
    }

    // Scott m = 2 measure over all size-2 cuts for n >= 4
    let scottQ2 = null;
    let maxCut2v2 = null;
    const cuts2 = cuts.filter((c) => c.size === 2);
    if (numQubits >= 4 && cuts2.length > 0) {
      let linearSum2 = 0;
      maxCut2v2 = 0;
      for (const cut of cuts2) {
        linearSum2 += 1 - cut.purity;
        if (cut.entropy > maxCut2v2) {
          maxCut2v2 = cut.entropy;
        }
      }
      scottQ2 = Math.max(0, Math.min(1, (4 / 3) * (linearSum2 / cuts2.length)));
    }

    // Meyer-Wallach global entanglement Q_1 = (2 / n) * sum(1 - Tr(rho_k^2))
    const linearEntropySum = singlePurities.reduce((acc, p) => acc + (1 - p), 0);
    const meyerWallach = Math.max(
      0,
      Math.min(1, (2 / numQubits) * linearEntropySum),
    );
    const totalCorrelation = singleEntropies.reduce((acc, s) => acc + s, 0);

    // Exact factor decomposition: two qubits share a factor iff no separable cut splits them
    const zeroCuts = cuts.filter((c) => c.isSeparable);
    const factors = [];
    const assigned = new Set();
    for (let u = 0; u < numQubits; u++) {
      if (assigned.has(u)) {
        continue;
      }
      const group = [u];
      assigned.add(u);
      for (let v = u + 1; v < numQubits; v++) {
        if (assigned.has(v)) {
          continue;
        }
        const separated = zeroCuts.some(
          (c) => c.left.includes(u) !== c.left.includes(v),
        );
        if (!separated) {
          group.push(v);
          assigned.add(v);
        }
      }
      factors.push(group);
    }

    const minCut = cuts.reduce((m, c) => Math.min(m, c.entropy), Infinity);
    let bestCondCut = cuts[0];
    for (let i = 1; i < cuts.length; i++) {
      if (cuts[i].condEntropy < bestCondCut.condEntropy - CORR_TOL) {
        bestCondCut = cuts[i];
      }
    }
    const minCondCut = {
      left: [...bestCondCut.left],
      right: [...bestCondCut.right],
      condEntropy: bestCondCut.condEntropy,
    };
    const minCondEntropy = minCondCut.condEntropy;
    const isGenuine = factors.length === 1;
    const isFullySeparable = factors.length === numQubits;

    let threeTangle = null;
    let fourTangle = null;
    if (numQubits === 3) {
      threeTangle = computeThreeTangle(stateReal, stateImag);
    } else if (numQubits === 4) {
      fourTangle = computeFourTangle(stateReal, stateImag);
    }

    // Dynamically check global maximality (AME): every bipartition cut must reach its maxEntropy
    const isMaximal =
      isGenuine &&
      cuts.every((c) => c.entropy > c.maxEntropy - MAXIMAL_TOL) &&
      meyerWallach > 1 - MAXIMAL_TOL &&
      (numQubits !== 3 || threeTangle.tau3 > 1 - MAXIMAL_TOL);

    let classification = "SEPARABLE";
    let statusKind = "separable";
    let profile = "Product State";
    let description =
      "Separable product state — every qubit is in an independent pure state.";

    if (isFullySeparable) {
      classification = "SEPARABLE";
      statusKind = "separable";
    } else if (!isGenuine) {
      classification = "BISEPARABLE";
      statusKind = "correlated";
      profile = factors.map((f) => `${f.length}Q`).join(" ⊗ ");
      description =
        "Biseparable state — factorizes into independent subsystems across a zero-entropy bipartition cut.";
    } else {
      statusKind = "entangled";

      if (numQubits === 2) {
        classification = isMaximal
          ? "MAXIMALLY ENTANGLED"
          : "PARTIALLY ENTANGLED";
        profile = "Bipartite";
        description = isMaximal
          ? "Maximally entangled 2-qubit state — both reduced marginals are maximally mixed (S = 1, Q₁ = 1, C = 1)."
          : "Partially entangled 2-qubit pure state (0 < S < 1, 0 < C < 1).";
      } else if (numQubits === 3) {
        classification = isMaximal
          ? "MAXIMALLY ENTANGLED"
          : "PARTIALLY ENTANGLED";
        profile = "Genuine Tripartite";
        if (isMaximal) {
          description =
            "Maximally entangled 3-qubit state — all single-qubit marginals are maximally mixed (S = 1, Q₁ = 1, τ₃ = 1).";
        } else if (threeTangle.tau3 > EIG_TOL) {
          description =
            "Partially entangled genuine 3-qubit state — all 1-vs-2 cuts are entangled with non-zero 3-tangle (τ₃ > 0).";
        } else {
          const hasPairwise =
            computeConcurrence(reducedDensityMatrix2(stateReal, stateImag, 3, 0, 1))
              .concurrence > CONC_TOL ||
            computeConcurrence(reducedDensityMatrix2(stateReal, stateImag, 3, 0, 2))
              .concurrence > CONC_TOL ||
            computeConcurrence(reducedDensityMatrix2(stateReal, stateImag, 3, 1, 2))
              .concurrence > CONC_TOL;
          description = hasPairwise
            ? "Partially entangled genuine 3-qubit state — all 1-vs-2 cuts are entangled with zero 3-tangle (τ₃ = 0, retaining pairwise entanglement)."
            : "Partially entangled genuine 3-qubit state — all 1-vs-2 cuts are entangled with vanishing 3-tangle (τ₃ ≈ 0).";
        }
      } else if (numQubits === 4) {
        classification = isMaximal ? "MAXIMALLY ENTANGLED" : "ENTANGLED";
        profile = "Genuine Quadripartite";

        if (scottQ2 > 8 / 9 - MAXIMAL_TOL && meyerWallach > 1 - MAXIMAL_TOL) {
          description =
            "Genuine 4-qubit entangled state saturating the Scott 2-vs-2 bound (Q₂ = 8/9, Q₁ = 1). No 4-qubit state can simultaneously maximize all three 2-vs-2 cuts (no AME(4,2) exists).";
        } else if (meyerWallach > 1 - MAXIMAL_TOL) {
          description = `Genuine 4-qubit entangled state — maximally entangled across all 1-vs-3 cuts (Q₁ = 1), with 2-vs-2 entanglement Q₂ = ${scottQ2.toFixed(3)} < 8/9 (not globally maximally entangled).`;
        } else {
          description = `Genuine 4-qubit entangled state — all ${cuts.length} bipartition cuts carry non-zero entanglement entropy (S_min = ${minCut.toFixed(3)}, Q₁ = ${meyerWallach.toFixed(3)}, Q₂ = ${scottQ2.toFixed(3)}).`;
        }
      } else {
        classification = isMaximal ? "MAXIMALLY ENTANGLED" : "ENTANGLED";
        profile = `Genuine ${numQubits}-Qubit`;
        description = isMaximal
          ? `Globally maximally entangled ${numQubits}-qubit state — all ${cuts.length} bipartition cuts saturate their maximum entropy.`
          : `Genuine ${numQubits}-qubit entangled state — all ${cuts.length} bipartition cuts carry non-zero entanglement entropy (S_min = ${minCut.toFixed(3)}, Q₁ = ${meyerWallach.toFixed(3)}).`;
      }
    }

    return {
      numQubits,
      cuts,
      singleEntropies,
      singlePurities,
      meyerWallach,
      scottQ2,
      totalCorrelation,
      maxCut2v2,
      minCut,
      minCondEntropy,
      minCondCut,
      factors,
      isGenuine,
      isMaximal,
      isFullySeparable,
      threeTangle,
      fourTangle,
      classification,
      statusKind,
      profile,
      description,
    };
  }

  // Compute per-qubit entropy for all n qubits in the state
  function computeAllEntropies(stateReal, stateImag, numQubits) {
    const result = [];
    for (let q = 0; q < numQubits; q++) {
      const raw = vonNeumannEntropy(stateReal, stateImag, numQubits, q);
      result.push({
        qubit: q,
        entropy: +raw.toFixed(3),
        entropyRaw: raw,
      });
    }
    return result;
  }

  // Get the 2x2 reduced density matrix as a display-friendly object
  function getReducedDensityMatrixDisplay(
    stateReal,
    stateImag,
    numQubits,
    qubit,
  ) {
    const rho = reducedDensityMatrix(stateReal, stateImag, numQubits, qubit);
    return {
      rho00: rho[0][0],
      rho01r: rho[1][0],
      rho01i: rho[1][1],
      rho10r: rho[2][0],
      rho10i: rho[2][1],
      rho11: rho[3][0],
    };
  }

  return {
    TOLERANCES,
    CLASSIFICATION_LABELS,
    formatClassification,
    computePairMetrics,
    computePairDerivation,
    computeTripletMetrics,
    computeTripletDerivation,
    computeSystemMetrics,
    computeConcurrence,
    computeThreeTangle,
    computeFourTangle,
    computeAllEntropies,
    vonNeumannEntropy,
    reducedDensityMatrixSubset,
    eigenvaluesHermitian,
    getReducedDensityMatrixDisplay,
    getBlochState,
  };
})();
