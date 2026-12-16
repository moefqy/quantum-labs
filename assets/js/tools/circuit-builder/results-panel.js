// QUANTUM LABS — Results Panel
// Displays state vector, probability chart, and coordinates with the Bloch sphere.

import { EventBus } from "../../core/event-bus.js";
import { EntanglementMath } from "../entanglement-tracker/entanglement-math.js";
import { BlochMath } from "../bloch-explorer/bloch-math.js";
import { BlochSphere } from "../bloch-explorer/bloch-renderer.js";
import { Icons } from "../../ui/ui-icons.js";
import { CircuitModel } from "./circuit-model.js";

export const ResultsPanel = (() => {
  "use strict";

  let lastResult = null;
  let activeFilter = "all";
  let busBound = false;
  let viewRotX = -0.4;
  let viewRotY = -2.15;

  // Binds click events to the result panel tabs (State Vector, Probabilities, Counts).
  function init() {
    // Tab switching
    document.querySelectorAll(".results-tab").forEach((tab) => {
      tab.addEventListener("click", () => switchTab(tab.dataset.tab));
    });

    // Listen to Event Bus once so modal reopens never stack duplicate handlers
    if (!busBound) {
      busBound = true;
      EventBus.on("simulation:start", () => setRunning(true));
      EventBus.on("simulation:complete", ({ result, mode }) => {
        setRunning(false);
        update(result, mode);
      });
      EventBus.on("simulation:clear", () => clear());

      // Redraw Bloch canvases when theme switches
      const themeObserver = new MutationObserver(() => {
        const activeTab = document.querySelector(".results-tab.active")?.dataset
          .tab;
        if (activeTab === "bloch" && lastResult && lastResult.state) {
          renderBloch(lastResult);
        }
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
    }
  }

  // Shows or hides the running indicator on the results panel.
  function setRunning(running) {
    const panel = document.getElementById("results-panel");
    if (!panel) {
      return;
    }
    panel.classList.toggle("results-panel--running", running);
  }

  // Switches the active results tab and re-renders the corresponding content view.
  function switchTab(tabName) {
    document
      .querySelectorAll(".results-tab")
      .forEach((t) => t.classList.remove("active"));
    document
      .querySelectorAll(".tab-pane")
      .forEach((p) => p.classList.remove("active"));

    document
      .querySelector(`.results-tab[data-tab="${tabName}"]`)
      ?.classList.add("active");
    document.getElementById(`pane-${tabName}`)?.classList.add("active");

    // Re-render content for the newly active tab.
    // Guard against stale cross-mode results (e.g. shots result has no .state).
    if (lastResult) {
      if (tabName === "probabilities" && lastResult.probabilities) {
        renderProbabilities(lastResult);
      }
      if (tabName === "counts") {
        renderCounts(lastResult);
      } // renderCounts handles missing counts gracefully
      if (tabName === "state-vector" && lastResult.state) {
        renderStateVector(lastResult);
      }
      if (tabName === "bloch" && lastResult.state) {
        renderBloch(lastResult);
      }
    }
  }

  // Ingests new simulation results and updates the UI based on the current mode (exact vs shots).
  function update(result, mode = "exact") {
    lastResult = result;

    if (mode === "shots") {
      document
        .getElementById("results-filter-container")
        .classList.add("hidden");
      switchTab("counts");
      renderCounts(result);
    } else {
      renderFilterUI(result.state.numQubits);
      // Only auto-switch away from counts tab; preserve active exact-mode tab
      const activeTab = document.querySelector(".results-tab.active")?.dataset
        .tab;
      if (!activeTab || activeTab === "counts") {
        switchTab("probabilities");
      }
      renderStateVector(result);

      // Re-render whichever exact-mode tab is currently visible
      const currentTab = document.querySelector(".results-tab.active")?.dataset
        .tab;
      if (currentTab === "probabilities") {
        renderProbabilities(result);
      } else if (currentTab === "bloch") {
        renderBloch(result);
      }
    }
  }

  // Selects a qubit filter chip and refreshes the active tab
  function setActiveFilter(filterValue) {
    activeFilter = filterValue;

    const container = document.getElementById("results-filter-container");
    if (container) {
      container.querySelectorAll(".filter-chip").forEach((c) => {
        const val = c.dataset.filter === "all" ? "all" : parseInt(c.dataset.filter, 10);
        c.classList.toggle("active", val === activeFilter);
      });
    }

    if (!lastResult || !lastResult.state) {
      return;
    }

    const activeTab = document.querySelector(".results-tab.active")?.dataset
      .tab;
    if (activeTab === "probabilities") {
      renderProbabilities(lastResult);
    } else if (activeTab === "state-vector") {
      renderStateVector(lastResult);
    } else if (activeTab === "bloch") {
      renderBloch(lastResult);
    }
  }

  // Renders the qubit filter pills (All, q0, q1) for viewing reduced state representations.
  function renderFilterUI(numQubits) {
    if (activeFilter !== "all" && (activeFilter < 0 || activeFilter >= numQubits)) {
      activeFilter = "all";
    }
    const container = document.getElementById("results-filter-container");
    if (!container) {
      return;
    }
    container.classList.remove("hidden");

    let html = `<button class="filter-chip ${activeFilter === "all" ? "active" : ""}" data-filter="all">All</button>`;
    for (let q = 0; q < numQubits; q++) {
      html += `<button class="filter-chip ${activeFilter === q ? "active" : ""}" data-filter="${q}">q${q}</button>`;
    }
    container.innerHTML = html;

    container.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const f = chip.dataset.filter;
        setActiveFilter(f === "all" ? "all" : parseInt(f, 10));
      });
    });
  }

  // Renders the raw state vector amplitudes (real and imaginary parts) into the DOM.
  function renderStateVector(result) {
    const container = document.getElementById("statevector-display");
    if (!container || !result || !result.state) {
      return;
    }

    const { state } = result;
    const n = state.numQubits;
    if (activeFilter !== "all" && (activeFilter < 0 || activeFilter >= n)) {
      activeFilter = "all";
    }
    container.innerHTML = "";

    let displayStates = [];

    if (activeFilter === "all") {
      for (let i = 0; i < state.size; i++) {
        displayStates.push({
          real: state.real[i],
          imag: state.imag[i],
          basis: i.toString(2).padStart(n, "0"),
          index: i,
        });
      }
    } else {
      const q = activeFilter;
      const { purity, a_real, a_imag, b_real, b_imag } =
        EntanglementMath.getBlochState(state.real, state.imag, n, q);

      if (purity < 0.99) {
        container.innerHTML = `
          <div class="empty-state error">
            ${Icons.errorCircle}
            <p class="title">Entangled State</p>
            <p>Qubit q${q} is entangled with the system (mixed state) and cannot be represented as a single state vector.</p>
          </div>
        `;
        return;
      }

      displayStates.push({ real: a_real, imag: a_imag, basis: "0", index: 0 });
      displayStates.push({ real: b_real, imag: b_imag, basis: "1", index: 1 });
    }

    for (let s of displayStates) {
      const { real, imag, basis, index } = s;
      const isNonZero = real * real + imag * imag > 1e-6;

      const row = document.createElement("div");
      row.className = isNonZero ? "sv-row sv-nonzero" : "sv-row";
      row.style.animationDelay = `${index * 30}ms`;

      const indexEl = document.createElement("span");
      indexEl.className = "sv-index";
      indexEl.textContent = `${index + 1}.`;

      const basisEl = document.createElement("span");
      basisEl.className = "sv-basis";
      basisEl.textContent = `|${basis}⟩`;

      const ampEl = document.createElement("span");
      ampEl.className = "sv-amplitude";
      const realStr = real.toFixed(3);
      const imagStr =
        imag >= 0 ? `+${imag.toFixed(3)}i` : `${imag.toFixed(3)}i`;
      ampEl.textContent = `${realStr} ${imagStr}`;

      row.appendChild(indexEl);
      row.appendChild(basisEl);
      row.appendChild(ampEl);

      container.appendChild(row);
    }
  }

  // Renders a bar chart of the probability distribution for measuring each state.
  function renderProbabilities(result) {
    const container = document.getElementById("probabilities-display");
    if (!container || !result || !result.state || !result.probabilities) {
      return;
    }

    const { state, probabilities } = result;
    const n = state.numQubits;
    if (activeFilter !== "all" && (activeFilter < 0 || activeFilter >= n)) {
      activeFilter = "all";
    }
    container.innerHTML = "";

    let displayProbs = [];

    if (activeFilter === "all") {
      for (let i = 0; i < state.size; i++) {
        displayProbs.push({
          prob: probabilities[i],
          basis: i.toString(2).padStart(n, "0"),
          index: i,
        });
      }
    } else {
      const q = activeFilter;
      const mask = 1 << (n - 1 - q);
      let prob0 = 0,
        prob1 = 0;
      for (let i = 0; i < state.size; i++) {
        if ((i & mask) === 0) {
          prob0 += probabilities[i];
        } else {
          prob1 += probabilities[i];
        }
      }
      displayProbs.push({ prob: prob0, basis: "0", index: 0 });
      displayProbs.push({ prob: prob1, basis: "1", index: 1 });
    }

    for (let p of displayProbs) {
      const { prob, basis, index } = p;
      const isNonZero = prob > 1e-6;

      const row = document.createElement("div");
      row.className = isNonZero ? "sv-row sv-nonzero" : "sv-row";
      row.style.animationDelay = `${index * 30}ms`;

      const indexEl = document.createElement("span");
      indexEl.className = "sv-index";
      indexEl.textContent = `${index + 1}.`;

      const basisEl = document.createElement("span");
      basisEl.className = "sv-basis";
      basisEl.textContent = `|${basis}⟩`;

      const probEl = document.createElement("span");
      probEl.className = "sv-prob";
      probEl.textContent = `${(prob * 100).toFixed(1)}%`;

      row.appendChild(indexEl);
      row.appendChild(basisEl);
      row.appendChild(probEl);

      // Bar
      const barContainer = document.createElement("div");
      barContainer.className = "sv-bar-container";
      const bar = document.createElement("div");
      bar.className = "sv-bar";
      bar.style.width = "0%";
      // Animate to actual width
      setTimeout(
        () => {
          bar.style.width = `${prob * 100}%`;
        },
        index * 30 + 10,
      );
      barContainer.appendChild(bar);
      row.appendChild(barContainer);

      container.appendChild(row);
    }
  }

  // Renders the aggregated measurement counts from classical bits after a multi-shot run.
  function renderCounts(result) {
    const container = document.getElementById("counts-display");
    if (!container) {
      return;
    }

    if (!result || !result.counts) {
      container.innerHTML = `
        <div class="empty-state">
          ${Icons.play}
          <p>Run the circuit to see measurement counts</p>
        </div>
      `;
      return;
    }

    const { counts } = result;
    container.innerHTML = "";
    
    // Detect no-measurement circuit explicitly via CircuitModel
    const hasMeasurements = CircuitModel.toOperations().some(op => op.gate === "M");
    if (!hasMeasurements) {
      container.innerHTML = `
        <div class="empty-state error">
          ${Icons.errorCircle}
          <p class="title">No Measurement</p>
          <p>Add a measurement gate to a qubit to see shot results.</p>
        </div>
      `;
      return;
    }

    // Sort by descending count
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const maxCount = sorted[0]?.[1] || 1;

    let i = 0;
    for (const [cbits, count] of sorted) {
      const row = document.createElement("div");
      row.className = "sv-row";
      row.style.animationDelay = `${i * 30}ms`;

      const indexEl = document.createElement("span");
      indexEl.className = "sv-index";
      indexEl.textContent = `${i + 1}.`;

      const basisEl = document.createElement("span");
      basisEl.className = "sv-basis";
      basisEl.textContent = `${cbits}`;

      const countEl = document.createElement("span");
      countEl.className = "sv-amplitude";
      countEl.textContent = `${count} shots`;

      row.appendChild(indexEl);
      row.appendChild(basisEl);
      row.appendChild(countEl);

      // Bar
      const barContainer = document.createElement("div");
      barContainer.className = "sv-bar-container";
      const bar = document.createElement("div");
      bar.className = "sv-bar";
      bar.style.width = "0%";
      // Animate to actual width
      setTimeout(
        () => {
          bar.style.width = `${(count / maxCount) * 100}%`;
        },
        i * 30 + 10,
      );
      barContainer.appendChild(bar);
      row.appendChild(barContainer);

      container.appendChild(row);
      i++;
    }
  }

  // Formats a Bloch coordinate without signed negative zero
  function formatCoord(v) {
    return (Math.abs(v) < 5e-3 ? 0 : v).toFixed(2);
  }

  // Classifies a reduced single-qubit state from its Bloch vector length
  function getBlochStatus(len) {
    if (len < 0.02) {
      return { label: "Maximally Entangled", isEntangled: true };
    }
    if (len < 0.99) {
      return { label: "Partially Entangled", isEntangled: true };
    }
    return { label: "Pure", isEntangled: false };
  }

  // Renders reduced single-qubit Bloch balls (grid on All, interactive detail on a selected qubit).
  function renderBloch(result) {
    const container = document.getElementById("bloch-display");
    if (!container || !result || !result.state) {
      return;
    }

    const { state } = result;
    const n = state.numQubits;
    if (activeFilter !== "all" && (activeFilter < 0 || activeFilter >= n)) {
      activeFilter = "all";
    }
    container.innerHTML = "";

    // Multi-qubit overview grid when All is selected
    if (activeFilter === "all" && n > 1) {
      const grid = document.createElement("div");
      grid.className = "bloch-grid";

      for (let q = 0; q < n; q++) {
        const coords = BlochMath.getBlochCoords(state, q);
        const status = getBlochStatus(coords.purity);

        const item = document.createElement("button");
        item.type = "button";
        item.className = "bloch-mini-item";
        item.title = `Inspect q${q} (${status.label})`;

        const canvas = document.createElement("canvas");
        canvas.className = "bloch-mini-canvas";

        const meta = document.createElement("div");
        meta.className = "bloch-mini-meta";
        meta.innerHTML = `
          <span class="bloch-mini-qubit">q${q}</span>
          <span class="bloch-mini-len${status.isEntangled ? " is-entangled" : ""}">‖r‖ ${coords.purity.toFixed(2)}</span>
        `;

        item.appendChild(canvas);
        item.appendChild(meta);
        item.addEventListener("click", () => setActiveFilter(q));
        grid.appendChild(item);

        BlochSphere.renderToCanvas(canvas, coords, {
          size: 120,
          compact: true,
        });
      }

      container.appendChild(grid);
      return;
    }

    // Focused interactive Bloch ball for a single qubit
    const q = activeFilter === "all" ? 0 : activeFilter;
    const coords = BlochMath.getBlochCoords(state, q);
    const len = coords.purity;
    const purity = 0.5 * (1 + len * len);
    const status = getBlochStatus(len);

    const detail = document.createElement("div");
    detail.className = "bloch-detail";

    const wrap = document.createElement("div");
    wrap.className = "bloch-container";

    const canvas = document.createElement("canvas");
    canvas.className = "bloch-detail-canvas";
    wrap.appendChild(canvas);

    const info = document.createElement("div");
    info.className = "bloch-info";
    info.innerHTML = `
      <div class="coord-row">
        <span class="coord-label">State</span>
        <span class="coord-value${status.isEntangled ? " is-entangled" : ""}">${status.label}</span>
      </div>
      <div class="coord-row">
        <span class="coord-label">Bloch (x, y, z)</span>
        <span class="coord-value">(${formatCoord(coords.x)}, ${formatCoord(coords.y)}, ${formatCoord(coords.z)})</span>
      </div>
      <div class="coord-row">
        <span class="coord-label">Length ‖r‖</span>
        <span class="coord-value">${len.toFixed(3)}</span>
      </div>
      <div class="coord-row">
        <span class="coord-label">Purity Tr(ρ²)</span>
        <span class="coord-value">${purity.toFixed(3)}</span>
      </div>
    `;

    detail.appendChild(wrap);
    detail.appendChild(info);
    container.appendChild(detail);

    const drawDetail = () => {
      BlochSphere.renderToCanvas(canvas, coords, {
        size: 240,
        rotX: viewRotX,
        rotY: viewRotY,
      });
    };

    // Drag to rotate camera with pointer capture
    let dragging = false;
    let last = { x: 0, y: 0 };
    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      last = { x: e.clientX, y: e.clientY };
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        // Ignore capture errors on unsupported devices
      }
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) {
        return;
      }
      viewRotY += (e.clientX - last.x) * 0.008;
      viewRotX = Math.max(
        -Math.PI / 2,
        Math.min(Math.PI / 2, viewRotX - (e.clientY - last.y) * 0.008),
      );
      last = { x: e.clientX, y: e.clientY };
      drawDetail();
    });
    const stopDrag = () => {
      dragging = false;
    };
    canvas.addEventListener("pointerup", stopDrag);
    canvas.addEventListener("pointercancel", stopDrag);

    drawDetail();
  }

  // Clears all result views and displays empty state placeholders.
  function clear() {
    lastResult = null;
    activeFilter = "all";
    viewRotX = -0.4;
    viewRotY = -2.15;

    const filterContainer = document.getElementById("results-filter-container");
    if (filterContainer) {
      filterContainer.classList.add("hidden");
      filterContainer.innerHTML = "";
    }

    const emptyHTML = (msg) => `
      <div class="empty-state">
        ${Icons.play}
        <p>${msg}</p>
      </div>
    `;

    const svContainer = document.getElementById("statevector-display");
    if (svContainer) {
      svContainer.innerHTML = emptyHTML(
        "Run the circuit to see the state vector",
      );
    }

    const probContainer = document.getElementById("probabilities-display");
    if (probContainer) {
      probContainer.innerHTML = emptyHTML(
        "Run the circuit to see probabilities",
      );
    }

    const countsContainer = document.getElementById("counts-display");
    if (countsContainer) {
      countsContainer.innerHTML = emptyHTML(
        "Run the circuit to see measurement counts",
      );
    }

    const blochContainer = document.getElementById("bloch-display");
    if (blochContainer) {
      blochContainer.innerHTML = emptyHTML(
        "Run the circuit to see Bloch spheres",
      );
    }
  }

  return {
    init,
    update,
    clear,
    setRunning,
    switchTab,
  };
})();
