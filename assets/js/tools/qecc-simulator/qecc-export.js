// QUANTUM LABS — QECC Export
// UI coordinator for QECC export: modal overlay and copy-to-clipboard.
// Code generation is delegated to core exporter modules.

import { exportQeccQiskit } from "../../core/exporters/qecc-qiskit-exporter.js";
import { exportQeccCirq } from "../../core/exporters/qecc-cirq-exporter.js";
import { Icons } from "../../ui/ui-icons.js";
import { UI } from "../../ui/ui-helpers.js";

export const QECCExportManager = (() => {
  "use strict";

  let activeKeyHandler = null;

  // Create and display the export overlay for generated Qiskit or Cirq code.
  function showExportModal(title, code) {
    let overlay = document.getElementById("export-overlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "export-overlay";
      overlay.className = "export-overlay";
      overlay.innerHTML = `
        <div class="export-backdrop"></div>
        <div class="export-dialog">
          <div class="export-dialog-header">
            <h3 class="export-dialog-title"></h3>
            <button class="modal-close" id="export-close" title="Close">
              ${Icons.close}
            </button>
          </div>
          <div class="export-dialog-body">
            <div class="export-code-wrap">
              <pre class="export-code"><code id="export-code-content"></code></pre>
              <button class="btn btn-primary export-copy-btn" id="export-copy-btn">Copy</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
    }

    overlay.querySelector(".export-dialog-title").textContent = title;
    document.getElementById("export-code-content").textContent = code;
    overlay.classList.add("open");

    if (activeKeyHandler) {
      document.removeEventListener("keydown", activeKeyHandler);
      activeKeyHandler = null;
    }

    const closeModal = () => {
      overlay.classList.remove("open");
      if (activeKeyHandler) {
        document.removeEventListener("keydown", activeKeyHandler);
        activeKeyHandler = null;
      }
    };

    document.getElementById("export-close").onclick = closeModal;
    overlay.querySelector(".export-backdrop").onclick = closeModal;

    const onKey = (e) => {
      if (e.key === "Escape") closeModal();
    };
    activeKeyHandler = onKey;
    document.addEventListener("keydown", onKey);

    document.getElementById("export-copy-btn").onclick = () => {
      const btn = document.getElementById("export-copy-btn");
      UI.copyToClipboard(code)
        .then(() => {
          btn.textContent = "Copied!";
          setTimeout(() => (btn.textContent = "Copy"), 2000);
        })
        .catch(() => {
          UI.showToast("Copy failed", "error");
        });
    };
  }

  // Generate and display Qiskit Python code for the analyzed QECC code.
  function exportToQiskit(qeccData) {
    if (!qeccData) return;
    const code = exportQeccQiskit(qeccData);
    showExportModal("Qiskit Python Code", code);
  }

  // Generate and display Cirq Python code for the analyzed QECC code.
  function exportToCirq(qeccData) {
    if (!qeccData) return;
    const code = exportQeccCirq(qeccData);
    showExportModal("Cirq Python Code", code);
  }

  return {
    exportToQiskit,
    exportToCirq,
  };
})();
