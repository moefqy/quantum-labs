// QUANTUM LABS — qLDPC Simulator
// Interactive tool for designing and analyzing quantum LDPC stabilizer codes.
// Supports Hypergraph Product (HGP), Bivariate Bicycle (BB), and Custom Sparse CSS codes (N <= 144).

import { QLDPCMath } from "./qldpc-math.js";
import { QLDPCBlockModal } from "./qldpc-block-modal.js";
import { QLDPCSerializer } from "./qldpc-serializer.js";
import { UI } from "../../ui/ui-helpers.js";
import { Icons } from "../../ui/ui-icons.js";
import { UIComponent } from "../../ui/ui-component.js";
import { EventBus } from "../../core/event-bus.js";
import { GateMath } from "../../core/math-renderer.js";

// Main qLDPC simulator component following QECCSimulator's paper-pipeline architecture.
class QLDPCSimulator extends UIComponent {
  // Initialize component state and bound handlers.
  constructor() {
    super();
    this.state = {
      family: "hgp",          // "hgp" | "bb" | "custom"
      analysisResult: null,   // last successful QLDPCMath code analysis
      activeBlock: null,      // pipeline block currently highlighted
      activeTab: "syndrome",  // "syndrome" | "generator"
      showAllLut: false,      // expand full single-error LUT on large codes
      showAllGens: false,     // expand full stabilizer generator list on large codes
    };

    this.handleAnalyze = this.handleAnalyze.bind(this);
    this.handleBlockClick = this.handleBlockClick.bind(this);
    this.handlePresetLoad = this.handlePresetLoad.bind(this);
    this.handleClear = this.handleClear.bind(this);
    this._onDocClick = null;
    this._onToolClosed = null;
  }

  // Detach document and modal close listeners.
  _cleanupListeners() {
    if (this._onDocClick) {
      document.removeEventListener("click", this._onDocClick);
      this._onDocClick = null;
    }
    if (this._onToolClosed) {
      EventBus.off("tool:closed", this._onToolClosed);
      this._onToolClosed = null;
    }
  }

  // Render the qLDPC simulator HTML template.
  template() {
    return `
      <div class="app-shell qecc-app-shell qldpc-app-shell" id="qldpc-shell">
        <div class="cb-controls-wrapper" id="cb-controls-wrapper">
          <!-- Toolbar -->
          <header class="toolbar" id="toolbar">
            <div class="toolbar-left"></div>

            <div class="toolbar-center">
              <button class="btn btn-success" id="qldpc-analyze" title="Analyze (Ctrl+Enter)">
                ${Icons.play}
                <span>Analyze</span>
              </button>
              <button class="btn" id="qldpc-clear" title="Clear All">
                ${Icons.trash}
                <span>Clear</span>
              </button>
            </div>

            <div class="toolbar-right">
              <div class="preset-dropdown">
                <button class="btn btn-icon" id="qldpc-preset-btn" title="Load Preset Code">
                  ${Icons.preset}
                </button>
                <div class="preset-menu" id="qldpc-preset-menu">
                  ${Object.values(QLDPCMath.PRESETS)
                    .map(
                      (p) => `
                    <button class="preset-menu-item" data-preset="${p.id}">
                      <div class="preset-name">${p.name}</div>
                      <div class="preset-desc">${p.codeType}</div>
                    </button>`,
                    )
                    .join("")}
                </div>
              </div>
              <div class="toolbar-divider"></div>
              <button class="btn btn-icon" id="qldpc-copy-link" title="Copy Shareable Link">
                ${Icons.link}
              </button>
            </div>
          </header>

          <!-- LEFT: Controls -->
          <div class="sidebar" id="qldpc-controls">
            ${UI.groupHeader("SETUP")}

            ${UI.accordion(
              "qldpc-acc-family",
              "Code Type",
              `<div class="ql-gate-grid ql-gate-grid--3col" id="qldpc-family-grid">
                ${UI.gateButton("hgp", "", "Hypergraph Product", `qecc-type-btn ${this.state.family === "hgp" ? "active" : ""}`)}
                ${UI.gateButton("bb", "", "Bivariate Bicycle", `qecc-type-btn ${this.state.family === "bb" ? "active" : ""}`)}
                ${UI.gateButton("custom", "", "Custom CSS", `qecc-type-btn ${this.state.family === "custom" ? "active" : ""}`)}
              </div>`,
            )}

            ${UI.accordion(
              "qldpc-acc-def",
              "Parity-check Matrix",
              `
              <!-- HGP Inputs -->
              <div id="qldpc-hgp-wrapper">
                <div class="qecc-matrix-field">
                  <label class="qecc-matrix-label" for="qldpc-h1">Matrix of ${GateMath.toHTML("H_1")}</label>
                  <textarea
                    class="qecc-matrix-input"
                    id="qldpc-h1"
                    placeholder="Example:&#10;1 1 0&#10;0 1 1"
                    spellcheck="false"
                    autocomplete="off"
                    rows="6"
                  ></textarea>
                </div>
                <div class="qecc-matrix-field">
                  <label class="qecc-matrix-label" for="qldpc-h2">Matrix of ${GateMath.toHTML("H_2")}</label>
                  <textarea
                    class="qecc-matrix-input"
                    id="qldpc-h2"
                    placeholder="Example:&#10;1 1 0&#10;0 1 1"
                    spellcheck="false"
                    autocomplete="off"
                    rows="6"
                  ></textarea>
                </div>
              </div>

              <!-- BB Inputs -->
              <div id="qldpc-bb-wrapper" class="hidden">
                <div class="qldpc-two-col">
                  <div class="qecc-matrix-field">
                    <label class="qecc-matrix-label" for="qldpc-l">Order ${GateMath.toHTML("\\ell")}</label>
                    <input class="qecc-matrix-input qldpc-text-input" id="qldpc-l" type="number" min="2" max="36" placeholder="e.g. 6" />
                  </div>
                  <div class="qecc-matrix-field">
                    <label class="qecc-matrix-label" for="qldpc-m">Order ${GateMath.toHTML("m")}</label>
                    <input class="qecc-matrix-input qldpc-text-input" id="qldpc-m" type="number" min="2" max="36" placeholder="e.g. 6" />
                  </div>
                </div>
                <div class="qecc-matrix-field">
                  <label class="qecc-matrix-label" for="qldpc-a">Polynomial ${GateMath.toHTML("A(x,y)")}</label>
                  <input class="qecc-matrix-input qldpc-text-input" id="qldpc-a" type="text" placeholder="e.g. x^3 + y + y^2" spellcheck="false" autocomplete="off" />
                </div>
                <div class="qecc-matrix-field">
                  <label class="qecc-matrix-label" for="qldpc-b">Polynomial ${GateMath.toHTML("B(x,y)")}</label>
                  <input class="qecc-matrix-input qldpc-text-input" id="qldpc-b" type="text" placeholder="e.g. y^3 + x + x^2" spellcheck="false" autocomplete="off" />
                </div>
              </div>

              <!-- Custom Sparse CSS Inputs -->
              <div id="qldpc-custom-wrapper" class="hidden">
                <div class="qecc-matrix-field">
                  <label class="qecc-matrix-label" for="qldpc-hx">Matrix of ${GateMath.toHTML("H_X")}</label>
                  <textarea
                    class="qecc-matrix-input"
                    id="qldpc-hx"
                    placeholder="Example:&#10;1 0 0 1 0 1 1&#10;0 1 0 1 1 0 1&#10;0 0 1 0 1 1 1"
                    spellcheck="false"
                    autocomplete="off"
                    rows="6"
                  ></textarea>
                </div>
                <div class="qecc-matrix-field">
                  <label class="qecc-matrix-label" for="qldpc-hz">Matrix of ${GateMath.toHTML("H_Z")}</label>
                  <textarea
                    class="qecc-matrix-input"
                    id="qldpc-hz"
                    placeholder="Example:&#10;1 0 0 1 0 1 1&#10;0 1 0 1 1 0 1&#10;0 0 1 0 1 1 1"
                    spellcheck="false"
                    autocomplete="off"
                    rows="6"
                  ></textarea>
                </div>
              </div>

              <div class="qecc-matrix-hint" id="qldpc-hint">
                Rows must be separated by newlines, columns by spaces.
              </div>
              `,
            )}
          </div>
        </div>

        <!-- Mobile toggle FAB -->
        <button class="ql-mobile-toggle" id="ql-mobile-toggle" aria-label="Toggle Controls">
          ${Icons.hamburger}
        </button>

        <!-- CENTER: Paper-Style qLDPC Pipeline + Params -->
        <div class="canvas-area qecc-center" id="qldpc-center">
          <div class="qecc-center-title">qLDPC Pipeline</div>

          <div class="qecc-pipeline" id="qldpc-pipeline" aria-label="qLDPC pipeline diagram">
            ${this._renderPipeline()}
          </div>

          <div class="qecc-center-bottom">
            <div class="qecc-params-block hidden" id="qldpc-params-block"></div>
            <div class="qecc-note">
              <b>Note:</b> This tool evaluates sparse CSS qLDPC codes up to ${GateMath.toHTML(`N \\le ${QLDPCMath.MAX_QUBITS}`)} physical qubits (including the ${GateMath.toHTML("[[144, 12, 12]]")} Gross Code). Sparse CSS is the dominant family on current hardware roadmaps for its decoupled ${GateMath.toHTML("X/Z")} checks and fast binary decoding; for small non-CSS codes (e.g., ${GateMath.toHTML("[[5, 1, 3]]")} Perfect Code), use the QECC Simulator.
            </div>
          </div>
        </div>

        <!-- RIGHT: Tabbed Results Panel (Syndrome | Generator) -->
        <div class="results-panel" id="qldpc-results">
          <div class="qecc-results-tabs" id="qldpc-results-tabs">
            <button class="qecc-tab active" data-tab="syndrome">Syndrome</button>
            <button class="qecc-tab" data-tab="generator">Generator</button>
          </div>

          <div class="qecc-tab-body" id="qldpc-syndrome-body">
            <div class="qecc-empty-state">
              ${Icons.play}
              <p>Analyze a code to see the syndrome lookup table.</p>
            </div>
          </div>

          <div class="qecc-tab-body hidden" id="qldpc-generator-body">
            <div class="qecc-empty-state">
              ${Icons.play}
              <p>Analyze a code to see the stabilizer generators.</p>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Render the paper-style clickable qLDPC pipeline diagram matching QECC Simulator's quantum state flow.
  _renderPipeline() {
    return `
      <div class="paper-pipeline">
        <!-- ROW 1: Main quantum error-correction flow -->
        <div class="paper-row">

          <div class="paper-inputs">
            <div class="paper-wire"><span>${GateMath.toHTML("|0\\rangle")}</span><div class="paper-arrow"></div></div>
            <div class="paper-dots">${GateMath.toHTML("\\vdots")}</div>
            <div class="paper-wire"><span>${GateMath.toHTML("|0\\rangle")}</span><div class="paper-arrow"></div></div>
            <div class="paper-wire"><span>${GateMath.toHTML("|\\psi\\rangle")}</span><div class="paper-arrow"></div></div>
          </div>

          <button class="qecc-pipe-block" data-block="encoder" id="qldpc-block-encoder" disabled aria-label="Encoder">
            Encoder
          </button>

          <div class="paper-wire-inline">
            <div class="paper-label">${GateMath.toHTML("|\\psi_L\\rangle")}</div>
            <div class="paper-line"><div class="paper-arrow"></div></div>
          </div>

          <button class="qecc-pipe-block qecc-pipe-block--noise" data-block="quantum-channel" id="qldpc-block-quantum-channel" disabled aria-label="Quantum Channels">
            Quantum<br>Channels
          </button>

          <div class="paper-wire-inline">
            <div class="paper-label">${GateMath.toHTML("|\\psi_R\\rangle")}</div>
            <div class="paper-line"><div class="paper-arrow"></div></div>
          </div>

          <div class="paper-stabilizer-col">
            <button class="qecc-pipe-block" data-block="stabilizer" id="qldpc-block-stabilizer" disabled aria-label="Stabilizer">
              Stabilizer
            </button>
            <div class="paper-vertical-bus">
              <div class="v-wire"><div class="v-arrow"></div></div>
              <div class="v-dots">${GateMath.toHTML("\\cdots")}</div>
              <div class="v-wire"><div class="v-arrow"></div></div>
            </div>
          </div>

          <div class="paper-wire-inline">
            <div class="paper-label">${GateMath.toHTML("|\\psi_R\\rangle")}</div>
            <div class="paper-line"><div class="paper-arrow"></div></div>
          </div>

          <div class="paper-correction-col">
            <button class="qecc-pipe-block" data-block="correction" id="qldpc-block-correction" disabled aria-label="Error Correction">
              Error<br>Correction
            </button>
          </div>

          <div class="paper-wire-inline paper-wire-out">
            <div class="paper-line"><div class="paper-arrow"></div></div>
            <div class="paper-label">${GateMath.toHTML("|\\hat{\\psi}_L\\rangle")}</div>
          </div>

        </div>

        <!-- ROW 2: Syndrome Processing branch -->
        <div class="paper-row paper-row-syndrome">
          <div class="paper-spacer"></div>

          <div class="paper-inputs">
            <div class="paper-wire"><span>${GateMath.toHTML("|0\\rangle")}</span><div class="paper-arrow"></div></div>
            <div class="paper-dots">${GateMath.toHTML("\\vdots")}</div>
            <div class="paper-wire"><span>${GateMath.toHTML("|0\\rangle")}</span><div class="paper-arrow"></div></div>
          </div>

          <button class="qecc-pipe-block" data-block="syndrome" id="qldpc-block-syndrome" disabled aria-label="Syndrome Processing">
            Syndrome<br>Processing
          </button>

          <div class="paper-feedback-route">
            <div class="route-label">${GateMath.toHTML("s \\rightarrow \\hat{E}")}</div>
            <div class="route-line-h"></div>
            <div class="route-corner">
              <div class="route-line-v"></div>
              <div class="route-arrow-up"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Cache references to component DOM elements.
  bindElements() {
    this.elements = {
      analyzeBtn: this.container.querySelector("#qldpc-analyze"),
      clearBtn: this.container.querySelector("#qldpc-clear"),
      presetBtn: this.container.querySelector("#qldpc-preset-btn"),
      presetMenu: this.container.querySelector("#qldpc-preset-menu"),
      copyLinkBtn: this.container.querySelector("#qldpc-copy-link"),
      hgpWrapper: this.container.querySelector("#qldpc-hgp-wrapper"),
      bbWrapper: this.container.querySelector("#qldpc-bb-wrapper"),
      customWrapper: this.container.querySelector("#qldpc-custom-wrapper"),
      h1Input: this.container.querySelector("#qldpc-h1"),
      h2Input: this.container.querySelector("#qldpc-h2"),
      lInput: this.container.querySelector("#qldpc-l"),
      mInput: this.container.querySelector("#qldpc-m"),
      aInput: this.container.querySelector("#qldpc-a"),
      bInput: this.container.querySelector("#qldpc-b"),
      hxInput: this.container.querySelector("#qldpc-hx"),
      hzInput: this.container.querySelector("#qldpc-hz"),
      hintEl: this.container.querySelector("#qldpc-hint"),
      paramsBlock: this.container.querySelector("#qldpc-params-block"),
      syndromeBody: this.container.querySelector("#qldpc-syndrome-body"),
      generatorBody: this.container.querySelector("#qldpc-generator-body"),
    };
  }

  // Return all sidebar input controls across the three qLDPC code families.
  _getAllInputs() {
    return [
      this.elements.h1Input,
      this.elements.h2Input,
      this.elements.lInput,
      this.elements.mInput,
      this.elements.aInput,
      this.elements.bInput,
      this.elements.hxInput,
      this.elements.hzInput,
    ];
  }

  // Bind component event listeners and register modal cleanup.
  bindEvents() {
    UI.bindAccordions(this.container);
    UI.bindMobileToggle("#cb-controls-wrapper");

    this.elements.analyzeBtn?.addEventListener("click", () => this.handleAnalyze(true));
    this.elements.clearBtn?.addEventListener("click", this.handleClear);

    this.container.querySelectorAll(".qecc-type-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        this._setFamily(e.currentTarget.dataset.gate);
      });
    });

    this._getAllInputs().forEach((input) => {
      input?.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          this.handleAnalyze(true);
        }
      });
    });

    this.container.querySelectorAll(".qecc-pipe-block").forEach((btn) => {
      btn.addEventListener("click", this.handleBlockClick);
    });

    this.container.querySelectorAll(".qecc-tab").forEach((tab) => {
      tab.addEventListener("click", (e) => {
        this._switchTab(e.currentTarget.dataset.tab);
      });
    });

    if (this.elements.presetBtn && this.elements.presetMenu) {
      this.elements.presetBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.elements.presetMenu.classList.toggle("show");
      });
    }

    this.container.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", this.handlePresetLoad);
    });

    this.elements.copyLinkBtn?.addEventListener("click", () => {
      QLDPCSerializer.updateURL(this);
      UI.copyToClipboard(window.location.href)
        .then(() => UI.showToast("Link copied to clipboard!"))
        .catch(() => UI.showToast("Failed to copy link", "error"));
    });

    this._cleanupListeners();
    this._onDocClick = () => {
      this.elements.presetMenu?.classList.remove("show");
    };
    document.addEventListener("click", this._onDocClick);

    this._onToolClosed = (toolId) => {
      if (!toolId || toolId === "qldpc-simulator") {
        this._cleanupListeners();
      }
    };
    EventBus.on("tool:closed", this._onToolClosed);
  }

  // Render initial family inputs state.
  render() {
    this._updateFamilyUI();
  }

  // Event Handlers

  // Switch active code construction family and reset previous analysis.
  _setFamily(newFamily) {
    if (!QLDPCMath.CODE_FAMILIES[newFamily] || newFamily === this.state.family) return;
    this.state.family = newFamily;
    this.state.analysisResult = null;
    this._updateFamilyUI();
    this._clearResults();
    this._clearError();
  }

  // Sync sidebar input fields with the selected code family.
  _updateFamilyUI() {
    const fam = this.state.family;
    this.container.querySelectorAll(".qecc-type-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.gate === fam);
    });
    this.elements.hgpWrapper?.classList.toggle("hidden", fam !== "hgp");
    this.elements.bbWrapper?.classList.toggle("hidden", fam !== "bb");
    this.elements.customWrapper?.classList.toggle("hidden", fam !== "custom");

    this._clearError();
  }

  // Load a curated HGP or BB preset from the toolbar dropdown.
  handlePresetLoad(e) {
    const presetId = e.currentTarget.dataset.preset;
    const preset = QLDPCMath.PRESETS[presetId];
    if (!preset) return;

    this.elements.presetMenu?.classList.remove("show");
    window.history.replaceState({}, "", `${window.location.pathname}?${preset.query}`);
    QLDPCSerializer.initFromURL(this, QLDPCMath);
    UI.showToast(`Loaded preset: ${preset.name}`);
  }

  // Clear all inputs, results, and URL parameters.
  handleClear() {
    this._getAllInputs().forEach((el) => {
      if (el) el.value = "";
    });
    this.state.analysisResult = null;
    this.state.showAllLut = false;
    this.state.showAllGens = false;
    this._clearResults();
    this._clearError();
    window.history.replaceState({}, "", window.location.pathname);
    UI.showToast("Inputs cleared");
  }

  // Parse custom inputs, enforce N <= 144, and run full GF(2) qLDPC analysis.
  handleAnalyze(showToast = true) {
    this._clearError();
    const fam = this.state.family;
    let code = null;

    if (fam === "hgp") {
      const h1Text = this.elements.h1Input?.value.trim() ?? "";
      const h2Text = this.elements.h2Input?.value.trim() ?? "";
      if (!h1Text || !h2Text) {
        this._showError(`Both ${GateMath.toHTML("H_1")} and ${GateMath.toHTML("H_2")} are required.`);
        return;
      }
      const H1 = QLDPCMath.parseBinaryMatrix(h1Text);
      const H2 = QLDPCMath.parseBinaryMatrix(h2Text);
      if (!H1) {
        this._showError(`${GateMath.toHTML("H_1")}: invalid binary matrix. Use 0 and 1 separated by spaces.`);
        return;
      }
      if (!H2) {
        this._showError(`${GateMath.toHTML("H_2")}: invalid binary matrix. Use 0 and 1 separated by spaces.`);
        return;
      }
      const n = H1[0].length * H2[0].length + H1.length * H2.length;
      if (n > QLDPCMath.MAX_QUBITS) {
        this._showError(`N = ${n} exceeds the maximum supported value of N ≤ ${QLDPCMath.MAX_QUBITS}.`);
        return;
      }
      code = QLDPCMath.buildHGP(H1, H2);
    } else if (fam === "bb") {
      const lRaw = this.elements.lInput?.value.trim() ?? "";
      const mRaw = this.elements.mInput?.value.trim() ?? "";
      const aStr = this.elements.aInput?.value.trim() ?? "";
      const bStr = this.elements.bInput?.value.trim() ?? "";

      if (!/^\d+$/.test(lRaw) || !/^\d+$/.test(mRaw)) {
        this._showError(`Cyclic orders ${GateMath.toHTML("\\ell")} and ${GateMath.toHTML("m")} must be integers ≥ 2.`);
        return;
      }
      const l = parseInt(lRaw, 10);
      const m = parseInt(mRaw, 10);

      if (l < 2 || m < 2) {
        this._showError(`Cyclic orders ${GateMath.toHTML("\\ell")} and ${GateMath.toHTML("m")} must be integers ≥ 2.`);
        return;
      }
      const n = 2 * l * m;
      if (n > QLDPCMath.MAX_QUBITS) {
        this._showError(`N = 2·${l}·${m} = ${n} exceeds the maximum supported value of N ≤ ${QLDPCMath.MAX_QUBITS}.`);
        return;
      }
      const aTerms = QLDPCMath.parsePolynomial(aStr);
      const bTerms = QLDPCMath.parsePolynomial(bStr);
      if (!aTerms) {
        this._showError(`${GateMath.toHTML("A(x,y)")}: invalid polynomial. Example: x^3 + y + y^2.`);
        return;
      }
      if (!bTerms) {
        this._showError(`${GateMath.toHTML("B(x,y)")}: invalid polynomial. Example: y^3 + x + x^2.`);
        return;
      }
      code = QLDPCMath.buildBB(l, m, aStr, bStr, aTerms, bTerms);
    } else {
      const hxText = this.elements.hxInput?.value.trim() ?? "";
      const hzText = this.elements.hzInput?.value.trim() ?? "";
      if (!hxText || !hzText) {
        this._showError(`Both ${GateMath.toHTML("H_X")} and ${GateMath.toHTML("H_Z")} are required.`);
        return;
      }
      const Hx = QLDPCMath.parseBinaryMatrix(hxText);
      const Hz = QLDPCMath.parseBinaryMatrix(hzText);
      if (!Hx) {
        this._showError(`${GateMath.toHTML("H_X")}: invalid binary matrix. Use 0 and 1 separated by spaces.`);
        return;
      }
      if (!Hz) {
        this._showError(`${GateMath.toHTML("H_Z")}: invalid binary matrix. Use 0 and 1 separated by spaces.`);
        return;
      }
      if (Hx[0].length !== Hz[0].length) {
        this._showError(`${GateMath.toHTML("H_X")} and ${GateMath.toHTML("H_Z")} must have the same number of columns (${GateMath.toHTML("N")}).`);
        return;
      }
      const n = Hx[0].length;
      if (n > QLDPCMath.MAX_QUBITS) {
        this._showError(`N = ${n} exceeds the maximum supported value of N ≤ ${QLDPCMath.MAX_QUBITS}.`);
        return;
      }
      code = QLDPCMath.buildCustomCSS(Hx, Hz);
      if (!code.ortho) {
        this._showError(`CSS condition failed: ${GateMath.toHTML("H_X H_Z^T \\neq 0 \\pmod{2}")}. Stabilizers must commute.`);
        return;
      }
    }

    this.state.analysisResult = code;
    this.state.showAllLut = false;
    this.state.showAllGens = false;
    this._renderResults();
    QLDPCSerializer.updateURL(this);
    if (showToast !== false) {
      UI.showToast(`Analyzed [[${code.n}, ${code.k}, ${code.d}]] qLDPC code`);
    }
  }

  // Open the paper-style derivation/circuit modal for a pipeline block with optional preset options.
  _openBlockModal(blockId, opts = {}) {
    const result = this.state.analysisResult;
    if (!result) return;

    this.container.querySelectorAll(".qecc-pipe-block").forEach((b) => {
      b.classList.toggle("active", b.dataset.block === blockId);
    });
    this.state.activeBlock = blockId;

    QLDPCBlockModal.open(
      blockId,
      result,
      () => {
        this.container.querySelectorAll(".qecc-pipe-block").forEach((b) => b.classList.remove("active"));
        this.state.activeBlock = null;
      },
      opts,
    );
  }

  // Open the modal for the clicked pipeline block.
  handleBlockClick(e) {
    this._openBlockModal(e.currentTarget.dataset.block);
  }

  // Render Helpers

  // Switch between the 2 right-panel tabs: Syndrome and Generator.
  _switchTab(tabName) {
    this.state.activeTab = tabName;
    this.container.querySelectorAll(".qecc-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.tab === tabName);
    });
    this.elements.syndromeBody?.classList.toggle("hidden", tabName !== "syndrome");
    this.elements.generatorBody?.classList.toggle("hidden", tabName !== "generator");
  }

  // Render pipeline state, code params, and both results tabs.
  _renderResults() {
    const code = this.state.analysisResult;
    if (!code) return;

    this.container.querySelectorAll(".qecc-pipe-block").forEach((b) => b.removeAttribute("disabled"));
    const isBoundD = typeof code.d === "string" && code.d.startsWith("≤");

    if (this.elements.paramsBlock) {
      const r = code.rxObj.rank + code.rzObj.rank;
      const dRel = isBoundD ? "≤" : "=";
      const dVal = isBoundD ? code.d.slice(1) : code.d;
      this.elements.paramsBlock.innerHTML = `
        <div class="qecc-params-title">[[${code.n}, ${code.k}, ${code.d}]] Quantum LDPC Code</div>
        <div class="qecc-params-row">
          <div class="qecc-param-item"><span class="qecc-param-label">${GateMath.toHTML("N")} =</span><span class="qecc-param-val">${code.n}</span></div>
          <div class="qecc-param-item"><span class="qecc-param-label">${GateMath.toHTML("K")} =</span><span class="qecc-param-val">${code.k}</span></div>
          <div class="qecc-param-item"><span class="qecc-param-label">${GateMath.toHTML("d")} ${dRel}</span><span class="qecc-param-val">${dVal}</span></div>
          <div class="qecc-param-item"><span class="qecc-param-label">${GateMath.toHTML("r")} =</span><span class="qecc-param-val">${r}</span></div>
          <div class="qecc-param-item"><span class="qecc-param-label">${GateMath.toHTML("w_c")} =</span><span class="qecc-param-val">${code.wc}</span></div>
        </div>
      `;
      this.elements.paramsBlock.classList.remove("hidden");
    }

    this._renderSyndromeTab();
    this._renderGeneratorTab();
    this._switchTab(this.state.activeTab || "syndrome");
  }

  // Render Tab 1 (Syndrome): single-qubit (t=1) CSS lookup table matching QECC Simulator.
  _renderSyndromeTab() {
    const code = this.state.analysisResult;
    const body = this.elements.syndromeBody;
    if (!code || !body) return;

    const total = code.lut.length;
    const maxRows = this.state.showAllLut ? total : Math.min(total, UI.MAX_VISIBLE_ROWS);
    let html = `<div class="qecc-list">`;

    for (let i = 0; i < maxRows; i++) {
      const entry = code.lut[i];
      let statusCls = "qecc-status--non-degenerate";
      let statusText = "Non-degenerate";
      let statusTitle = "Unique syndrome — unambiguously correctable";
      if (entry.status === "uncorrectable") {
        statusCls = "qecc-status--uncorrectable";
        statusText = "Uncorrectable";
        statusTitle = entry.peer
          ? `Collides with logically distinct error (${entry.peer}; E₁E₂ ∉ S)`
          : "Zero syndrome — invisible to checks";
      } else if (entry.status === "degenerate") {
        statusCls = "qecc-status--degenerate";
        statusText = "Degenerate";
        statusTitle = `Shares syndrome with stabilizer-equivalent error (${entry.peer}; E₁E₂ ∈ S)`;
      }

      html += `
        <div class="qecc-list-row qldpc-lut-row" data-axis="${entry.axis}" data-qubit="${entry.qubit}" title="Click to decode in Error Correction">
          <span class="qecc-list-idx">${i + 1}.</span>
          <span class="qecc-list-syndrome" title="${entry.syndromeText}">${entry.syndromeText}</span>
          <span class="qecc-list-error">${GateMath.toHTML(entry.latex)}</span>
          <span class="qecc-list-status ${statusCls}" title="${statusTitle}">${statusText}</span>
        </div>
      `;
    }
    html += "</div>";
    body.innerHTML = html;

    if (total > UI.MAX_VISIBLE_ROWS) {
      UI.appendExpandFooter(body, {
        statusText: this.state.showAllLut
          ? `Showing all ${total} CSS errors`
          : `Showing ${maxRows} of ${total} CSS errors`,
        actions: [
          {
            label: this.state.showAllLut ? "Show fewer" : "Show all",
            onClick: () => {
              this.state.showAllLut = !this.state.showAllLut;
              this._renderSyndromeTab();
            },
          },
        ],
      });
    }

    body.querySelectorAll(".qldpc-lut-row").forEach((row) => {
      row.addEventListener("click", () => {
        const q = parseInt(row.dataset.qubit, 10);
        this._openBlockModal("correction", {
          axis: row.dataset.axis,
          errorQubits: q >= 0 ? [q] : [],
        });
      });
    });
  }

  // Render Tab 2 (Generator): sparse X/Z stabilizer checks and logical operators.
  _renderGeneratorTab() {
    const code = this.state.analysisResult;
    const body = this.elements.generatorBody;
    if (!code || !body) return;

    const formatSparse = (sup, sym) =>
      sup.length > 0 ? GateMath.toHTML(sup.map((q) => `${sym}_{${q}}`).join("\\,")) : GateMath.toHTML("I");

    const totalChecks = code.xSup.length + code.zSup.length;
    const needsCap = totalChecks > UI.MAX_VISIBLE_ROWS;
    const halfCap = UI.MAX_VISIBLE_ROWS >> 1;
    let xLimit = code.xSup.length;
    let zLimit = code.zSup.length;
    if (needsCap && !this.state.showAllGens) {
      xLimit = Math.min(code.xSup.length, halfCap);
      zLimit = Math.min(code.zSup.length, UI.MAX_VISIBLE_ROWS - xLimit);
      xLimit = Math.min(code.xSup.length, UI.MAX_VISIBLE_ROWS - zLimit);
    }

    const vdotsHtml = GateMath.toHTML("\\vdots");
    const renderEllipsis = (hidden, label) => `
      <div class="qecc-list-row qldpc-ellipsis-row" title="+${hidden} more ${label} — click to show all">
        <span class="qecc-list-idx">${vdotsHtml}</span>
        <span class="qecc-list-gen-label">${vdotsHtml}</span>
        <span class="qecc-list-error">${vdotsHtml}</span>
      </div>
    `;
    let html = `<div class="qecc-list">`;

    code.xSup.slice(0, xLimit).forEach((sup, i) => {
      html += `
        <div class="qecc-list-row">
          <span class="qecc-list-idx">${i + 1}.</span>
          <span class="qecc-list-gen-label">${GateMath.toHTML(`g^X_{${i + 1}}`)}</span>
          <span class="qecc-list-error">${formatSparse(sup, "X")}</span>
        </div>
      `;
    });
    if (code.xSup.length > xLimit) {
      html += renderEllipsis(code.xSup.length - xLimit, "X-checks");
    }

    const zBase = code.xSup.length;
    code.zSup.slice(0, zLimit).forEach((sup, i) => {
      html += `
        <div class="qecc-list-row">
          <span class="qecc-list-idx">${zBase + i + 1}.</span>
          <span class="qecc-list-gen-label">${GateMath.toHTML(`g^Z_{${i + 1}}`)}</span>
          <span class="qecc-list-error">${formatSparse(sup, "Z")}</span>
        </div>
      `;
    });
    if (code.zSup.length > zLimit) {
      html += renderEllipsis(code.zSup.length - zLimit, "Z-checks");
    }

    let logIdx = code.xSup.length + code.zSup.length + 1;
    const renderLogicalRows = (vecs, sym) => {
      vecs.forEach((vec, i) => {
        const sup = [];
        for (let q = 0; q < vec.length; q++) {
          if (vec[q]) sup.push(q);
        }
        html += `
          <div class="qecc-list-row">
            <span class="qecc-list-idx">${logIdx++}.</span>
            <span class="qecc-list-gen-label">${GateMath.toHTML(`\\bar{${sym}}_{${i + 1}}`)}</span>
            <span class="qecc-list-error">${formatSparse(sup, sym)} <span class="qldpc-wt-tag">(wt ${sup.length})</span></span>
          </div>
        `;
      });
    };
    renderLogicalRows(code.xLogicals, "X");
    renderLogicalRows(code.zLogicals, "Z");

    html += "</div>";
    body.innerHTML = html;

    if (needsCap) {
      UI.appendExpandFooter(body, {
        statusText: this.state.showAllGens
          ? `Showing all ${totalChecks} checks`
          : `Showing ${xLimit + zLimit} of ${totalChecks} checks`,
        actions: [
          {
            label: this.state.showAllGens ? "Show fewer" : "Show all",
            onClick: () => {
              this.state.showAllGens = !this.state.showAllGens;
              this._renderGeneratorTab();
            },
          },
        ],
      });
    }

    body.querySelectorAll(".qldpc-ellipsis-row").forEach((row) => {
      row.addEventListener("click", () => {
        this.state.showAllGens = true;
        this._renderGeneratorTab();
      });
    });
  }

  // Clear rendered results, disable pipeline blocks, and reset empty states.
  _clearResults() {
    if (!this.container) return;

    this.state.activeBlock = null;
    this.container.querySelectorAll(".qecc-pipe-block").forEach((b) => {
      b.classList.remove("active");
      b.setAttribute("disabled", "");
    });
    this.elements.paramsBlock?.classList.add("hidden");

    const emptyHtml = (msg) => `
      <div class="qecc-empty-state">
        ${Icons.play}
        <p>${msg}</p>
      </div>
    `;
    if (this.elements.syndromeBody) {
      this.elements.syndromeBody.innerHTML = emptyHtml("Analyze a code to see<br>the syndrome lookup table.");
    }
    if (this.elements.generatorBody) {
      this.elements.generatorBody.innerHTML = emptyHtml("Analyze a code to see<br>the stabilizer generators.");
    }

    this._switchTab("syndrome");
  }

  // Invalidate stale results and display an analysis error message.
  _showError(msg) {
    this.state.analysisResult = null;
    this._clearResults();
    if (this.elements.hintEl) {
      this.elements.hintEl.innerHTML = msg;
      this.elements.hintEl.classList.add("error");
    }
    const plain = this.elements.hintEl?.textContent?.trim() || "Analysis failed";
    UI.showToast(plain, "error");
  }

  // Restore the default sidebar hint state for the current family.
  _clearError() {
    if (!this.elements.hintEl) return;
    this.elements.hintEl.classList.remove("error");
    if (this.state.family === "hgp") {
      this.elements.hintEl.textContent = "Rows must be separated by newlines, columns by spaces.";
    } else if (this.state.family === "bb") {
      this.elements.hintEl.textContent = `Enter cyclic orders ℓ, m and GF(2) polynomials (N = 2ℓm ≤ ${QLDPCMath.MAX_QUBITS}).`;
    } else {
      this.elements.hintEl.textContent = "Stabilizers must commute. Ensure symplectic inner product is zero.";
    }
  }
}

export let qldpcSimulatorInstance = null;

// Mount a fresh qLDPC Simulator instance inside the tool modal container.
export function renderQldpcSimulator(container) {
  if (qldpcSimulatorInstance) {
    qldpcSimulatorInstance._cleanupListeners();
  }
  qldpcSimulatorInstance = new QLDPCSimulator();
  qldpcSimulatorInstance.mount(container);
}
