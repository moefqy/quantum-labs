// QUANTUM LABS — Mini Circuit Renderer
// Renders a compact, interactive mini-circuit grid for modals.

import { GateMath } from "../../core/math-renderer.js";
import { QuantumGates } from "../../core/quantum-gates.js";
import { GateSymbolRenderer } from "../../core/gate-symbol-renderer.js";
import { Icons } from "../ui-icons.js";

export const MiniCircuitRenderer = (() => {
  "use strict";

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatParamBadge(cell) {
    if (cell.gate === "U_mat") {
      try {
        const p = typeof cell.param === "string" ? JSON.parse(cell.param) : cell.param;
        return escapeHtml(p.name || "U_mat");
      } catch {
        return "U_mat";
      }
    }
    if (cell.gate === "U") {
      try {
        if (typeof cell.param === "string") {
          if (cell.param.startsWith("{")) {
            return escapeHtml(JSON.parse(cell.param).name || "U");
          }
          if (cell.param.includes("|")) {
            return escapeHtml(cell.param.split("|")[0] || "U");
          }
        } else if (cell.param?.name) {
          return escapeHtml(cell.param.name);
        }
      } catch {
        return "U";
      }
      return "U";
    }
    return GateMath.toHTML(GateMath.formatParam(cell.param));
  }

  // Renders a compact, mini interactive circuit grid
  function render(container, state, editor) {
    const { numQubits, steps, pendingMulti, showAddStep = true } = state;
    if (!container) {
      return;
    }

    const totalCols = steps.length + (showAddStep ? 1 : 0);
    let html = `<div class="et-grid" style="--et-steps:${totalCols};--et-qubits:${numQubits};">`;
    html += "<div class=\"et-grid-corner\"></div>";
    for (let s = 0; s < steps.length; s++) {
      html += `<div class="et-col-head">${GateMath.toHTML(`T_{${s + 1}}`)}</div>`;
    }
    if (showAddStep) {
      html += "<div class=\"et-col-head add-step-btn\" title=\"Add Step\">+</div>";
    }

    // Render the grid cells
    for (let q = 0; q < numQubits; q++) {
      html += `<div class="et-row-head">${GateMath.toHTML(`q_{${q}}`)}</div>`;
      for (let s = 0; s < steps.length; s++) {
        const cell = steps[s][q];
        const isWire = cell !== null && cell.role === "wire";
        const hasGate = cell !== null && !isWire;
        const isTarget = cell && cell.role === "target";
        const isControl = cell && cell.role === "control";
        const isPending =
          pendingMulti &&
          pendingMulti.step === s &&
          pendingMulti.qubits.includes(q);

        let cellClass = "et-cell ql-drop-zone";
        if (hasGate) {
          cellClass += " et-cell-filled ql-placed-gate";
        }
        if (isTarget) {
          cellClass += " et-cell-target";
        }
        if (isControl) {
          cellClass += " et-cell-control";
        }
        if (isPending) {
          cellClass += " et-cell-pending";
        }

        html += `<div class="${cellClass}" data-step="${s}" data-qubit="${q}">`;

        // if the cell is a wire or control gate, render the wire
        if ((isControl || isTarget || (cell && cell.role === "wire")) && cell.linkedQubits && cell.linkedQubits.length > 1) {
          const minQ = Math.min(...cell.linkedQubits);
          if (q === minQ) {
            const maxQ = Math.max(...cell.linkedQubits);
            const span = GateSymbolRenderer.computeConnectorSpan({
              mode: "fixed",
              minQubit: minQ,
              maxQubit: maxQ,
              rowHeight: GateSymbolRenderer.MINI_ROW_PITCH,
              baseOffset: GateSymbolRenderer.CONNECTOR_BASE_OFFSET,
              boxShrink: GateSymbolRenderer.BOX_TARGET_SHRINK,
              topIsBoxTarget: GateSymbolRenderer.isBoxTargetCell(steps[s][minQ], QuantumGates.get),
              bottomIsBoxTarget: GateSymbolRenderer.isBoxTargetCell(steps[s][maxQ], QuantumGates.get),
            });
            html += `<div class="et-connector" style="top:${span.top}px;height:${span.height}px;"></div>`;
          }
        }

        // if it is a control gate, render the control symbol
        if (isControl || isTarget) {
          const gateDef = QuantumGates.get(cell.gate);
          const symbol = GateSymbolRenderer.resolveGateSymbol(gateDef, cell.role);

          switch (symbol.kind) {
            case "dot": {
              const isOpen = GateSymbolRenderer.isOpenControlCell(cell, q);
              html += `<div class="et-ctrl-dot${isOpen ? " open" : ""}"></div>`;
              html += `<div class="edit-param-btn toggle-control-btn" title="${isOpen ? "Switch to 1-Control" : "Switch to 0-Control"}">${Icons.toggleControl}</div>`;
              break;
            }
            case "swap":
              html += "<div class=\"et-swap-x\"></div>";
              break;
            case "cross":
              html += "<div class=\"et-targ-circle\"><div class=\"et-targ-cross\"></div></div>";
              break;
            case "box-label":
              html += `<div class="box-target"><div class="et-cell-label">${GateMath.toHTML(symbol.label)}</div></div>`;
              break;
            default:
              break;
          }

          if (isTarget && gateDef?.param) {
            if (cell.param != null && cell.param !== "") {
              html += `<span class="param-badge">${formatParamBadge(cell)}</span>`;
            }
            html += `<div class="edit-param-btn" title="Edit Parameters">${Icons.edit}</div>`;
          }
        // if it is a single gate, render the gate symbol
        } else if (hasGate && cell.role === "single") {
          const gateDef = QuantumGates.get(cell.gate);
          const label = gateDef?.palette?.label ?? `\\mathbf{${cell.gate}}`;
          html += `<span class="et-cell-label">${GateMath.toHTML(label)}</span>`;
          
          if (cell.param != null && cell.param !== "") {
            html += `<span class="param-badge">${formatParamBadge(cell)}</span>`;
          }
          if (gateDef?.param) {
            html += `<div class="edit-param-btn" title="Edit Parameters">${Icons.edit}</div>`;
          }
        // if the cell is empty, render the empty cell
        } else if (!hasGate) {
          html += "<div class=\"et-cell-empty-inner\"></div>";
        }

        html += "</div>";
      }
      if (showAddStep) {
        html += "<div class=\"et-cell empty\"></div>";
      }
    }
    html += "</div>";
    container.innerHTML = html;

    if (editor) {
      editor.bindSlots();
    }
  }

  return {
    render,
  };
})();
