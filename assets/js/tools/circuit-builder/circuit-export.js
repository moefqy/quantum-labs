// QUANTUM LABS — Circuit Export
// UI coordinator for circuit export: modal overlay, copy-to-clipboard, and PNG capture.
// Code generation is delegated to core exporter modules.

import { CircuitModel } from "./circuit-model.js";
import { exportQiskit } from "../../core/exporters/qiskit-exporter.js";
import { exportCirq } from "../../core/exporters/cirq-exporter.js";
import { exportOpenQasm } from "../../core/exporters/openqasm-exporter.js";
import { exportLatex } from "../../core/exporters/latex-exporter.js";
import { AppState } from "../../core/app-state.js";
import { UI } from "../../ui/ui-helpers.js";

export const ExportManager = (() => {
  "use strict";

  // Capture the current quantum circuit DOM element and download it as a PNG image.
  function exportToPNG() {
    const board = document.getElementById("circuit-board");
    if (!board) {
      return;
    }

    if (typeof html2canvas === "undefined") {
      UI.showToast("PNG library is still loading, try again", "error");
      return;
    }

    UI.showToast("Exporting PNG…");

    // Temporarily shrink board to fit its contents exactly
    const originalMinHeight = board.style.minHeight;
    const originalMinWidth = board.style.minWidth;
    board.style.minHeight = "auto";
    board.style.minWidth = "max-content";

    html2canvas(board, {
      backgroundColor: getComputedStyle(document.body).getPropertyValue("--obsidian").trim(),
      scale: 2,
      useCORS: true,
    })
      .then((canvas) => {
        board.style.minHeight = originalMinHeight;
        board.style.minWidth = originalMinWidth;

        const link = document.createElement("a");
        link.download = "quantum-circuit.png";
        link.href = canvas.toDataURL("image/png");
        link.click();
        UI.showToast("PNG saved");
      })
      .catch(() => {
        board.style.minHeight = originalMinHeight;
        board.style.minWidth = originalMinWidth;
        UI.showToast("PNG export failed", "error");
      });
  }

  // Read current circuit state from CircuitModel and AppState.
  function getCircuitData() {
    return {
      numQubits: CircuitModel.getNumQubits(),
      numCbits: CircuitModel.getNumCbits(),
      numSteps: CircuitModel.getNumSteps(),
      grid: CircuitModel.getGrid(),
      operations: CircuitModel.toOperations(),
      mode: AppState.getMode(),
      shots: AppState.getShots(),
    };
  }

  // Generate and display LaTeX code for the current circuit.
  function exportToLatex() {
    UI.showExportModal("LaTeX (Qcircuit)", exportLatex(getCircuitData()));
  }

  // Generate and display Qiskit Python code for the current circuit.
  function exportToQiskit() {
    UI.showExportModal("Qiskit Python Code", exportQiskit(getCircuitData()));
  }

  // Generate and display Cirq Python code for the current circuit.
  function exportToCirq() {
    UI.showExportModal("Cirq Python Code", exportCirq(getCircuitData()));
  }

  // Generate and display OpenQASM 3.0 code for the current circuit.
  function exportToOpenQasm() {
    UI.showExportModal("OpenQASM 3.0", exportOpenQasm(getCircuitData()));
  }

  return {
    exportToPNG,
    exportToLatex,
    exportToQiskit,
    exportToCirq,
    exportToOpenQasm,
  };
})();
