// QUANTUM LABS — Mini Circuit Modal
// Controls the modal interface for composing custom sub-circuits.

import { GateMath } from "../../core/math-renderer.js";
import { GateSymbolRenderer } from "../../core/gate-symbol-renderer.js";
import { QuantumGates } from "../../core/quantum-gates.js";
import { CircuitEditor } from "../../tools/circuit-builder/circuit-editor.js";
import { MiniCircuitRenderer } from "./mini-circuit-renderer.js";
import { ParamPopover } from "../param-popover.js";
import { CircuitSerializer } from "../../tools/circuit-builder/circuit-serializer.js";
import { UI } from "../ui-helpers.js";
import { App } from "../../app.js";

// Ensure this matches the available gates in the builder
const CUSTOM_GATE_PALETTE_GATES = [
  "H", "X", "Y", "Z", "S", "Sdg", "T", "Tdg", "Rx", "Ry", "Rz",
  "U", "U_mat",
  "CNOT", "CY", "CZ", "CP", "SWAP",
  "Toffoli", "CSWAP", "MCX",
];

export const MiniCircuitModal = (() => {
  "use strict";

  let modalEl = null;
  let miniEditor = null;
  let activeResolve = null;

  // Render the UI HTML template
  function createModalHTML() {
    if (document.getElementById("mini-circuit-modal")) {
      return;
    }
    
    const div = document.createElement("div");
    div.className = "modal-overlay";
    div.id = "mini-circuit-modal";
    div.innerHTML = `
      <div class="modal-container">
        <div class="modal-body et-container" id="mini-circuit-body">
          <div class="param-header">
            <label id="custom-gate-label"></label>
          </div>
          <div id="mini-circuit-palette"></div>
          <div class="et-circuit" id="mini-circuit-grid"></div>
          <div class="modal-actions">
            <div class="modal-actions-left">
              <div class="custom-gate-section mini-circuit-label">Gate Name</div>
              <input type="text" id="custom-gate-name" class="custom-gate-name-input" placeholder="e.g. MyGate">
            </div>
            <div class="modal-actions-right">
              <button class="btn" id="mini-circuit-cancel">Cancel</button>
              <button class="btn btn-primary" id="mini-circuit-ok">OK</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(div);
  }

  // Render the component into the DOM
  function renderPalette(numQubits) {
    const paletteEl = document.getElementById("mini-circuit-palette");
    let allGatesHtml = "";
    
    CUSTOM_GATE_PALETTE_GATES.forEach(id => {
      const g = QuantumGates.get(id);
      if (!g || !g.palette) {
        return;
      }
      const needsMoreQubits =
        (typeof g.targets === "number" && g.targets > numQubits) ||
        (g.targets === "variable" && numQubits < 2);
      const disabledClass = needsMoreQubits ? " disabled" : "";
      const disabledAttr = needsMoreQubits ? " disabled data-disabled=\"true\"" : "";
      allGatesHtml += `<button class="ql-gate-btn et-palette-btn ${g.type === "multi" ? "et-multi" : ""}${disabledClass}" data-gate="${id}"${g.palette.desc ? ` data-desc="${g.palette.desc}"` : ""}${disabledAttr}>
                  <span class="ql-gate-sym">${GateMath?.toHTML(g.palette.label) || id}</span>
                </button>`;
    });

    paletteEl.innerHTML = `
      <div class="gate-category custom-gate-category">
        <div class="ql-group-header custom-group-header">GATE PALETTE</div>
        <div class="mc-gate-grid">${allGatesHtml}</div>
      </div>
      <div class="gate-category">
        <div class="ql-group-header custom-group-header compact">MINI CIRCUIT</div>
      </div>
    `;
  }

  // Opens the custom gate editor.
  // options - Configuration options
  // options.initialName - The initial name of the custom gate
  // options.numQubits - Number of qubits for the grid
  // options.initialSteps - The existing steps data to load (or null for empty)
  // options.isNew - Whether this is a new gate placement
  // Returns - The updated data on OK, or null on Cancel
  function prompt(options) {
    return new Promise((resolve) => {
      createModalHTML();
      modalEl = document.getElementById("mini-circuit-modal");
      activeResolve = resolve;

      const { initialName, numQubits, initialSteps, isNew } = options;
      let stepsData = [];
      if (initialSteps) {
        if (typeof initialSteps === "string") {
          stepsData = CircuitSerializer.decodeMiniGrid(initialSteps, numQubits);
        } else {
          stepsData = JSON.parse(JSON.stringify(initialSteps));
        }
        while (stepsData.length < 7) {
          stepsData.push(new Array(numQubits).fill(null));
        }
      } else {
        stepsData = Array.from({ length: 7 }, () => new Array(numQubits).fill(null));
      }

      const gridEl = document.getElementById("mini-circuit-grid");
      const paletteEl = document.getElementById("mini-circuit-palette");
      const customLabel = document.getElementById("custom-gate-label");
      const nameInput = document.getElementById("custom-gate-name");
      const btnOk = document.getElementById("mini-circuit-ok");
      const btnCancel = document.getElementById("mini-circuit-cancel");

      // Setup UI
      nameInput.value = initialName || "";
      customLabel.innerHTML = GateMath.toHTML("\\mathbf{f}(x)") + (isNew ? " Custom Gate Creation" : " Edit Custom Gate");
      renderPalette(numQubits);
      App.bindTooltips();
      modalEl.classList.add("open");

      // Render the component into the DOM
      const renderGrid = () => {
        if (!miniEditor) {
          return;
        }
        MiniCircuitRenderer.render(
          gridEl,
          {
            numQubits,
            steps: stepsData,
            pendingMulti: miniEditor.getPending ? miniEditor.getPending() : null,
          },
          miniEditor,
        );
        const addBtn = gridEl.querySelector(".add-step-btn");
        if (addBtn) {
          addBtn.addEventListener("click", () => {
            stepsData.push(new Array(numQubits).fill(null));
            renderGrid();
          });
        }
      };

      const showParamPopover = (step, qubit, gate, referenceEl, isNew) => {
        const slot = stepsData[step]?.[qubit];
        const currentParam = slot?.param || null;
        
        ParamPopover.show(
          gate,
          referenceEl,
          (newParam) => {
            if (!miniEditor) {
              return;
            }
            const liveSlot = stepsData[step]?.[qubit];
            if (!liveSlot) {
              return;
            }
            if (liveSlot.linkedQubits && liveSlot.linkedQubits.length > 1) {
              const key = liveSlot.linkedQubits.join(",");
              const minP = Math.min(...liveSlot.linkedQubits);
              const maxP = Math.max(...liveSlot.linkedQubits);
              for (let i = minP; i <= maxP; i++) {
                const c = stepsData[step][i];
                if (c && c.linkedQubits && c.linkedQubits.join(",") === key) {
                  c.param = newParam;
                }
              }
            } else {
              liveSlot.param = newParam;
            }
            renderGrid();
          },
          currentParam,
          () => {
            if (!miniEditor) {
              return;
            }
            if (isNew) {
              clearMiniGate(step, qubit);
              renderGrid();
            }
          }
        );
      };

      const clearMiniGate = (s, q) => {
        const cell = stepsData[s]?.[q];
        if (!cell || cell.role === "wire") {
          return;
        }
        if (cell.linkedQubits && cell.linkedQubits.length > 1) {
          const key = cell.linkedQubits.join(",");
          const minP = Math.min(...cell.linkedQubits);
          const maxP = Math.max(...cell.linkedQubits);
          for (let i = minP; i <= maxP; i++) {
            const c = stepsData[s][i];
            if (c && c.linkedQubits && c.linkedQubits.join(",") === key) {
              stepsData[s][i] = null;
            }
          }
        } else {
          stepsData[s][q] = null;
        }
      };

      miniEditor = CircuitEditor.create({
        gridContainer: gridEl,
        paletteContainer: paletteEl,
        paletteSelector: ".et-palette-btn",
        getGateInfo: (g) => QuantumGates.get(g),
        onPlace: (s, g, q, _p) => {
          const info = QuantumGates.get(g);
          q.forEach((wire) => clearMiniGate(s, wire));
          if (q.length === 1) {
            stepsData[s][q[0]] = { gate: g, role: "single", linkedQubits: [...q] };
          } else {
            const startQ = Math.min(...q);
            const endQ = Math.max(...q);
            for (let i = startQ; i <= endQ; i++) {
              if (!stepsData[s][i]) {
                stepsData[s][i] = { gate: g, role: "wire", linkedQubits: [...q] };
              }
            }
            for (let i = 0; i < q.length; i++) {
              const role =
                g === "CSWAP"
                  ? i === 0
                    ? "control"
                    : "target"
                  : i === q.length - 1
                    ? "target"
                    : "control";
              stepsData[s][q[i]] = { gate: g, role, linkedQubits: [...q] };
            }
          }
          renderGrid();

          if (info && info.param) {
            const anchorQubit = q[q.length - 1];
            const slotEl = gridEl.querySelector(`.ql-placed-gate[data-step="${s}"][data-qubit="${anchorQubit}"]`);
            if (slotEl) {
              showParamPopover(s, anchorQubit, g, slotEl, true);
            }
          }
        },
        onDelete: (s, q) => {
          const slot = stepsData[s][q];
          if (!slot || slot.role === "wire") {
            return;
          }
          clearMiniGate(s, q);
          renderGrid();
        },
        onEditParam: (step, qubit, cellEl) => {
          const slot = stepsData[step]?.[qubit];
          if (slot) {
            showParamPopover(step, qubit, slot.gate, cellEl, false);
          }
        },
        onToggleControl: (step, qubit) => {
          if (
            GateSymbolRenderer.toggleStepControlState(
              stepsData[step],
              qubit,
              QuantumGates.get,
            ) !== null
          ) {
            renderGrid();
          }
        },
        onMove: (oldStep, oldQubit, newStep, newQubit) => {
          const slot = stepsData[oldStep][oldQubit];
          if (!slot || !slot.gate || slot.role === "wire") {
            return;
          }
          
          const deltaQ = newQubit - oldQubit;
          const qubits = slot.linkedQubits || [oldQubit];
          const newQubits = qubits.map(q => q + deltaQ);
          
          if (newQubits.some(q => q < 0 || q >= numQubits)) {
            return;
          }
          
          const savedGate = slot.gate;
          const savedParam = slot.param;
          const savedControlStates = slot.controlStates
            ? [...slot.controlStates]
            : null;

          // Clear old gate without wiping unrelated intermediate gates
          clearMiniGate(oldStep, oldQubit);

          // Clear any existing gate at destination wires
          newQubits.forEach((wire) => clearMiniGate(newStep, wire));
          
          // Place new
          const g = savedGate;
          const q = newQubits;
          if (q.length === 1) {
            stepsData[newStep][q[0]] = { gate: g, role: "single", linkedQubits: [...q] };
            if (savedParam) {
              stepsData[newStep][q[0]].param = savedParam;
            }
          } else {
            const startQ = Math.min(...q);
            const endQ = Math.max(...q);
            for (let i = startQ; i <= endQ; i++) {
              if (!stepsData[newStep][i]) {
                stepsData[newStep][i] = { gate: g, role: "wire", linkedQubits: [...q], param: savedParam };
              }
            }
            for (let i = 0; i < q.length; i++) {
              const role =
                g === "CSWAP"
                  ? i === 0
                    ? "control"
                    : "target"
                  : i === q.length - 1
                    ? "target"
                    : "control";
              const movedCell = { gate: g, role, linkedQubits: [...q], param: savedParam };
              if (savedControlStates) {
                movedCell.controlStates = [...savedControlStates];
              }
              stepsData[newStep][q[i]] = movedCell;
            }
          }
          renderGrid();
        },
        onPendingChange: () => renderGrid()
      });

      renderGrid();

      // Handlers
      const cleanup = (result) => {
        ParamPopover.close();
        modalEl.classList.remove("open");
        
        btnOk.replaceWith(btnOk.cloneNode(true));
        btnCancel.replaceWith(btnCancel.cloneNode(true));
        
        if (typeof miniEditor.destroy === "function") {
          miniEditor.destroy();
        }
        miniEditor = null;
        
        activeResolve(result);
        activeResolve = null;
      };

      document.getElementById("mini-circuit-ok").addEventListener("click", () => {
        const gateName = nameInput.value.trim() || "f(x)";
        let lastFilled = -1;
        for (let i = stepsData.length - 1; i >= 0; i--) {
          if (stepsData[i].some(cell => cell !== null)) {
            lastFilled = i;
            break;
          }
        }
        const prunedSteps = lastFilled >= 0 ? stepsData.slice(0, lastFilled + 1) : [];
        const finalSteps = CircuitSerializer.encodeMiniGrid(prunedSteps);
        cleanup({ name: gateName, steps: finalSteps });
      });

      document.getElementById("mini-circuit-cancel").addEventListener("click", () => {
        cleanup(null);
      });
    });
  }

  return {
    prompt
  };
})();
