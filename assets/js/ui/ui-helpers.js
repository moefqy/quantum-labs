// QUANTUM LABS — Ui Helpers
// Reusable HTML generators and event binders for sidebar components.

import { Icons } from "./ui-icons.js";

export const UI = (() => {
  "use strict";

  const MAX_VISIBLE_ROWS = 32;
  let activeExportKeyHandler = null;

  // HTML Generators

  // Returns a group header element string.
  function groupHeader(text) {
    return `<div class="ql-group-header">${text}</div>`;
  }

  // Returns a complete accordion section HTML string.
  // id: unique accordion ID, title: label, bodyHtml: inner content, open: default state
  function accordion(id, title, bodyHtml, open = true) {
    return `
      <div class="ql-accordion${open ? " ql-accordion--open" : ""}" id="${id}">
        <div class="ql-accordion-header" data-acc="${id}">
          <span class="ql-accordion-title">${title}</span>
          ${Icons.chevronDown}
        </div>
        <div class="ql-accordion-body">
          ${bodyHtml}
        </div>
      </div>`;
  }

  // Returns a single gate item HTML string (standard format, matches CB draggable style).
  // gate: data-gate value, sym: inner KaTeX symbol HTML, name: label text
  // extraClasses: optional extra CSS classes, extraAttrs: optional extra HTML attributes string
  function gateButton(gate, sym, name, extraClasses = "", extraAttrs = "") {
    return `<div class="ql-gate-btn ${extraClasses}" data-gate="${gate}" ${extraAttrs}>
      <span class="ql-gate-sym">${sym}</span>
      <span class="ql-gate-label">${name}</span>
    </div>`;
  }

  // Event Binders

  // Binds accordion toggle behavior to all ql-accordion-header elements within a container.
  function bindAccordions(container) {
    if (!container) {
      return;
    }
    container.querySelectorAll(".ql-accordion-header").forEach((header) => {
      header.addEventListener("click", () => {
        const accId = header.dataset.acc;
        const acc = document.getElementById(accId);
        if (acc) {
          acc.classList.toggle("ql-accordion--open");
        }
      });
    });
  }

  // Binds a mobile FAB toggle to show/hide a bottom-sheet panel.
  // panelSelector: CSS selector for the panel element to toggle.
  function bindMobileToggle(panelSelector) {
    const mobileToggle = document.getElementById("ql-mobile-toggle");
    if (!mobileToggle) {
      return;
    }
    const ICON_HAMBURGER = Icons.hamburger;
    const ICON_CLOSE = Icons.close;
    mobileToggle.addEventListener("click", () => {
      const panel = document.querySelector(panelSelector);
      if (!panel) {
        return;
      }
      panel.classList.toggle("show");
      mobileToggle.innerHTML = panel.classList.contains("show")
        ? ICON_CLOSE
        : ICON_HAMBURGER;
    });
  }

  // Toast Notifications
  // Shows a transient toast notification at the bottom of the screen.
  function showToast(message, type = "success") {
    const existing = document.querySelector(".toast");
    if (existing) {
      existing.remove();
    }

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("removing");
      toast.addEventListener("animationend", () => toast.remove());
    }, 2000);
  }

  // Clipboard
  function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return Promise.reject();
  }

  // Binds a visual range slider to a number input, syncing their values.
  function bindSlider(slider, input, callback) {
    if (!slider || !input) {
      return;
    }
    slider.addEventListener("input", (e) => {
      input.value = e.target.value;
      if (callback) {
        callback(e.target.value);
      }
    });
    input.addEventListener("input", (e) => {
      const raw = e.target.value.trim();
      if (raw === "") {
        return; // Allow user to clear and type a new value without immediate clamping
      }
      let v = parseFloat(raw);
      if (isNaN(v)) {
        return;
      }
      if (input.hasAttribute("min")) {
        v = Math.max(v, parseFloat(input.getAttribute("min")));
      }
      if (input.hasAttribute("max")) {
        v = Math.min(v, parseFloat(input.getAttribute("max")));
      }
      slider.value = v;
      if (callback) {
        callback(v);
      }
    });
    input.addEventListener("change", (e) => {
      const min = input.hasAttribute("min")
        ? parseFloat(input.getAttribute("min"))
        : null;
      const max = input.hasAttribute("max")
        ? parseFloat(input.getAttribute("max"))
        : null;
      let v = parseFloat(e.target.value);
      if (isNaN(v)) {
        v = min !== null ? min : 0;
      }
      if (min !== null) {
        v = Math.max(v, min);
      }
      if (max !== null) {
        v = Math.min(v, max);
      }
      input.value = v; // enforce clamped value visually on blur
      slider.value = v;
      if (callback) {
        callback(v);
      }
    });
  }

  // Export Code Modal
  // Create and display the shared export overlay for generated code snippets.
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

    if (activeExportKeyHandler) {
      document.removeEventListener("keydown", activeExportKeyHandler);
      activeExportKeyHandler = null;
    }

    const closeModal = () => {
      overlay.classList.remove("open");
      if (activeExportKeyHandler) {
        document.removeEventListener("keydown", activeExportKeyHandler);
        activeExportKeyHandler = null;
      }
    };

    document.getElementById("export-close").onclick = closeModal;
    overlay.querySelector(".export-backdrop").onclick = closeModal;

    const onKey = (e) => {
      if (e.key === "Escape") closeModal();
    };
    activeExportKeyHandler = onKey;
    document.addEventListener("keydown", onKey);

    document.getElementById("export-copy-btn").onclick = () => {
      const btn = document.getElementById("export-copy-btn");
      copyToClipboard(code)
        .then(() => {
          btn.textContent = "Copied!";
          setTimeout(() => (btn.textContent = "Copy"), 2000);
        })
        .catch(() => {
          showToast("Copy failed", "error");
        });
    };
  }

  // Sub-Modal Shell
  // Create a lazy, reusable sub-modal controller for block/derivation inspection dialogs.
  function createSubModal(id) {
    let modalEl = null;
    let currentOnClose = null;

    function ensureMounted() {
      if (modalEl && modalEl.isConnected) return modalEl;
      const existing = document.getElementById(id);
      if (existing) {
        modalEl = existing;
        return modalEl;
      }

      const div = document.createElement("div");
      div.className = "modal-overlay ql-sub-modal";
      div.id = id;
      div.setAttribute("role", "dialog");
      div.setAttribute("aria-modal", "true");
      div.innerHTML = `
        <div class="modal-container">
          <div class="modal-body" id="${id}-body">
            <div class="param-header">
              <label id="${id}-title"></label>
            </div>
            <div id="${id}-content"></div>
            <div class="modal-actions">
              <div class="modal-actions-right">
                <button class="btn ql-sub-modal-close" id="${id}-close">Close</button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(div);
      modalEl = div;

      div.querySelector(`#${id}-close`).addEventListener("click", close);
      div.addEventListener("click", (e) => {
        if (e.target === div) close();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modalEl?.classList.contains("open")) {
          e.stopImmediatePropagation();
          close();
        }
      });

      return modalEl;
    }

    function open({ title, html, onClose = null, afterRender = null, resetScroll = false }) {
      const el = ensureMounted();
      if (!el) return;

      currentOnClose = onClose;
      const titleEl = el.querySelector(`#${id}-title`);
      const contentEl = el.querySelector(`#${id}-content`);
      titleEl.textContent = title;
      contentEl.innerHTML = html;

      el.classList.add("open");
      if (resetScroll) contentEl.scrollTop = 0;
      if (typeof afterRender === "function") {
        requestAnimationFrame(() => afterRender(contentEl));
      }
    }

    function close() {
      if (!modalEl) return;
      modalEl.classList.remove("open");
      if (typeof currentOnClose === "function") currentOnClose();
      currentOnClose = null;
    }

    return { open, close };
  }

  // List Expand Footer
  // Appends a sticky status and action footer ("Show all" / "Show fewer" / "Hide zeros") to a scrollable list panel.
  function appendExpandFooter(container, { statusText, actions = [] }) {
    if (!container || actions.length === 0) {
      return;
    }

    const footer = document.createElement("div");
    footer.className = "ql-expand-row";

    const label = document.createElement("span");
    label.textContent = statusText;
    footer.appendChild(label);

    const actionsEl = document.createElement("div");
    actionsEl.className = "ql-expand-actions";

    actions.forEach((action, idx) => {
      if (idx > 0) {
        const sep = document.createElement("span");
        sep.className = "ql-expand-sep";
        sep.setAttribute("aria-hidden", "true");
        sep.textContent = "·";
        actionsEl.appendChild(sep);
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ql-ghost-link";
      btn.textContent = action.label;
      btn.addEventListener("click", action.onClick);
      actionsEl.appendChild(btn);
    });

    footer.appendChild(actionsEl);
    container.appendChild(footer);
  }

  return {
    MAX_VISIBLE_ROWS,
    groupHeader,
    accordion,
    gateButton,
    bindAccordions,
    bindMobileToggle,
    showToast,
    copyToClipboard,
    bindSlider,
    showExportModal,
    createSubModal,
    appendExpandFooter,
  };
})();
