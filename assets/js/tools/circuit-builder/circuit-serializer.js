// QUANTUM LABS — Circuit Serializer
// Converts a CircuitModel grid into a readable URL query string and back.
// Format: ?qubits=2&cbits=0&steps=3&mode=exact&shots=1024&gates=0:0:H;1:0,1:CX

export const CircuitSerializer = (() => {
  "use strict";

  const MAX_QUBITS = 10;
  const MAX_CBITS = 10;

  // Encode wire indices with a "~" prefix on 0-controlled (open dot) positions
  function encodeTargetTokens(qubits, controlStates) {
    return qubits
      .map((qIdx, i) => (controlStates?.[i] === 0 ? `~${qIdx}` : `${qIdx}`))
      .join(",");
  }

  // Decode wire indices and optional "~" open-control flags
  function decodeTargetTokens(rawStr) {
    const qubits = [];
    const controlStates = [];
    let hasOpen = false;
    for (const tok of rawStr.split(",")) {
      const isOpen = tok.startsWith("~");
      qubits.push(parseInt(isOpen ? tok.slice(1) : tok, 10));
      controlStates.push(isOpen ? 0 : 1);
      if (isOpen) {
        hasOpen = true;
      }
    }
    return { qubits, controlStates: hasOpen ? controlStates : null };
  }

  // Encode
  // Reads the live model and UI state, returns a URLSearchParams string.
  // @param model  — the CircuitModel object
  // @param mode   — "exact" or "shots"
  // @param shots  — integer, the current shots count
  // @returns {string} — e.g. "qubits=2&cbits=0&steps=3&mode=exact&shots=1024&gates=0:0:H"
  function encode(model, mode, shots) {
    const q = model.getNumQubits();
    const c = model.getNumCbits();
    const s = model.getNumSteps();
    const grid = model.getGrid();

    const ops = [];

    for (let step = 0; step < grid.length; step++) {
      const col = grid[step];
      for (let wire = 0; wire < col.length; wire++) {
        const cell = col[wire];
        if (!cell) {
          continue;
        }

        // For multi-qubit gates, only serialize once: when we are on the
        // first qubit in linkedQubits to avoid duplicates.
        if (cell.linkedQubits && cell.linkedQubits[0] !== wire) {
          continue;
        }

        const type = cell.gate;
        const targets = cell.linkedQubits
          ? encodeTargetTokens(cell.linkedQubits, cell.controlStates)
          : `${wire}`;
        const param = cell.param ? encodeURIComponent(cell.param) : "";

        ops.push(`${step}:${targets}:${type}:${param}`);
      }
    }

    const params = new URLSearchParams();
    const finalMode = mode || "exact";
    const finalShots = finalMode === "exact" ? 0 : shots || 1024;

    params.set("qubits", q);
    params.set("cbits", c);
    params.set("steps", s);
    params.set("mode", finalMode);
    params.set("shots", finalShots);
    params.set("gates", ops.join(";"));

    return params.toString();
  }

  // Decode
  // Parses a query string and populates the model.
  // @param queryString — e.g. "qubits=2&cbits=0&..." (with or without leading "?")
  // @param model       — the CircuitModel object to populate
  // @returns {object|null} — { mode, shots } on success, null on failure
  function decode(queryString, model) {
    if (!queryString) {
      return null;
    }

    // Strip the leading "?" if present
    const clean = queryString.startsWith("?")
      ? queryString.slice(1)
      : queryString;
    const params = new URLSearchParams(clean);

    const qubits = parseInt(params.get("qubits"), 10);
    const cbits = parseInt(params.get("cbits"), 10);
    const steps = parseInt(params.get("steps"), 10);
    const rawMode = params.get("mode");
    const mode = rawMode === "shots" ? "shots" : "exact";
    const parsedShots = parseInt(params.get("shots"), 10);
    const shots =
      isNaN(parsedShots) || parsedShots <= 0
        ? 1024
        : Math.min(8192, parsedShots);
    const gatesStr = params.get("gates");

    // Validate header fields and bounds
    if (
      isNaN(qubits) || isNaN(cbits) || isNaN(steps) ||
      qubits < 1 || qubits > MAX_QUBITS ||
      cbits < 0 || cbits > MAX_CBITS ||
      steps < 1 || steps > 64
    ) {
      return null;
    }

    // Reinitialize the grid with the new dimensions
    model.init(qubits, cbits, steps);

    // Populate gates
    if (gatesStr) {
      const totalWires = qubits + cbits;
      const ops = gatesStr.split(";");
      for (const op of ops) {
        if (!op) {
          continue;
        }

        // Format: "step:q0,q1,...:type:param"
        const parts = op.split(":");
        if (parts.length < 3) {
          continue;
        }

        const step = parseInt(parts[0], 10);
        const { qubits: targets, controlStates } = decodeTargetTokens(parts[1]);
        const type = parts[2];
        if (
          isNaN(step) || step < 0 || step >= steps ||
          targets.length === 0 ||
          targets.some((t) => isNaN(t) || t < 0 || t >= totalWires)
        ) {
          continue;
        }

        const rawParam = parts.slice(3).join(":"); // Rejoin in case param wasn't properly encoded in older URLs
        let param = null;
        if (rawParam) {
          try {
            param = decodeURIComponent(rawParam);
          } catch {
            param = rawParam;
          }
        }

        if (targets.length === 1) {
          model.placeGate(step, targets[0], type, param);
        } else {
          model.placeMultiGate(step, targets, type, true, controlStates);
          // If a param was serialized for this gate, apply it to the first qubit
          if (param) {
            model.updateParam(step, targets[0], param);
          }
        }
      }
    }

    return { mode, shots };
  }

  // Mini-Grid (f(x) Custom Gates)
  function encodeMiniGrid(stepsData) {
    const ops = [];
    for (let s = 0; s < stepsData.length; s++) {
      if (!stepsData[s]) {
        continue;
      }
      for (let q = 0; q < stepsData[s].length; q++) {
        const cell = stepsData[s][q];
        if (!cell) {
          continue;
        }

        if (cell.role === "single") {
          const p = cell.param ? encodeURIComponent(cell.param) : "";
          ops.push(`${s}:${q}:${cell.gate}:${p}`);
        } else if (cell.role === "control") {
          // Serialize only at the FIRST control to prevent duplicates
          if (cell.linkedQubits && cell.linkedQubits[0] !== q) {
            continue;
          }
          const p = cell.param ? encodeURIComponent(cell.param) : "";
          const targetStr = encodeTargetTokens(cell.linkedQubits, cell.controlStates);
          ops.push(`${s}:${targetStr}:${cell.gate}:${p}`);
        }
      }
    }
    return ops.join(";");
  }

  // Decode mini-grid data
  function decodeMiniGrid(str, numQubits) {
    const ops = str.split(";").filter(Boolean);
    let maxStep = -1;
    const parsedOps = ops.map(op => {
      const parts = op.split(":");
      const s = parseInt(parts[0], 10);
      if (s > maxStep) {
        maxStep = s;
      }
      const paramStr = parts.slice(3).join(":");
      const { qubits, controlStates } = decodeTargetTokens(parts[1]);
      return {
        step: s,
        qubits,
        controlStates,
        gate: parts[2],
        param: paramStr ? decodeURIComponent(paramStr) : undefined
      };
    });

    const stepsData = Array.from({ length: Math.max(maxStep + 1, 7) }, () => new Array(numQubits).fill(null));

    for (const op of parsedOps) {
      if (op.qubits.length === 1) {
        stepsData[op.step][op.qubits[0]] = { gate: op.gate, role: "single", linkedQubits: [...op.qubits], param: op.param };
      } else {
        const minQ = Math.min(...op.qubits);
        const maxQ = Math.max(...op.qubits);

        // Only place wire pass-through markers on empty intermediate cells so existing gates are preserved
        for (let i = minQ; i <= maxQ; i++) {
          if (!stepsData[op.step][i]) {
            stepsData[op.step][i] = { gate: op.gate, role: "wire", linkedQubits: [...op.qubits], param: op.param };
          }
        }

        // Assign roles: CSWAP has 1 control (index 0) and 2 swap targets (indices 1..n-1);
        // other multi-qubit gates use indices 0..n-2 as controls and the last element as target.
        for (let i = 0; i < op.qubits.length; i++) {
          const role =
            op.gate === "CSWAP"
              ? i === 0
                ? "control"
                : "target"
              : i === op.qubits.length - 1
                ? "target"
                : "control";
          const slotCell = {
            gate: op.gate,
            role,
            linkedQubits: [...op.qubits],
            param: op.param,
          };
          if (op.controlStates) {
            slotCell.controlStates = [...op.controlStates];
          }
          stepsData[op.step][op.qubits[i]] = slotCell;
        }
      }
    }
    return stepsData;
  }

  return { encode, decode, encodeMiniGrid, decodeMiniGrid };
})();
