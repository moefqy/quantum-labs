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

  const MAX_VISIBLE_ROWS = 64;

  let lastResult = null;
  let activeFilter = "all";
  let activeProbFormat = "percent";
  let activeAmplitudeFormat = "rect";
  let activeBlochFormat = "cartesian";
  let hideZeros = false;
  let showAllRows = false;
  let busBound = false;
  let viewRotX = -0.4;
  let viewRotY = -2.15;

  // Filters basis rows for independent zero-hiding and max-row truncation, returning footer state.
  function filterStateRows(items, options = {}) {
    const {
      hideZeros: shouldHideZeros = false,
      showAllRows: shouldShowAll = false,
      maxRows = MAX_VISIBLE_ROWS,
    } = options;

    const totalCount = items.length;
    const nonZeroItems = items.filter((item) => item.isNonZero);
    const hasZeros = nonZeroItems.length > 0 && nonZeroItems.length < totalCount;
    const activeHideZeros = Boolean(shouldHideZeros && hasZeros);
    const filtered = activeHideZeros ? nonZeroItems : items;
    const needsCap = filtered.length > maxRows;
    const visible = needsCap && !shouldShowAll ? filtered.slice(0, maxRows) : filtered;
    const showFooter = hasZeros || needsCap;

    const unit = activeHideZeros ? "non-zero" : "states";
    const statusText =
      needsCap && !shouldShowAll
        ? `Showing ${visible.length} of ${filtered.length} ${unit}`
        : `Showing all ${filtered.length} ${unit}`;

    return {
      visible,
      totalCount,
      filteredCount: filtered.length,
      hasZeros,
      activeHideZeros,
      needsCap,
      showFooter,
      statusText,
    };
  }

  // Appends the sticky dual-action footer ("Hide/Show zeros" and "Show all/fewer") when needed.
  function appendExpandFooter(container, meta, rerender) {
    if (!meta.showFooter) {
      return;
    }

    const footer = document.createElement("div");
    footer.className = "sv-expand-row";

    const label = document.createElement("span");
    label.textContent = meta.statusText;
    footer.appendChild(label);

    const actions = document.createElement("div");
    actions.className = "sv-expand-actions";

    if (meta.hasZeros) {
      const zeroBtn = document.createElement("button");
      zeroBtn.type = "button";
      zeroBtn.className = "sv-ghost-link";
      zeroBtn.textContent = meta.activeHideZeros ? "Show zeros" : "Hide zeros";
      zeroBtn.addEventListener("click", () => {
        hideZeros = !hideZeros;
        rerender();
      });
      actions.appendChild(zeroBtn);
    }

    if (meta.hasZeros && meta.needsCap) {
      const sep = document.createElement("span");
      sep.className = "sv-expand-sep";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "·";
      actions.appendChild(sep);
    }

    if (meta.needsCap) {
      const capBtn = document.createElement("button");
      capBtn.type = "button";
      capBtn.className = "sv-ghost-link";
      capBtn.textContent = showAllRows ? "Show fewer" : "Show all";
      capBtn.addEventListener("click", () => {
        showAllRows = !showAllRows;
        rerender();
      });
      actions.appendChild(capBtn);
    }

    footer.appendChild(actions);
    container.appendChild(footer);
  }

  // Formats a probability value in percentage ("percent") or 0–1 decimal ("decimal") form.
  function formatProbability(prob, format = "percent") {
    const cleanProb = prob < 1e-9 ? 0 : Math.min(1, prob);
    if (format === "decimal") {
      return cleanProb.toFixed(3);
    }
    return `${(cleanProb * 100).toFixed(1)}%`;
  }

  // Formats Bloch spherical angles (θ in [0°, 180°], φ in [0°, 360°)) with pole/origin guards.
  function formatBlochAngles(coords) {
    if (!coords || coords.purity < 0.02) {
      return {
        defined: false,
        detail: "Undefined (‖r‖ = 0)",
        compact: "—°, —°",
      };
    }

    const rawTheta = (coords.theta * 180) / Math.PI;
    const theta1 = Math.max(0, Math.min(180, Math.round(rawTheta * 10) / 10));
    const theta0 = Math.max(0, Math.min(180, Math.round(rawTheta)));

    const xy = Math.hypot(coords.x, coords.y);
    let phi1 = 0;
    let phi0 = 0;
    if (xy >= 1e-4) {
      let rawPhi = ((coords.phi * 180) / Math.PI) % 360;
      if (rawPhi < 0) {
        rawPhi += 360;
      }
      phi1 = Math.round(rawPhi * 10) / 10;
      if (phi1 >= 360) {
        phi1 = 0;
      }
      phi0 = Math.round(rawPhi);
      if (phi0 >= 360) {
        phi0 = 0;
      }
    }

    return {
      defined: true,
      detail: `(${theta1.toFixed(1)}°, ${phi1.toFixed(1)}°)`,
      compact: `${theta0}°, ${phi0}°`,
    };
  }

  // Returns the 2-way unit switch descriptor for the given exact-mode results tab.
  function getTabSwitchConfig(tabName) {
    if (tabName === "probabilities") {
      return {
        ariaLabel: "Probability format",
        current: activeProbFormat,
        options: [
          { value: "percent", label: "%", title: "Percentage (0–100%)" },
          { value: "decimal", label: "P", title: "Decimal Probability (0–1)" },
        ],
      };
    }
    if (tabName === "state-vector") {
      return {
        ariaLabel: "Amplitude format",
        current: activeAmplitudeFormat,
        options: [
          { value: "rect", label: "i", title: "Rectangular (a + bi)" },
          { value: "polar", label: "°", title: "Polar Degrees (r ∠ θ°)" },
        ],
      };
    }
    if (tabName === "bloch") {
      return {
        ariaLabel: "Bloch coordinate format",
        current: activeBlochFormat,
        options: [
          { value: "cartesian", label: "r", title: "Bloch Vector (x, y, z)" },
          { value: "angles", label: "°", title: "Spherical Angles (θ°, φ°)" },
        ],
      };
    }
    return null;
  }

  // Formats a complex amplitude (real, imag) in rectangular ("rect") or polar degree ("polar") form.
  function formatAmplitude(real, imag, format = "rect") {
    if (format === "polar") {
      const mag = Math.hypot(real, imag);
      const cleanMag = mag < 5e-4 ? 0 : mag;
      const magStr = cleanMag.toFixed(3);
      if (cleanMag === 0) {
        return { mag: magStr, phase: "0.0°", text: `${magStr} ∠ 0.0°` };
      }

      const deg = (Math.atan2(imag, real) * 180) / Math.PI;
      let rounded = Math.round(deg * 10) / 10;
      if (Object.is(rounded, -0) || Math.abs(rounded) < 0.05) {
        rounded = 0;
      } else if (rounded <= -180) {
        rounded = 180;
      }
      const phaseStr = `${rounded.toFixed(1)}°`;
      return { mag: magStr, phase: phaseStr, text: `${magStr} ∠ ${phaseStr}` };
    }

    const cleanReal = Math.abs(real) < 5e-4 ? 0 : real;
    const cleanImag = Math.abs(imag) < 5e-4 ? 0 : imag;
    const realStr = cleanReal.toFixed(3);
    const imagStr =
      cleanImag >= 0 ? `+${cleanImag.toFixed(3)}i` : `${cleanImag.toFixed(3)}i`;
    return { mag: null, phase: null, text: `${realStr} ${imagStr}` };
  }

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

    syncTabSwitchUI(tabName);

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

  // Applies the selected unit toggle option for the currently active exact-mode tab.
  function setActiveTabFormat(tabName, formatValue) {
    if (tabName === "probabilities") {
      if ((formatValue !== "percent" && formatValue !== "decimal") || activeProbFormat === formatValue) {
        return;
      }
      activeProbFormat = formatValue;
      syncTabSwitchUI(tabName);
      if (lastResult && lastResult.probabilities) {
        renderProbabilities(lastResult);
      }
      return;
    }

    if (tabName === "state-vector") {
      if ((formatValue !== "rect" && formatValue !== "polar") || activeAmplitudeFormat === formatValue) {
        return;
      }
      activeAmplitudeFormat = formatValue;
      syncTabSwitchUI(tabName);
      if (lastResult && lastResult.state) {
        renderStateVector(lastResult);
      }
      return;
    }

    if (tabName === "bloch") {
      if ((formatValue !== "cartesian" && formatValue !== "angles") || activeBlochFormat === formatValue) {
        return;
      }
      activeBlochFormat = formatValue;
      syncTabSwitchUI(tabName);
      if (lastResult && lastResult.state) {
        renderBloch(lastResult);
      }
    }
  }

  // Updates the top-left micro-capsule buttons to match the active tab without shifting filter chips.
  function syncTabSwitchUI(tabName) {
    const formatGroup = document.getElementById("sv-format-group");
    if (!formatGroup) {
      return;
    }
    const cfg = getTabSwitchConfig(tabName);
    if (!cfg) {
      formatGroup.classList.add("hidden");
      return;
    }

    formatGroup.classList.remove("hidden");
    const switchEl = formatGroup.querySelector(".sv-format-switch");
    if (!switchEl) {
      return;
    }
    switchEl.setAttribute("aria-label", cfg.ariaLabel);
    switchEl.innerHTML = cfg.options
      .map(
        (opt) =>
          `<button type="button" class="sv-format-btn ${cfg.current === opt.value ? "active" : ""}" data-format="${opt.value}" title="${opt.title}">${opt.label}</button>`,
      )
      .join("");

    switchEl.querySelectorAll(".sv-format-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setActiveTabFormat(tabName, btn.dataset.format);
      });
    });
  }

  // Renders the top-left unit switch and qubit filter pills (All, q0, q1).
  function renderFilterUI(numQubits) {
    if (activeFilter !== "all" && (activeFilter < 0 || activeFilter >= numQubits)) {
      activeFilter = "all";
    }
    const container = document.getElementById("results-filter-container");
    if (!container) {
      return;
    }
    container.classList.remove("hidden");

    const activeTab =
      document.querySelector(".results-tab.active")?.dataset.tab || "probabilities";

    let chipsHtml = `<button type="button" class="filter-chip ${activeFilter === "all" ? "active" : ""}" data-filter="all">All</button>`;
    for (let q = 0; q < numQubits; q++) {
      chipsHtml += `<button type="button" class="filter-chip ${activeFilter === q ? "active" : ""}" data-filter="${q}">q${q}</button>`;
    }

    container.innerHTML = `
      <div class="sv-format-group" id="sv-format-group">
        <div class="sv-format-switch" role="group"></div>
        <span class="sv-format-divider" aria-hidden="true"></span>
      </div>
      ${chipsHtml}
    `;

    syncTabSwitchUI(activeTab);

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
        const real = state.real[i];
        const imag = state.imag[i];
        displayStates.push({
          real,
          imag,
          isNonZero: real * real + imag * imag > 1e-6,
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

      displayStates.push({
        real: a_real,
        imag: a_imag,
        isNonZero: a_real * a_real + a_imag * a_imag > 1e-6,
        basis: "0",
        index: 0,
      });
      displayStates.push({
        real: b_real,
        imag: b_imag,
        isNonZero: b_real * b_real + b_imag * b_imag > 1e-6,
        basis: "1",
        index: 1,
      });
    }

    const rowMeta = filterStateRows(displayStates, { hideZeros, showAllRows });

    for (let rowPos = 0; rowPos < rowMeta.visible.length; rowPos++) {
      const { real, imag, isNonZero, basis, index } = rowMeta.visible[rowPos];

      const row = document.createElement("div");
      row.className = isNonZero ? "sv-row sv-nonzero" : "sv-row";
      row.style.animationDelay = `${Math.min(rowPos, 20) * 20}ms`;

      const indexEl = document.createElement("span");
      indexEl.className = "sv-index";
      indexEl.textContent = `${index + 1}.`;

      const basisEl = document.createElement("span");
      basisEl.className = "sv-basis";
      basisEl.textContent = `|${basis}⟩`;

      const ampEl = document.createElement("span");
      ampEl.className = "sv-amplitude";
      const amp = formatAmplitude(real, imag, activeAmplitudeFormat);
      if (activeAmplitudeFormat === "polar") {
        ampEl.innerHTML = `${amp.mag} <span class="sv-polar-phase">${Icons.phasorAngle} ${amp.phase}</span>`;
      } else {
        ampEl.textContent = amp.text;
      }

      row.appendChild(indexEl);
      row.appendChild(basisEl);
      row.appendChild(ampEl);

      container.appendChild(row);
    }

    appendExpandFooter(container, rowMeta, () => renderStateVector(result));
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
        const prob = probabilities[i];
        displayProbs.push({
          prob,
          isNonZero: prob > 1e-6,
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
      displayProbs.push({ prob: prob0, isNonZero: prob0 > 1e-6, basis: "0", index: 0 });
      displayProbs.push({ prob: prob1, isNonZero: prob1 > 1e-6, basis: "1", index: 1 });
    }

    const rowMeta = filterStateRows(displayProbs, { hideZeros, showAllRows });

    for (let rowPos = 0; rowPos < rowMeta.visible.length; rowPos++) {
      const { prob, isNonZero, basis, index } = rowMeta.visible[rowPos];
      const animDelay = Math.min(rowPos, 20) * 20;

      const row = document.createElement("div");
      row.className = isNonZero ? "sv-row sv-nonzero" : "sv-row";
      row.style.animationDelay = `${animDelay}ms`;

      const indexEl = document.createElement("span");
      indexEl.className = "sv-index";
      indexEl.textContent = `${index + 1}.`;

      const basisEl = document.createElement("span");
      basisEl.className = "sv-basis";
      basisEl.textContent = `|${basis}⟩`;

      const probEl = document.createElement("span");
      probEl.className = "sv-prob";
      probEl.textContent = formatProbability(prob, activeProbFormat);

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
        animDelay + 10,
      );
      barContainer.appendChild(bar);
      row.appendChild(barContainer);

      container.appendChild(row);
    }

    appendExpandFooter(container, rowMeta, () => renderProbabilities(result));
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
        const metaValue =
          activeBlochFormat === "angles"
            ? formatBlochAngles(coords).compact
            : `‖r‖ ${coords.purity.toFixed(2)}`;
        meta.innerHTML = `
          <span class="bloch-mini-qubit">q${q}</span>
          <span class="bloch-mini-len${status.isEntangled ? " is-entangled" : ""}">${metaValue}</span>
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
    const coordRowHtml =
      activeBlochFormat === "angles"
        ? `
      <div class="coord-row">
        <span class="coord-label">Angles (θ, φ)</span>
        <span class="coord-value">${formatBlochAngles(coords).detail}</span>
      </div>`
        : `
      <div class="coord-row">
        <span class="coord-label">Bloch (x, y, z)</span>
        <span class="coord-value">(${formatCoord(coords.x)}, ${formatCoord(coords.y)}, ${formatCoord(coords.z)})</span>
      </div>`;
    info.innerHTML = `
      <div class="coord-row">
        <span class="coord-label">State</span>
        <span class="coord-value${status.isEntangled ? " is-entangled" : ""}">${status.label}</span>
      </div>${coordRowHtml}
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
    showAllRows = false;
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
    filterStateRows,
    formatProbability,
    formatAmplitude,
    formatBlochAngles,
  };
})();
