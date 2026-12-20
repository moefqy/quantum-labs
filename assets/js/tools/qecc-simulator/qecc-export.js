// QUANTUM LABS — QECC Export
// UI coordinator for QECC export: modal overlay and copy-to-clipboard.
// Code generation is delegated to core exporter modules.

import { exportQeccQiskit } from "../../core/exporters/qecc-qiskit-exporter.js";
import { exportQeccCirq } from "../../core/exporters/qecc-cirq-exporter.js";
import { UI } from "../../ui/ui-helpers.js";

export const QECCExportManager = (() => {
  "use strict";

  // Generate and display Qiskit Python code for the analyzed QECC code.
  function exportToQiskit(qeccData) {
    if (!qeccData) return;
    UI.showExportModal("Qiskit Python Code", exportQeccQiskit(qeccData));
  }

  // Generate and display Cirq Python code for the analyzed QECC code.
  function exportToCirq(qeccData) {
    if (!qeccData) return;
    UI.showExportModal("Cirq Python Code", exportQeccCirq(qeccData));
  }

  return {
    exportToQiskit,
    exportToCirq,
  };
})();
