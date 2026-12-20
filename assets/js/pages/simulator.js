// QUANTUM LABS — Simulator
// Shows available tools as cards. Clicking opens a full-screen modal.

import { EventBus } from "../core/event-bus.js";
import { GateMath } from "../core/math-renderer.js";
import { Icons } from "../ui/ui-icons.js";
import { renderBlochExplorer } from "../tools/bloch-explorer/bloch-explorer.js";
import { renderCircuitBuilder } from "../tools/circuit-builder/circuit-builder.js";
import { renderEntanglementTracker } from "../tools/entanglement-tracker/entanglement-tracker.js";
import { renderStateAnalyzer } from "../tools/state-analyzer/state-analyzer.js";
import { renderQeccSimulator } from "../tools/qecc-simulator/qecc-simulator.js";
import { renderQldpcSimulator } from "../tools/qldpc-simulator/qldpc-simulator.js";

export const SimulatorPage = (() => {
  "use strict";

  let modalOpen = false;
  let activeTool = null;
  let closeTimer = null;

  // Close any open tool modal when the user navigates via browser Back/Forward
  EventBus.on("router:popstate", () => {
    if (modalOpen) {
      closeTool();
    }
  });

  const TOOLS = [
    {
      id: "circuit-builder",
      name: "Circuit Builder",
      desc: "Drag-and-drop quantum circuit designer with real-time state-vector simulation. Build circuits visually, run simulations, and analyze results.",
      icon: Icons.moduleGrid,
      status: "ready",
      statusLabel: "Available",
    },
    {
      id: "bloch-explorer",
      name: "Bloch Sphere Explorer",
      desc: "Interactive 3D Bloch sphere visualization. Explore single-qubit states, apply gates, and see transformations on the sphere.",
      icon: Icons.moduleSphere,
      status: "ready",
      statusLabel: "Available",
    },
    {
      id: "state-analyzer",
      name: "State & Matrix Analyzer",
      desc: "Mathematical playground for quantum computing. Build tensor products, view unitary matrices, and analyze state vectors.",
      icon: Icons.moduleState,
      status: "ready",
      statusLabel: "Available",
    },
    {
      id: "entanglement-tracker",
      name: "Entanglement Tracker",
      get desc() {
        return `Visualize Von Neumann entropy, quantum mutual information, and conditional entropy. Discover the quantum signature: ${GateMath.toHTML("S(q_i|q_j) < 0")}.`;
      },
      icon: Icons.moduleNetwork,
      status: "ready",
      statusLabel: "Available",
    },
    {
      id: "qecc-simulator",
      name: "QECC Simulator",
      desc: "Design and analyze quantum error-correcting codes. Define stabilizer generators, visualize the full QECC pipeline, and verify single-qubit error correction.",
      icon: Icons.moduleShield,
      status: "ready",
      statusLabel: "Available",
    },
    {
      id: "qldpc-simulator",
      name: "qLDPC Simulator",
      desc: "Construct Hypergraph Product, Bivariate Bicycle, and sparse CSS qLDPC codes. Inspect algebraic derivations, check circuits, and step through iterative decoding.",
      icon: Icons.moduleLdpc,
      status: "ready",
      statusLabel: "Available",
    },
  ];

  // Injects the Simulator page HTML, generating the grid of available quantum tools.
  function render(container) {
    container.innerHTML = `
      <section class="section">
        <h2 class="section-title">Quantum Tools</h2>
        <p class="section-desc">Select a tool to open it. Each tool runs entirely in your browser.</p>
        <div class="tools-grid">
          ${TOOLS.map(
            (tool) => `
            <div class="tool-card ${tool.status === "soon" ? "disabled" : ""}" data-tool="${tool.id}">
              <div class="tool-card-icon">${tool.icon}</div>
              <div class="tool-card-arrow">
                ${Icons.arrowRight}
              </div>
              <h3>${tool.name}</h3>
              <p>${tool.desc}</p>
              <span class="tool-card-badge ${tool.status}">${tool.statusLabel}</span>
            </div>
          `,
          ).join("")}
        </div>
      </section>

      <footer class="site-footer">
        <p>© 2026 Quantum Labs by <a href="https://moefqy.com" target="_blank">moefqy.com</a>. All rights reserved.</p>
      </footer>
    `;

    // Bind tool card clicks
    container.querySelectorAll(".tool-card:not(.disabled)").forEach((card) => {
      card.addEventListener("click", () => openTool(card.dataset.tool));
    });
  }

  // Triggers the full-screen modal overlay and renders the selected tool's interface inside it.
  function openTool(toolId) {
    const tool = TOOLS.find((t) => t.id === toolId);
    if (!tool || tool.status === "soon") {
      return;
    }

    // Cancel any pending close wipe so a quick reopen cannot be cleared mid-flight
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    if (activeTool) {
      EventBus.emit("tool:closed", activeTool);
    }

    const overlay = document.getElementById("modal-overlay");
    const title = overlay.querySelector(".modal-title h2");
    const icon = overlay.querySelector(".modal-title .modal-icon");
    const body = overlay.querySelector(".modal-body");

    title.textContent = tool.name;
    icon.innerHTML = tool.icon;

    // Show modal container (hidden via .entering opacity: 0) before mounting so tools measure live layout dimensions
    overlay.classList.add("entering");
    overlay.classList.add("open");

    // Render tool content
    if (toolId === "circuit-builder") {
      if (typeof renderCircuitBuilder === "function") {
        renderCircuitBuilder(body);
      }
    } else if (toolId === "bloch-explorer") {
      if (typeof renderBlochExplorer === "function") {
        renderBlochExplorer(body);
      }
    } else if (toolId === "state-analyzer") {
      if (typeof renderStateAnalyzer === "function") {
        renderStateAnalyzer(body);
      }
    } else if (toolId === "entanglement-tracker") {
      if (typeof renderEntanglementTracker === "function") {
        renderEntanglementTracker(body);
      }
    } else if (toolId === "qecc-simulator") {
      if (typeof renderQeccSimulator === "function") {
        renderQeccSimulator(body);
      }
    } else if (toolId === "qldpc-simulator") {
      if (typeof renderQldpcSimulator === "function") {
        renderQldpcSimulator(body);
      }
    }

    requestAnimationFrame(() => {
      overlay.classList.remove("entering");
    });

    modalOpen = true;
    activeTool = toolId;
    document.body.classList.add("modal-open");
  }

  // Hides the full-screen modal overlay and clears its DOM contents.
  function closeTool() {
    const prevTool = activeTool;
    const overlay = document.getElementById("modal-overlay");
    overlay.classList.remove("open");
    modalOpen = false;
    activeTool = null;

    document.body.classList.remove("modal-open");
    EventBus.emit("tool:closed", prevTool);

    // Clean up modal body after close transition
    if (closeTimer) {
      clearTimeout(closeTimer);
    }
    closeTimer = setTimeout(() => {
      closeTimer = null;
      if (!modalOpen) {
        const body = overlay.querySelector(".modal-body");
        if (body) {
          body.innerHTML = "";
        }
      }
    }, 300);
  }

  // Returns true if the tool modal is currently visible on screen.
  function isModalOpen() {
    return modalOpen;
  }

  // Returns the active tool id (e.g. "circuit-builder"), or null if closed.
  function getActiveTool() {
    return activeTool;
  }

  return { render, openTool, closeTool, isModalOpen, getActiveTool };
})();
