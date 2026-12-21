// QUANTUM LABS — Circuit Model
// Data structure representing the quantum circuit.
// Manages qubits, steps (columns), and gate placements.

import { QuantumGates } from "../../core/quantum-gates.js";
import { GateSymbolRenderer } from "../../core/gate-symbol-renderer.js";
import { CircuitSerializer } from "./circuit-serializer.js";

// Note: EntanglementTracker is accessed via global namespace to avoid circular dependencies

export const CircuitModel = (() => {
  "use strict";

  const MAX_QUBITS = 10;
  const MAX_CBITS = 10;

  let numQubits = 2;
  let numCbits = 0;
  let numSteps = 8;

  // Grid: grid[step][wire] = { gate, param, linkedQubits } or null
  let grid = [];

  // Undo/redo stacks
  let undoStack = [];
  let redoStack = [];
  const MAX_HISTORY = 50;

  // Initialize the module
  function init(qubits = 3, cbits = 0, steps = 8) {
    numQubits = qubits;
    numCbits = cbits;
    numSteps = steps;
    grid = [];
    for (let s = 0; s < numSteps; s++) {
      grid[s] = new Array(numQubits + numCbits).fill(null);
    }
    undoStack = [];
    redoStack = [];
  }

  // Save state for undo
  function saveState() {
    undoStack.push(JSON.stringify({ numQubits, numCbits, numSteps, grid }));
    if (undoStack.length > MAX_HISTORY) {
      undoStack.shift();
    }
    redoStack = [];
  }

  // Restore state from JSON
  function restoreState(json) {
    const s = JSON.parse(json);
    numQubits = s.numQubits;
    numCbits = s.numCbits || 0;
    numSteps = s.numSteps;
    grid = s.grid;
  }

  // Undo circuit state
  function undo() {
    if (undoStack.length === 0) {
      return false;
    }
    redoStack.push(JSON.stringify({ numQubits, numCbits, numSteps, grid }));
    restoreState(undoStack.pop());
    return true;
  }

  // Redo circuit state
  function redo() {
    if (redoStack.length === 0) {
      return false;
    }
    undoStack.push(JSON.stringify({ numQubits, numCbits, numSteps, grid }));
    restoreState(redoStack.pop());
    return true;
  }

  // Revert the most recent history snapshot without pushing to redoStack
  // (used when canceling a newly placed parametric gate before committing).
  function revertLast() {
    if (undoStack.length === 0) {
      return false;
    }
    restoreState(undoStack.pop());
    return true;
  }

  // Clear any existing gate (and its linked qubits) at a grid cell
  function clearCellAt(step, wire) {
    const existing = grid[step]?.[wire];
    if (!existing) {
      return;
    }
    if (existing.linkedQubits && existing.linkedQubits.length > 1) {
      for (const lq of existing.linkedQubits) {
        if (lq >= 0 && lq < grid[step].length) {
          grid[step][lq] = null;
        }
      }
    } else {
      grid[step][wire] = null;
    }
  }

  // Place a gate
  function placeGate(step, qubit, gateName, param = null, recordHistory = true) {
    if (step < 0 || qubit < 0 || qubit >= numQubits + numCbits) {
      return false;
    }

    // Prevent single quantum gates on classical bits
    if (qubit >= numQubits) {
      return false;
    }

    const info = QuantumGates.get(gateName);
    if (!info) {
      return false;
    }

    if (recordHistory) {
      saveState();
    }

    // Ensure enough steps
    while (step >= numSteps) addStep();

    clearCellAt(step, qubit);

    grid[step][qubit] = {
      gate: gateName,
      param: param,
      linkedQubits: [qubit], // will be expanded for multi-qubit gates
    };

    return true;
  }

  // Resolve per-wire role for a multi-qubit gate position
  function getMultiGateRole(gateName, index, total) {
    if (gateName === "CSWAP") {
      return index === 0 ? "control" : "target";
    }
    return index === total - 1 ? "target" : "control";
  }

  // Normalize controlStates so only quantum "dot" positions may be 0; returns null if all 1
  function normalizeControlStates(gateName, qubits, rawStates) {
    if (!Array.isArray(rawStates) || rawStates.length !== qubits.length) {
      return null;
    }
    const info = QuantumGates.get(gateName);
    if (!info || info.type !== "multi") {
      return null;
    }
    let hasOpen = false;
    const normalized = qubits.map((_, i) => {
      const role = getMultiGateRole(gateName, i, qubits.length);
      const isDot = GateSymbolRenderer.resolveGateSymbol(info, role).kind === "dot";
      if (isDot && rawStates[i] === 0) {
        hasOpen = true;
        return 0;
      }
      return 1;
    });
    return hasOpen ? normalized : null;
  }

  // Place a multi-qubit gate
  function placeMultiGate(step, qubits, gateName, recordHistory = true, controlStates = null) {
    const info = QuantumGates.get(gateName);
    if (!info || info.type !== "multi") {
      return false;
    }
    if (info.targets !== "variable" && info.targets !== "span" && qubits.length !== info.targets) {
      return false;
    }

    // Validate classical bit usage
    const cbitsUsed = qubits.filter((q) => q >= numQubits).length;
    if (gateName === "M") {
      if (cbitsUsed !== 1 || qubits[qubits.length - 1] < numQubits) {
        return false;
      }
    } else if (gateName === "c-X" || gateName === "c-Z") {
      if (cbitsUsed !== 1) {
        return false;
      }
    } else {
      if (cbitsUsed > 0) {
        return false;
      }
    }

    if (recordHistory) {
      saveState();
    }

    while (step >= numSteps) addStep();

    for (const q of qubits) {
      clearCellAt(step, q);
    }

    const normalizedStates = normalizeControlStates(gateName, qubits, controlStates);

    // Place on all involved qubits
    for (let i = 0; i < qubits.length; i++) {
      const role = getMultiGateRole(gateName, i, qubits.length);
      const cell = {
        gate: gateName,
        param: null,
        linkedQubits: [...qubits],
        role,
        roleIndex: i,
      };
      if (normalizedStates) {
        cell.controlStates = [...normalizedStates];
      }
      grid[step][qubits[i]] = cell;
    }

    return true;
  }

  // Toggle a quantum control dot between 1-control (●) and 0-control (○)
  function toggleControlState(step, qubit, recordHistory = true) {
    const cell = grid[step]?.[qubit];
    if (!cell || !cell.linkedQubits || cell.roleIndex == null) {
      return null;
    }
    if (!GateSymbolRenderer.isControlDotCell(cell, QuantumGates.get)) {
      return null;
    }

    if (recordHistory) {
      saveState();
    }

    const current = cell.controlStates
      ? [...cell.controlStates]
      : new Array(cell.linkedQubits.length).fill(1);
    const nextVal = current[cell.roleIndex] === 0 ? 1 : 0;
    current[cell.roleIndex] = nextVal;
    const normalized = normalizeControlStates(cell.gate, cell.linkedQubits, current);

    for (const lq of cell.linkedQubits) {
      const linkedCell = grid[step]?.[lq];
      if (!linkedCell) {
        continue;
      }
      if (normalized) {
        linkedCell.controlStates = [...normalized];
      } else {
        delete linkedCell.controlStates;
      }
    }

    return nextVal;
  }

  // Remove a gate
  function removeGate(step, qubit, recordHistory = true) {
    if (step < 0 ||
    step >= numSteps ||
    qubit < 0 ||
    qubit >= numQubits + numCbits) {
      return false;
    }
    const cell = grid[step][qubit];
    if (!cell) {
      return false;
    }

    if (recordHistory) {
      saveState();
    }

    // Remove all linked qubits for multi-gate
    if (cell.linkedQubits && cell.linkedQubits.length > 1) {
      for (const q of cell.linkedQubits) {
        grid[step][q] = null;
      }
    } else {
      grid[step][qubit] = null;
    }

    return true;
  }

  // Update gate parameter
  function updateParam(step, qubit, param, recordHistory = true) {
    const cell = grid[step]?.[qubit];
    if (!cell) {
      return false;
    }
    if (recordHistory) {
      saveState();
    }
    if (cell.linkedQubits) {
      for (const lq of cell.linkedQubits) {
        if (grid[step][lq]) {
          grid[step][lq].param = param;
        }
      }
    } else {
      cell.param = param;
    }
    return true;
  }

  // Add/Remove Qubits
  function addQubit() {
    if (numQubits >= MAX_QUBITS) {
      return false;
    }
    saveState();
    for (let s = 0; s < numSteps; s++) {
      for (let q = 0; q < grid[s].length; q++) {
        const cell = grid[s][q];
        if (cell && cell.linkedQubits) {
          // Shift up linked classical bit indices that sit at or above the inserted qubit wire
          cell.linkedQubits = cell.linkedQubits.map((lq) =>
            lq >= numQubits ? lq + 1 : lq,
          );
        }
      }
      grid[s].splice(numQubits, 0, null);
    }
    numQubits++;
    return true;
  }

  // Remove a quantum bit
  function removeQubit() {
    if (numQubits <= 1) {
      return false;
    }
    saveState();
    numQubits--;
    for (let s = 0; s < numSteps; s++) {
      for (let q = 0; q < grid[s].length; q++) {
        const cell = grid[s][q];
        if (cell && cell.linkedQubits) {
          if (cell.linkedQubits.some((lq) => lq === numQubits)) {
            for (const lq of cell.linkedQubits) {
              if (lq < grid[s].length) {
                grid[s][lq] = null;
              }
            }
          } else {
            // Shift down linked qubits that were above the removed qubit (e.g. classical bits)
            cell.linkedQubits = cell.linkedQubits.map((lq) =>
              lq > numQubits ? lq - 1 : lq,
            );
          }
        }
      }
      grid[s].splice(numQubits, 1);
    }
    return true;
  }

  // Add/Remove Cbits
  function addCbit() {
    if (numCbits >= MAX_CBITS) {
      return false;
    }
    saveState();
    numCbits++;
    for (let s = 0; s < numSteps; s++) {
      grid[s].push(null);
    }
    return true;
  }

  // Remove a classical bit
  function removeCbit() {
    if (numCbits <= 0) {
      return false;
    }
    saveState();
    numCbits--;
    for (let s = 0; s < numSteps; s++) {
      for (let q = 0; q < grid[s].length; q++) {
        const cell = grid[s][q];
        if (cell && cell.linkedQubits) {
          if (cell.linkedQubits.some((lq) => lq === numQubits + numCbits)) {
            for (const lq of cell.linkedQubits) {
              if (lq < grid[s].length) {
                grid[s][lq] = null;
              }
            }
          }
        }
      }
      grid[s].pop();
    }
    return true;
  }

  // Add step column
  function addStep() {
    numSteps++;
    grid.push(new Array(numQubits + numCbits).fill(null));
  }

  // Clear circuit
  function clear() {
    saveState();
    for (let s = 0; s < numSteps; s++) {
      grid[s] = new Array(numQubits + numCbits).fill(null);
    }
  }

  // Convert to operations list for simulator
  function toOperations() {
    const ops = [];
    for (let s = 0; s < numSteps; s++) {
      const processed = new Set();
      for (let q = 0; q < numQubits + numCbits; q++) {
        const cell = grid[s][q];
        if (!cell || processed.has(q)) {
          continue;
        }

        // Mark all linked qubits as processed
        if (cell.linkedQubits) {
          cell.linkedQubits.forEach((lq) => processed.add(lq));
        } else {
          processed.add(q);
        }

        let gateParam = cell.param;
        // If param is null here, check other linked qubits (e.g. target qubit of a multi-gate)
        if (cell.linkedQubits && gateParam == null) {
          for (const lq of cell.linkedQubits) {
            if (grid[s][lq] && grid[s][lq].param != null) {
              gateParam = grid[s][lq].param;
              break;
            }
          }
        }

        if (cell.gate === "f(x)" && gateParam) {
          try {
            const customData = JSON.parse(gateParam);
            let subSteps = customData.steps;
            const minQ = Math.min(...(cell.linkedQubits || [q]));
            const maxQ = Math.max(...(cell.linkedQubits || [q]));
            const numQubits = maxQ - minQ + 1;

            if (typeof subSteps === "string") {
              subSteps = CircuitSerializer.decodeMiniGrid(subSteps, numQubits);
            }
            
            for (let subS = 0; subS < subSteps.length; subS++) {
              const subProcessed = new Set();
              for (let subQ = 0; subQ < subSteps[subS].length; subQ++) {
                const slot = subSteps[subS][subQ];
                if (!slot || slot.role === "wire" || subProcessed.has(subQ)) {
                  continue;
                }
                
                let subParam = null;
                let rawSubParam = null;
                if (slot.param != null) {
                  rawSubParam = slot.param;
                  const info = QuantumGates.get(slot.gate);
                  if (
                    info &&
                    (info.paramType === "u" ||
                      info.paramType === "matrix" ||
                      info.paramType === "custom")
                  ) {
                    subParam = slot.param;
                  } else {
                    subParam = QuantumGates.parseAngle(slot.param);
                  }
                }
                
                if (slot.linkedQubits) {
                  slot.linkedQubits.forEach(q => subProcessed.add(q));
                  const subOp = {
                    gate: slot.gate,
                    qubits: slot.linkedQubits.map(q => minQ + q),
                    param: subParam,
                    rawParam: rawSubParam,
                    step: s
                  };
                  if (slot.controlStates) {
                    subOp.controlStates = [...slot.controlStates];
                  }
                  ops.push(subOp);
                }
              }
            }
          } catch (e) {
            console.error("Failed to unroll custom gate", e);
          }
          continue;
        }

        const info = QuantumGates.get(cell.gate);
        let finalParam = null;
        let rawParam = null;
        if (gateParam != null) {
          rawParam = gateParam;
          if (
            info &&
            (info.paramType === "u" ||
              info.paramType === "matrix" ||
              info.paramType === "custom")
          ) {
            finalParam = gateParam;
          } else {
            finalParam = QuantumGates.parseAngle(gateParam);
          }
        }

        const op = {
          gate: cell.gate,
          qubits: cell.linkedQubits || [q],
          param: finalParam,
          rawParam: rawParam,
          step: s,
        };
        if (cell.controlStates) {
          op.controlStates = [...cell.controlStates];
        }
        ops.push(op);
      }
    }
    return ops;
  }

  // Load from URL Params
  // Decodes a URL query string (e.g. from window.location.search) and
  // rebuilds the circuit grid. Returns { mode, shots } on success, null on failure.
  function loadFromUrlParams(queryString) {
    const result = CircuitSerializer.decode(queryString, {
      init,
      placeGate,
      placeMultiGate,
      updateParam,
    });
    if (!result) {
      return null;
    }
    // Clear undo/redo history after a preset load
    undoStack = [];
    redoStack = [];
    return result;
  }

  // Getters
  function getNumQubits() {
    return numQubits;
  }
  function getNumCbits() {
    return numCbits;
  }
  function getNumSteps() {
    return numSteps;
  }
  function getGrid() {
    return grid;
  }
  function getCell(step, qubit) {
    return grid[step]?.[qubit] || null;
  }

  // Init with defaults
  init(3, 0, 8);

  return {
    init,
    clear,
    undo,
    redo,
    revertLast,
    placeGate,
    placeMultiGate,
    removeGate,
    updateParam,
    toggleControlState,
    addQubit,
    removeQubit,
    addCbit,
    removeCbit,
    addStep,
    toOperations,
    loadFromUrlParams,
    getNumQubits,
    getNumCbits,
    getNumSteps,
    getGrid,
    getCell,
    MAX_QUBITS,
    MAX_CBITS,
  };
})();
