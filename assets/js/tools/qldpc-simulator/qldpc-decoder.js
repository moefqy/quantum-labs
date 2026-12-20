// QUANTUM LABS — qLDPC Decoder
// Sparse-graph iterative decoders (Bit-Flip and Normalized Min-Sum Belief Propagation)
// with step-by-step parity inspection and exact stabilizer-group verification.

import { QLDPCMath } from "./qldpc-math.js";

export const QLDPCDecoder = (() => {
  "use strict";

  // Syndrome & Adjacency Helpers

  // Compute binary syndrome vector s = H * e (mod 2) from check support lists.
  function computeSyndrome(supports, errVec) {
    const syn = new Uint8Array(supports.length);
    for (let r = 0; r < supports.length; r++) {
      let parity = 0;
      const sup = supports[r];
      for (let i = 0; i < sup.length; i++) {
        parity ^= errVec[sup[i]];
      }
      syn[r] = parity;
    }
    return syn;
  }

  // Build per-qubit incident check adjacency lists from check supports.
  function buildQubitAdjacency(supports, n) {
    const adj = Array.from({ length: n }, () => []);
    for (let r = 0; r < supports.length; r++) {
      const sup = supports[r];
      for (let i = 0; i < sup.length; i++) {
        adj[sup[i]].push(r);
      }
    }
    return adj;
  }

  // Classify a decoder outcome given the residual error and stabilizer RREF.
  function classifyResidual(liveVec, violatedCount, stabRref, hasMove) {
    if (violatedCount === 0) {
      let hasAny = false;
      for (let i = 0; i < liveVec.length; i++) {
        if (liveVec[i]) {
          hasAny = true;
          break;
        }
      }
      if (!hasAny) return "exact_recovered";
      return QLDPCMath.inRowSpace(liveVec, stabRref) ? "stab_recovered" : "logical_error";
    }
    return hasMove ? "active" : "stalled";
  }

  // Bit-Flip Decoder

  // Inspect the current parity and bit-flip vote scores for the interactive Error Correction decoder.
  function inspectBitFlipStep(supports, errVec, corrVec, stabRref) {
    const n = errVec.length;
    const live = new Uint8Array(n);
    for (let q = 0; q < n; q++) {
      live[q] = errVec[q] ^ corrVec[q];
    }

    const checks = supports.map((sup, idx) => {
      const touched = [];
      for (let i = 0; i < sup.length; i++) {
        if (live[sup[i]]) touched.push(sup[i]);
      }
      return { idx, sup, touched, violated: (touched.length & 1) === 1 };
    });
    const violatedChecks = checks.filter((ch) => ch.violated);

    const votes = Array.from({ length: n }, (_, q) => ({
      q,
      unsat: 0,
      sat: 0,
      gain: 0,
    }));
    for (const ch of checks) {
      for (const q of ch.sup) {
        if (ch.violated) votes[q].unsat++;
        else votes[q].sat++;
      }
    }
    for (const v of votes) {
      v.gain = v.unsat - v.sat;
    }

    const suspects = votes
      .filter((v) => v.unsat > 0)
      .sort((a, b) => b.gain - a.gain || b.unsat - a.unsat || a.q - b.q);
    const topFlip = suspects.length > 0 && suspects[0].gain > 0 ? suspects[0] : null;

    const liveQubits = [];
    const origQubits = [];
    const corrQubits = [];
    for (let q = 0; q < n; q++) {
      if (live[q]) liveQubits.push(q);
      if (errVec[q]) origQubits.push(q);
      if (corrVec[q]) corrQubits.push(q);
    }

    const status = classifyResidual(live, violatedChecks.length, stabRref, Boolean(topFlip));
    return {
      checks,
      violatedChecks,
      suspects,
      topFlip,
      live,
      liveQubits,
      origQubits,
      corrQubits,
      status,
    };
  }

  // Run greedy iterative Bit-Flip decoding to completion and return recovery details.
  function decodeBitFlip(supports, errVec, stabRref, maxIters = Math.max(40, errVec.length)) {
    const n = errVec.length;
    const corr = new Uint8Array(n);
    const remSyn = computeSyndrome(supports, errVec);
    const adj = buildQubitAdjacency(supports, n);
    const history = [];

    for (let iter = 0; iter < maxIters; iter++) {
      let unsatTotal = 0;
      for (let r = 0; r < remSyn.length; r++) unsatTotal += remSyn[r];
      if (unsatTotal === 0) break;

      let bestQ = -1;
      let bestGain = 0;
      let bestUnsat = 0;
      for (let q = 0; q < n; q++) {
        let unsat = 0;
        let sat = 0;
        for (const r of adj[q]) {
          if (remSyn[r]) unsat++;
          else sat++;
        }
        const gain = unsat - sat;
        if (gain > bestGain || (gain > 0 && gain === bestGain && unsat > bestUnsat)) {
          bestGain = gain;
          bestUnsat = unsat;
          bestQ = q;
        }
      }
      if (bestQ === -1) break;

      corr[bestQ] ^= 1;
      history.push(bestQ);
      for (const r of adj[bestQ]) remSyn[r] ^= 1;
    }

    const residual = new Uint8Array(n);
    for (let q = 0; q < n; q++) residual[q] = errVec[q] ^ corr[q];
    let violatedCount = 0;
    for (let r = 0; r < remSyn.length; r++) violatedCount += remSyn[r];

    const status = classifyResidual(residual, violatedCount, stabRref, false);
    return { status, corr, residual, iterations: history.length, history };
  }

  // Normalized Min-Sum Belief Propagation

  // Run Normalized Min-Sum Belief Propagation (LLR message passing) over sparse Tanner edges.
  function decodeMinSumBP(supports, errVec, stabRref, opts = {}) {
    const { p = 0.05, alpha = 0.75, maxIters = 50 } = opts;
    const n = errVec.length;
    const m = supports.length;
    const targetSyn = computeSyndrome(supports, errVec);

    // Channel prior LLR: log((1 - p) / p) > 0 favors no error (0)
    const MAX_LLR = 50;
    const clamp = (x) => (x > MAX_LLR ? MAX_LLR : x < -MAX_LLR ? -MAX_LLR : x);
    const pSafe = Math.min(1 - 1e-6, Math.max(1e-6, Number.isFinite(p) ? p : 0.05));
    const alphaSafe = Number.isFinite(alpha) && alpha > 0 ? alpha : 0.75;
    const llr0 = clamp(Math.log((1 - pSafe) / pSafe));

    let hasSyn = false;
    for (let r = 0; r < m; r++) {
      if (targetSyn[r]) {
        hasSyn = true;
        break;
      }
    }
    if (!hasSyn) {
      const corr = new Uint8Array(n);
      const residual = Uint8Array.from(errVec);
      const status = classifyResidual(residual, 0, stabRref, false);
      return { status, corr, residual, iterations: 0, posteriorLLR: new Float64Array(n).fill(llr0) };
    }

    // Edge-indexed message arrays: qToC[r][pos] and cToQ[r][pos]
    const qToC = supports.map((sup) => new Float64Array(sup.length).fill(llr0));
    const cToQ = supports.map((sup) => new Float64Array(sup.length));
    const posteriorLLR = new Float64Array(n).fill(llr0);
    const corr = new Uint8Array(n);

    // Build reverse lookup: for each qubit q, list of [checkIndex, posInCheck]
    const qEdges = Array.from({ length: n }, () => []);
    for (let r = 0; r < m; r++) {
      const sup = supports[r];
      for (let pos = 0; pos < sup.length; pos++) {
        qEdges[sup[pos]].push([r, pos]);
      }
    }

    let usedIters = 0;
    let converged = false;

    for (let iter = 1; iter <= maxIters; iter++) {
      usedIters = iter;

      // Check-to-variable update (normalized Min-Sum)
      for (let r = 0; r < m; r++) {
        const len = supports[r].length;
        if (len === 0) continue;
        const inMsg = qToC[r];
        const outMsg = cToQ[r];
        const synSign = targetSyn[r] ? -1 : 1;

        // Weight-1 check directly forces its sole qubit to match the syndrome bit
        if (len === 1) {
          outMsg[0] = synSign * MAX_LLR;
          continue;
        }

        let totalSign = synSign;
        let min1 = Infinity;
        let min2 = Infinity;
        let minIdx = -1;

        for (let pos = 0; pos < len; pos++) {
          const val = inMsg[pos];
          if (val < 0) totalSign = -totalSign;
          const mag = Math.abs(val);
          if (mag < min1) {
            min2 = min1;
            min1 = mag;
            minIdx = pos;
          } else if (mag < min2) {
            min2 = mag;
          }
        }

        for (let pos = 0; pos < len; pos++) {
          const val = inMsg[pos];
          const sign = val < 0 ? -totalSign : totalSign;
          const mag = pos === minIdx ? min2 : min1;
          outMsg[pos] = clamp(alphaSafe * sign * (Number.isFinite(mag) ? mag : 0));
        }
      }

      // Variable-to-check update & hard decision
      for (let q = 0; q < n; q++) {
        const edges = qEdges[q];
        let sum = llr0;
        for (let e = 0; e < edges.length; e++) {
          const [r, pos] = edges[e];
          sum += cToQ[r][pos];
        }
        posteriorLLR[q] = clamp(sum);
        corr[q] = posteriorLLR[q] < 0 ? 1 : 0;

        for (let e = 0; e < edges.length; e++) {
          const [r, pos] = edges[e];
          qToC[r][pos] = clamp(sum - cToQ[r][pos]);
        }
      }

      // Check syndrome convergence
      const curSyn = computeSyndrome(supports, corr);
      let mismatch = 0;
      for (let r = 0; r < m; r++) {
        if (curSyn[r] !== targetSyn[r]) {
          mismatch++;
          break;
        }
      }
      if (mismatch === 0) {
        converged = true;
        break;
      }
    }

    const residual = new Uint8Array(n);
    for (let q = 0; q < n; q++) residual[q] = errVec[q] ^ corr[q];
    const finalSyn = computeSyndrome(supports, residual);
    let violatedCount = 0;
    for (let r = 0; r < m; r++) violatedCount += finalSyn[r];

    const status = classifyResidual(residual, converged ? 0 : violatedCount, stabRref, false);
    return { status, corr, residual, iterations: usedIters, posteriorLLR };
  }

  return {
    computeSyndrome,
    buildQubitAdjacency,
    inspectBitFlipStep,
    decodeBitFlip,
    decodeMinSumBP,
  };
})();
