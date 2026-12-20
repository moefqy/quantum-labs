// QUANTUM LABS — Keyboard
// Global keyboard handler for the circuit builder modal.

import { CircuitModel } from "../tools/circuit-builder/circuit-model.js";
import { CircuitRenderer } from "../tools/circuit-builder/circuit-renderer.js";
import { SimulatorPage } from "../pages/simulator.js";
import { updateQubitDisplay } from "../tools/circuit-builder/circuit-display.js";
import { EventBus } from "./event-bus.js";
import { UI } from "../ui/ui-helpers.js";

// Sets up global keyboard shortcuts for the simulation (e.g., Undo, Redo, Delete, Run).
export function bindKeyboard(runSimulation) {
  document.addEventListener("keydown", (e) => {
    // Don't intercept when typing in inputs
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") {
      return;
    }

    // Escape closes popovers / mini-circuit / pending gates / menus / selection first,
    // and only closes the full tool modal when no transient UI is active.
    if (e.key === "Escape") {
      if (document.getElementById("param-popover")?.classList.contains("show")) {
        document.getElementById("param-cancel")?.click();
        return;
      }
      if (document.getElementById("triple-angle-popover")?.classList.contains("show")) {
        document.getElementById("triple-angle-cancel")?.click();
        return;
      }
      if (document.getElementById("matrix-popover")?.classList.contains("show")) {
        document.getElementById("matrix-popover-cancel")?.click();
        return;
      }
      if (document.getElementById("mini-circuit-modal")?.classList.contains("open")) {
        document.getElementById("mini-circuit-cancel")?.click();
        return;
      }
      if (document.getElementById("export-overlay")?.classList.contains("open")) {
        document.getElementById("export-close")?.click();
        return;
      }
      const openSubModal = document.querySelector(".ql-sub-modal.open");
      if (openSubModal) {
        openSubModal.querySelector(".ql-sub-modal-close")?.click();
        return;
      }

      // Close open menus, pending multi-qubit placement, or gate selection before closing modal
      let dismissedTransient = false;
      if (document.querySelector(".editor-pending")) {
        EventBus.emit("circuit:cancel-pending");
        dismissedTransient = true;
      }
      for (const menuId of ["context-menu", "preset-menu", "export-menu"]) {
        const menu = document.getElementById(menuId);
        if (menu && menu.classList.contains("show")) {
          menu.classList.remove("show");
          dismissedTransient = true;
        }
      }
      const selectedGates = document.querySelectorAll(".placed-gate.selected");
      if (selectedGates.length > 0) {
        selectedGates.forEach((g) => g.classList.remove("selected"));
        dismissedTransient = true;
      }
      if (dismissedTransient) {
        return;
      }

      if (SimulatorPage.isModalOpen()) {
        SimulatorPage.closeTool();
      }
      return;
    }

    // Only handle Circuit Builder shortcuts when Circuit Builder is the active tool
    if (
      !SimulatorPage.isModalOpen() ||
      SimulatorPage.getActiveTool() !== "circuit-builder"
    ) {
      return;
    }

    const key = e.key.toLowerCase();

    // Keyboard shortcuts
    // Undo: Cmd+Z
    if ((e.metaKey || e.ctrlKey) && key === "z" && !e.shiftKey) {
      e.preventDefault();
      if (CircuitModel.undo()) {
        CircuitRenderer.render();
        updateQubitDisplay();
      } else {
        UI.showToast("Nothing to undo", "error");
      }
    // Redo: Cmd+Y or Cmd+Shift+Z
    } else if (
      (e.metaKey || e.ctrlKey) &&
      (key === "y" || (key === "z" && e.shiftKey))
    ) {
      e.preventDefault();
      if (CircuitModel.redo()) {
        CircuitRenderer.render();
        updateQubitDisplay();
      } else {
        UI.showToast("Nothing to redo", "error");
      }
    // Run: Cmd+Enter
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      runSimulation(null);
    // Delete: Delete or Backspace
    } else if (e.key === "Delete" || e.key === "Backspace") {
      const selected = document.querySelector(".placed-gate.selected");
      if (selected) {
        e.preventDefault();
        const step = parseInt(selected.dataset.step);
        const qubit = parseInt(selected.dataset.qubit);
        CircuitModel.removeGate(step, qubit);
        CircuitRenderer.render();
        UI.showToast("Gate deleted");
      }
    }
  });
}
