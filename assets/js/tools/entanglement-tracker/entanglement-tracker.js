// QUANTUM LABS — Entanglement Tracker
// Interactive tool to visualize Von Neumann entropy, pairwise concurrence/PPT,
// and multipartite entanglement analysis across 2–4 qubit circuits.

import { CircuitEditor } from "../circuit-builder/circuit-editor.js";
import { EntanglementMath } from "./entanglement-math.js";
import { EntanglementModal } from "./entanglement-modal.js";
import { EventBus } from "../../core/event-bus.js";
import { GateMath } from "../../core/math-renderer.js";
import { GateSymbolRenderer } from "../../core/gate-symbol-renderer.js";
import { EngineProxy } from "../../core/engine-proxy.js";
import { QuantumGates } from "../../core/quantum-gates.js";
import { UI } from "../../ui/ui-helpers.js";
import { MiniCircuitRenderer } from "../../ui/mini-circuit/mini-circuit-renderer.js";
import { ParamPopover } from "../../ui/param-popover.js";
import { Icons } from "../../ui/ui-icons.js";
import { UIComponent } from "../../ui/ui-component.js";
import { App } from "../../app.js";

// Available gates in the entanglement tracker
const ET_GATES = ["H", "X", "Y", "Z", "S", "Sdg", "T", "Tdg", "Rx", "Ry", "Rz", "CNOT", "CY", "CZ", "SWAP"];

// Gate palette for the entanglement tracker
const ET_PALETTE_GATES = ET_GATES.map((key) => {
  const g = QuantumGates.get(key);
  return {
    gate: key,
    label: g.palette.label,
    name: g.name,
    desc: g.palette.desc || "",
    multi: g.type === "multi",
    targets: g.targets || 1,
    param: !!g.param,
  };
});

// Format a multi-qubit gate placement hint matching gate role semantics
function formatMultiGateHint(gate, pendingStep = null) {
  const isSymmetric = gate === "SWAP";
  if (pendingStep !== null) {
    return isSymmetric
      ? `Now click the SECOND qubit in column T${pendingStep + 1}`
      : `Now click the TARGET qubit in column T${pendingStep + 1}`;
  }
  return isSymmetric
    ? "Click the FIRST qubit in the circuit."
    : "Click the CONTROL qubit in the circuit.";
}

// Format a bipartition conditional entropy label, e.g. S(q_0|q_1) or S(q_0|q_1q_2)
function formatCondCutTex(cut) {
  const lhs = cut.left.map((i) => `q_${i}`).join("");
  const rhs = cut.right.map((i) => `q_${i}`).join("");
  return `S(${lhs}|${rhs})`;
}

// Format signed scalar without -0.000
function formatSigned(val) {
  return (Math.abs(val) < 5e-4 ? 0 : val).toFixed(3);
}

// Format a subsystem table metric, showing <0.001 when active below 3-decimal rounding
function formatSubsystemMetric(formatted, raw, isActive) {
  if (isActive && raw > 0 && raw < 5e-4) {
    return "<0.001";
  }
  return formatted;
}

// Entanglement Tracker component
class EntanglementTracker extends UIComponent {
  // Initialize tracker state and bindings
  constructor() {
    super();
    this.state = {
      numQubits: 2,
      steps: this.initSteps(2, 6),
      selectedGate: null,
      activeTab: "system",
      activeFilter: "all",
      entropies: [],
      pairs: [],
      triplets: [],
      system: null,
      stateReal: null,
      stateImag: null,
    };
    this.etPending = null;
    this.editor = null;
    this.onWindowResize = this.onWindowResize.bind(this);
    this._resizeTimer = null;
    this._cleanupBindings = null;
    this._simSeq = 0;
  }

  // Initialize grid steps
  initSteps(n, s) {
    const grid = [];
    for (let i = 0; i < s; i++) {
      grid.push(new Array(n).fill(null));
    }
    return grid;
  }

  // Render the tracker UI
  template() {
    return `
      <div class="et-layout">
        <!-- LEFT: Controls -->
        <div class="et-controls ql-bottom-sheet">
          ${UI.groupHeader("SYSTEM CONFIGURATION")}

          ${UI.accordion(
            "et-acc-qubits",
            "Register Size",
            `
              <div class="ql-toggle-group" id="et-qubit-toggle">
                ${[2, 3, 4].map((n) => `<button class="ql-toggle-btn" data-n="${n}">${n} Qubits</button>`).join("")}
              </div>
          `,
          )}

          ${UI.groupHeader("APPLY OPERATIONS")}

          ${UI.accordion(
            "et-acc-palette",
            "Quantum Gates",
            `
              <div class="et-palette" id="et-palette">
                ${ET_PALETTE_GATES.map(
                  (g) => `
                  <button class="ql-gate-btn et-palette-btn ${g.multi ? "et-multi" : ""}" data-gate="${g.gate}"${g.param ? ' data-param="true"' : ""}${g.desc ? ` data-desc="${g.desc}"` : ""}>
                    <span class="ql-gate-sym">${GateMath.toHTML(g.label)}</span>
                    <span class="ql-gate-label">${g.name}</span>
                  </button>`,
                ).join("")}
              </div>
              <div class="et-palette-hint" id="et-palette-hint">Click a gate to select, then click a circuit slot.</div>
          `,
          )}

          ${UI.accordion(
            "et-acc-circuit",
            "Circuit Design",
            `
              <div class="et-circuit" id="et-circuit"></div>
              <div class="et-palette-hint mt-3">Double-click a gate to delete it; click the edit icon on rotation gates to adjust angles.</div>
          `,
          )}

          <!-- REFERENCE -->
          ${UI.groupHeader("REFERENCE")}

          <!-- Glossary -->
          ${UI.accordion(
            "et-acc-glossary",
            "Classification Glossary",
            `
              <div class="et-glossary-container">
                <div class="et-glossary-mb">
                  <strong>2-Qubit (Bipartite) Classification</strong><br>
                  Evaluated via mutual information ${GateMath.toHTML("I")}, conditional entropy ${GateMath.toHTML("S(q_0|q_1) = S(q_0,q_1) - S(q_1)")} (negative values are impossible classically and witness entanglement), Peres–Horodecki PPT ${GateMath.toHTML("\\rho^{T_B}")}, and Wootters Concurrence ${GateMath.toHTML("C")}:
                </div>
                <div class="et-glossary-formula">
                  ${GateMath.toHTML("\\text{Pair} = \\begin{cases} \\textbf{Maximally Entangled}, & C = 1 \\; (E_F = 1,\\; I = 2,\\; S(q_0|q_1) = -1) \\\\ \\textbf{Partially Entangled}, & 0 < C < 1 \\; (\\lambda_{\\min}(\\rho^{T_B}) < 0) \\\\ \\textbf{Correlated}, & I > 0,\\; C = 0 \\; (\\rho^{T_B} \\ge 0,\\; \\text{separable}) \\\\ \\textbf{Separable}, & I = 0 \\; (\\text{uncorrelated product } \\rho_A \\otimes \\rho_B) \\end{cases}")}
                </div>

                <div class="et-glossary-footer">
                  <strong>3-Qubit (Tripartite) Classification</strong><br>
                  Pure 3-qubit states with all cuts ${GateMath.toHTML("S(q_k) > 0")} are genuinely entangled: <strong>Maximally Entangled</strong> when every marginal is maximally mixed (${GateMath.toHTML("S = 1,\\; Q_1 = 1,\\; \\tau_3 = 1")}) and <strong>Partially Entangled</strong> otherwise, with residual 3-tangle ${GateMath.toHTML("\\tau_3")} separating tripartite from pairwise entanglement via CKW monogamy:
                  <div class="et-glossary-formula-inner">
                    ${GateMath.toHTML("\\tau_3 = 4|d_1 - 2d_2 + 4d_3| = C_{A(BC)}^2 - C_{AB}^2 - C_{AC}^2")}
                  </div>
                  Mixed 3-qubit subsets (within 4 qubits, rank ${GateMath.toHTML("\\le 2")}) are classified via 1-vs-2 PPT Tripartite Negativity ${GateMath.toHTML("\\mathcal{N}_3 = (\\mathcal{N}_{A|BC}\\mathcal{N}_{B|AC}\\mathcal{N}_{C|AB})^{1/3}")} (using Vidal–Werner ${GateMath.toHTML("\\mathcal{N} \\in [0, 0.5]")}).
                </div>

                <div class="et-glossary-footer">
                  <strong>4-Qubit (Quadripartite) Analysis</strong><br>
                  All 7 bipartition cuts (four ${GateMath.toHTML("1|3")} and three ${GateMath.toHTML("2|2")}) determine factorization (${GateMath.toHTML("S_{\\min} > 0")} certifies genuine 4-qubit <strong>Entangled</strong> states vs. <strong>Biseparable</strong> or <strong>Separable</strong> states). Because no 4-qubit state can simultaneously maximize all three ${GateMath.toHTML("2|2")} cuts (${GateMath.toHTML("Q_2 \\le 8/9 < 1")}; no AME(4,2) exists), 4-qubit states are not labeled globally maximally entangled — instead Meyer–Wallach ${GateMath.toHTML("Q_1")} (1-cuts), Scott ${GateMath.toHTML("Q_2")} (2-cuts), and the Wong–Christensen 4-tangle ${GateMath.toHTML("\\tau_4 = 4Q_1 - \\frac{9}{2}Q_2")} quantify their distribution (note: ${GateMath.toHTML("\\tau_4 > 0")} also on biseparable entangled ${GateMath.toHTML("2\\text{Q}\\otimes 2\\text{Q}")} products):
                  <div class="et-glossary-formula-inner">
                    ${GateMath.toHTML("\\tau_4 = \\left|\\langle\\Psi^*|\\sigma_y^{\\otimes 4}|\\Psi\\rangle\\right|^2 = 4Q_1 - \\frac{9}{2}Q_2")}
                  </div>
                </div>
              </div>
          `,
            false,
          )}

        </div>

        <!-- Mobile Toggle Button -->
        <button class="ql-mobile-toggle" id="ql-mobile-toggle" aria-label="Toggle Controls">
          ${Icons.hamburger}
        </button>

        <!-- CENTER: Entanglement Web -->
        <div class="et-center">
          <div class="et-center-title">Entanglement Web</div>
          <div class="et-web-wrapper">
            <canvas class="et-web-canvas" id="et-canvas"></canvas>
            <div id="et-web-overlays" class="et-web-overlays"></div>
          </div>
          <div class="et-web-legend">
            <div class="et-legend-row">
              <span class="et-legend-item">
                <span class="et-dot-separable"></span>
                Separable
              </span>
              <span class="et-legend-item">
                <span class="et-dot-entangled"></span>
                Entangled
              </span>
              <span class="et-legend-item">
                <span class="et-area-multipartite"></span>
                Multipartite
              </span>
              <span class="et-legend-item">
                <span class="et-line-correlated"></span>
                Correlated Pair
              </span>
              <span class="et-legend-item">
                <span class="et-line-entangled"></span>
                Entangled Pair
              </span>
            </div>
            <div class="et-center-params" id="et-center-params"></div>
          </div>
        </div>

        <!-- RIGHT: Analysis -->
        <div class="et-right">
          <div class="results-header et-tabs">
            <button class="results-tab active" data-tab="system">System</button>
            <button class="results-tab" data-tab="subsystems">Subsystems</button>
          </div>
          <div class="results-filter-container hidden" id="et-filter-container"></div>
          <div class="et-right-body">
            <div class="tab-pane active" id="et-pane-system">
              <div id="et-system"></div>
              <div class="et-pane-section">
                <div class="et-pane-heading">Von Neumann Entropy</div>
                <div id="et-gauges"></div>
              </div>
              <div id="et-cuts-wrap"></div>
            </div>
            <div class="tab-pane" id="et-pane-subsystems">
              <div id="et-subsystems"></div>
              <div class="et-sub-hint">
                Click any subsystem to view its step-by-step derivation.
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Bind elements
  bindElements() {
    this.elements = {
      qubitBtns: this.container.querySelectorAll(
        "#et-qubit-toggle .ql-toggle-btn",
      ),
      paletteBtns: this.container.querySelectorAll(".et-palette-btn"),
      paletteHint: this.container.querySelector("#et-palette-hint"),
      circuit: this.container.querySelector("#et-circuit"),
      canvas: this.container.querySelector("#et-canvas"),
      overlays: this.container.querySelector("#et-web-overlays"),
      centerParams: this.container.querySelector("#et-center-params"),
      tabBtns: this.container.querySelectorAll(".et-tabs .results-tab"),
      filterContainer: this.container.querySelector("#et-filter-container"),
      paneSystem: this.container.querySelector("#et-pane-system"),
      paneSubsystems: this.container.querySelector("#et-pane-subsystems"),
      system: this.container.querySelector("#et-system"),
      gauges: this.container.querySelector("#et-gauges"),
      cutsWrap: this.container.querySelector("#et-cuts-wrap"),
      subsystems: this.container.querySelector("#et-subsystems"),
    };
  }

  // Sync active tab classes and filter bar visibility
  syncTabsUI() {
    const tab = this.state.activeTab;
    this.elements.tabBtns?.forEach((b) =>
      b.classList.toggle("active", b.dataset.tab === tab),
    );
    this.elements.paneSystem?.classList.toggle("active", tab === "system");
    this.elements.paneSubsystems?.classList.toggle(
      "active",
      tab === "subsystems",
    );
    this.updateFilterBar();
  }

  // Render Circuit Builder-style filter chips for the Subsystems tab (n >= 3)
  updateFilterBar() {
    const container = this.elements.filterContainer;
    if (!container) {
      return;
    }

    const { numQubits, activeTab } = this.state;
    const validFilters =
      numQubits === 4
        ? ["all", "2q", "3q", "4q"]
        : numQubits === 3
          ? ["all", "2q", "3q"]
          : ["all"];

    if (!validFilters.includes(this.state.activeFilter)) {
      this.state.activeFilter = "all";
    }

    if (activeTab !== "subsystems" || numQubits < 3) {
      container.classList.add("hidden");
      return;
    }

    container.classList.remove("hidden");
    const chips = [
      { id: "all", label: "All" },
      { id: "2q", label: "2-Qubit" },
      { id: "3q", label: "3-Qubit" },
    ];
    if (numQubits === 4) {
      chips.push({ id: "4q", label: "4-Qubit" });
    }

    container.innerHTML = chips
      .map(
        (c) =>
          `<button type="button" class="filter-chip ${this.state.activeFilter === c.id ? "active" : ""}" data-filter="${c.id}">${c.label}</button>`,
      )
      .join("");

    container.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        this.state.activeFilter = chip.dataset.filter;
        container
          .querySelectorAll(".filter-chip")
          .forEach((b) =>
            b.classList.toggle("active", b.dataset.filter === this.state.activeFilter),
          );
        this.updateSubsystemsPanel();
      });
    });
  }

  // Bind events
  bindEvents() {
    UI.bindMobileToggle(".et-controls");
    UI.bindAccordions(this.container);
    App.bindTooltips();

    this.elements.tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        this.state.activeTab = btn.dataset.tab;
        this.syncTabsUI();
      });
    });

    this.elements.qubitBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const numQubits = parseInt(btn.dataset.n, 10);
        ParamPopover.close();
        this.etPending = null;
        this.editor?.clearPending();
        this.setState({
          numQubits,
          steps: this.initSteps(numQubits, 6),
          selectedGate: null,
          activeFilter: "all",
          pairs: [],
          triplets: [],
          entropies: [],
          system: null,
        });
        this.runSimulation();
      });
    });

    if (this._cleanupBindings) {
      this._cleanupBindings();
    }

    const etRoot = this.container.querySelector(".et-layout");

    // Handle gate selection and outside-click clearing inside Entanglement Tracker
    const onDocClick = (e) => {
      if (
        !etRoot ||
        !document.body.contains(etRoot) ||
        !etRoot.contains(e.target)
      ) {
        return;
      }

      const filledCell = e.target.closest(".et-cell-filled");
      if (filledCell && !this.state.selectedGate) {
        etRoot
          .querySelectorAll(".et-cell-filled.selected")
          .forEach((g) => g.classList.remove("selected"));
        filledCell.classList.add("selected");
        return;
      }

      if (
        !e.target.closest(".et-palette-btn") &&
        !e.target.closest(".et-cell") &&
        !e.target.closest(".et-right") &&
        !e.target.closest(".ql-mobile-toggle")
      ) {
        this.editor?.clearSelectedGate();
        this.setState({ selectedGate: null });
        this.updatePaletteHint(
          "Click a gate to select, then click a circuit slot.",
        );
        etRoot
          .querySelectorAll(".et-cell-filled.selected")
          .forEach((g) => g.classList.remove("selected"));
      }
    };

    // Redraw web canvas when theme toggles between light and dark
    const themeObserver = new MutationObserver(() => {
      if (this.state.entropies.length > 0) {
        this.updateWebCanvas();
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    // Redraw Entanglement Web whenever its container resizes (e.g. modal open, font load, legend update)
    const webWrapper = this.elements.canvas?.parentElement;
    const resizeObserver =
      typeof ResizeObserver !== "undefined" && webWrapper
        ? new ResizeObserver(() => {
            if (this.state.entropies.length > 0) {
              this.updateWebCanvas();
            }
          })
        : null;
    if (resizeObserver && webWrapper) {
      resizeObserver.observe(webWrapper);
    }

    // Detach event listeners, observers, and editor bindings
    const cleanup = () => {
      ParamPopover.close();
      window.removeEventListener("resize", this.onWindowResize);
      document.removeEventListener("click", onDocClick);
      EventBus.off("tool:closed", onToolClosed);
      observer.disconnect();
      themeObserver.disconnect();
      resizeObserver?.disconnect();
      if (this.editor && typeof this.editor.destroy === "function") {
        this.editor.destroy();
        this.editor = null;
      }
      if (this._cleanupBindings === cleanup) {
        this._cleanupBindings = null;
      }
    };

    // Clean up listeners when the Entanglement Tracker modal closes
    const onToolClosed = (toolId) => {
      if (!toolId || toolId === "entanglement-tracker") {
        EntanglementModal.close();
        cleanup();
      }
    };

    const observer = new MutationObserver(() => {
      if (!etRoot || !document.body.contains(etRoot)) {
        cleanup();
      }
    });

    window.addEventListener("resize", this.onWindowResize);
    document.addEventListener("click", onDocClick);
    EventBus.on("tool:closed", onToolClosed);
    if (etRoot) {
      observer.observe(this.container, { childList: true });
    }
    this._cleanupBindings = cleanup;

    // Create the shared CircuitEditor instance for the mini circuit
    const paletteContainer = this.container.querySelector("#et-palette");
    const gridContainer = this.elements.circuit;
    if (paletteContainer && gridContainer) {
      this.editor = CircuitEditor.create({
        gridContainer,
        paletteContainer,
        paletteSelector: ".et-palette-btn",
        onSelectChange: (gate) => {
          this.setState({ selectedGate: gate });
        },
        getGateInfo: (gate) => {
          const g = ET_PALETTE_GATES.find((p) => p.gate === gate);
          if (!g) {
            return null;
          }
          return {
            type: g.multi ? "multi" : "single",
            targets: g.targets,
            name: g.name,
            param: g.param,
          };
        },
        onMove: (oldStep, oldQubit, newStep, newQubit) => {
          const { steps } = this.state;
          const gateData = steps[oldStep][oldQubit];
          if (!gateData || !gateData.gate) {
            return;
          }

          const deltaQ = newQubit - oldQubit;
          const qubits = gateData.linkedQubits
            ? [...gateData.linkedQubits]
            : [oldQubit];

          const newQubits = qubits.map((q) => q + deltaQ);
          if (newQubits.some((q) => q < 0 || q >= this.state.numQubits)) {
            this.updatePaletteHint("Cannot move gate out of bounds.");
            setTimeout(() => {
              const sel = this.state.selectedGate;
              const selGate = sel
                ? ET_PALETTE_GATES.find((g) => g.gate === sel)
                : null;
              this.updatePaletteHint(
                selGate
                  ? selGate.multi
                    ? formatMultiGateHint(sel)
                    : "Click a circuit slot to place the gate."
                  : "Click a gate to select, then click a circuit slot.",
              );
            }, 3000);
            return;
          }

          const newSteps = steps.map((s) => [...s]);
          const clearDestCell = (stepArr, wire) => {
            const existing = stepArr[wire];
            if (!existing) {
              return;
            }
            if (existing.linkedQubits && existing.linkedQubits.length > 1) {
              existing.linkedQubits.forEach((lq) => {
                stepArr[lq] = null;
              });
            } else {
              stepArr[wire] = null;
            }
          };

          qubits.forEach((q) => {
            newSteps[oldStep][q] = null;
          });
          newQubits.forEach((q) => clearDestCell(newSteps[newStep], q));

          if (newQubits.length === 1) {
            newSteps[newStep][newQubits[0]] = {
              gate: gateData.gate,
              role: "single",
              ...(gateData.param != null ? { param: gateData.param } : {}),
            };
          } else {
            const [controlQ, targetQ] = newQubits;
            const controlStates = gateData.controlStates
              ? { controlStates: [...gateData.controlStates] }
              : {};
            newSteps[newStep][controlQ] = {
              gate: gateData.gate,
              role: "control",
              linkedQubits: [...newQubits],
              ...(gateData.param != null ? { param: gateData.param } : {}),
              ...controlStates,
            };
            newSteps[newStep][targetQ] = {
              gate: gateData.gate,
              role: "target",
              linkedQubits: [...newQubits],
              ...(gateData.param != null ? { param: gateData.param } : {}),
              ...controlStates,
            };
          }

          this.setState({ steps: newSteps });
          this.runSimulation();
        },
        onPlace: (step, gate, qubits) => {
          const { steps } = this.state;
          const prevSteps = steps.map((s) => [...s]);
          const newSteps = steps.map((s) => [...s]);
          qubits.forEach((wire) => {
            const existing = newSteps[step][wire];
            if (!existing) {
              return;
            }
            if (existing.linkedQubits && existing.linkedQubits.length > 1) {
              existing.linkedQubits.forEach((lq) => {
                newSteps[step][lq] = null;
              });
            } else {
              newSteps[step][wire] = null;
            }
          });
          if (qubits.length === 1) {
            newSteps[step][qubits[0]] = { gate, role: "single" };
          } else {
            const [controlQ, targetQ] = qubits;
            newSteps[step][controlQ] = {
              gate,
              role: "control",
              linkedQubits: [...qubits],
            };
            newSteps[step][targetQ] = {
              gate,
              role: "target",
              linkedQubits: [...qubits],
            };
          }
          this.etPending = null;
          this.setState({ steps: newSteps });

          const gateInfo = QuantumGates.get(gate);
          if (gateInfo?.param) {
            const anchorQubit = qubits[qubits.length - 1];
            const slotEl = this.elements.circuit?.querySelector(
              `.ql-placed-gate[data-step="${step}"][data-qubit="${anchorQubit}"]`,
            );
            this.showParamPopover(
              step,
              anchorQubit,
              gate,
              slotEl || this.elements.circuit,
              true,
              prevSteps,
            );
          } else {
            this.runSimulation();
          }
        },
        onDelete: (step, qubit) => {
          this.clearCell(step, qubit);
        },
        onEditParam: (step, qubit, cellEl) => {
          const slot = this.state.steps[step]?.[qubit];
          if (slot) {
            this.showParamPopover(step, qubit, slot.gate, cellEl, false);
          }
        },
        onToggleControl: (step, qubit) => {
          const nextSteps = this.state.steps.map((s) => [...s]);
          if (
            GateSymbolRenderer.toggleStepControlState(
              nextSteps[step],
              qubit,
              QuantumGates.get,
            ) !== null
          ) {
            this.setState({ steps: nextSteps });
            this.runSimulation();
          }
        },
        onPendingChange: (pending) => {
          this.etPending = pending;
          this.buildCircuitGrid();
          if (pending) {
            this.updatePaletteHint(
              formatMultiGateHint(pending.gate, pending.step),
            );
          } else {
            const { selectedGate } = this.state;
            if (selectedGate) {
              const g = ET_PALETTE_GATES.find((p) => p.gate === selectedGate);
              this.updatePaletteHint(
                g?.multi
                  ? formatMultiGateHint(selectedGate)
                  : "Click a circuit slot to place the gate.",
              );
            } else {
              this.updatePaletteHint(
                "Click a gate to select, then click a circuit slot.",
              );
            }
          }
        },
      });
    }

    // Initial simulation
    requestAnimationFrame(() => this.runSimulation());
  }

  // Update palette hint
  updatePaletteHint(msg) {
    if (this.elements.paletteHint) {
      this.elements.paletteHint.innerHTML = msg;
    }
  }

  // Open parameter popover for parametric rotation gates (Rx, Ry, Rz)
  showParamPopover(step, qubit, gate, referenceEl, isNew, prevSteps = null) {
    const slot = this.state.steps[step]?.[qubit];
    const currentParam = slot?.param ?? null;

    ParamPopover.show(
      gate,
      referenceEl,
      (newParam) => {
        const liveSlot = this.state.steps[step]?.[qubit];
        if (!liveSlot) {
          return;
        }
        const nextSteps = this.state.steps.map((s) => [...s]);
        if (liveSlot.linkedQubits && liveSlot.linkedQubits.length > 1) {
          liveSlot.linkedQubits.forEach((lq) => {
            if (nextSteps[step][lq]) {
              nextSteps[step][lq] = { ...nextSteps[step][lq], param: newParam };
            }
          });
        } else {
          nextSteps[step][qubit] = { ...liveSlot, param: newParam };
        }
        this.setState({ steps: nextSteps });
        this.runSimulation();
      },
      currentParam,
      () => {
        if (isNew) {
          if (prevSteps && prevSteps[0]?.length === this.state.numQubits) {
            this.setState({ steps: prevSteps });
          } else {
            this.clearCell(step, qubit);
          }
        }
      },
    );
  }

  // Clear cell
  clearCell(step, qubit) {
    const { steps } = this.state;
    const cell = steps[step][qubit];
    if (!cell) {
      return;
    }

    const newSteps = [...steps];
    newSteps[step] = [...newSteps[step]];

    if (cell.linkedQubits) {
      cell.linkedQubits.forEach((q) => {
        newSteps[step][q] = null;
      });
    }
    newSteps[step][qubit] = null;
    this.setState({ steps: newSteps });
    this.runSimulation();
  }

  // Build operations from steps
  buildOperations() {
    const { steps, numQubits } = this.state;
    const ops = [];
    for (let s = 0; s < steps.length; s++) {
      for (let q = 0; q < numQubits; q++) {
        const cell = steps[s][q];
        if (!cell || cell.role === "target") {
          continue;
        }
        if (cell.role === "single") {
          ops.push({
            gate: cell.gate,
            qubits: [q],
            ...(cell.param != null ? { param: cell.param } : {}),
          });
        } else if (cell.role === "control") {
          ops.push({
            gate: cell.gate,
            qubits: [...cell.linkedQubits],
            ...(cell.param != null ? { param: cell.param } : {}),
            ...(cell.controlStates
              ? { controlStates: [...cell.controlStates] }
              : {}),
          });
        }
      }
    }
    return ops;
  }

  // Run simulation and compute 1-, 2-, 3-, and 4-qubit entanglement metrics
  async runSimulation() {
    const numQubits = this.state.numQubits;
    const simId = ++this._simSeq;
    const ops = this.buildOperations();
    const result = await EngineProxy.simulate(numQubits, 0, ops);
    // Ignore stale async results if register size or circuit changed mid-flight
    if (simId !== this._simSeq || numQubits !== this.state.numQubits) {
      return;
    }

    const stateReal = Array.from(result.state.real);
    const stateImag = Array.from(result.state.imag);
    const entropies = EntanglementMath.computeAllEntropies(
      stateReal,
      stateImag,
      numQubits,
    );

    const pairs = [];
    for (let a = 0; a < numQubits; a++) {
      for (let b = a + 1; b < numQubits; b++) {
        const metrics = EntanglementMath.computePairMetrics(
          stateReal,
          stateImag,
          numQubits,
          a,
          b,
        );
        pairs.push({ qA: a, qB: b, ...metrics });
      }
    }

    const triplets = [];
    if (numQubits >= 3) {
      for (let a = 0; a < numQubits; a++) {
        for (let b = a + 1; b < numQubits; b++) {
          for (let c = b + 1; c < numQubits; c++) {
            triplets.push(
              EntanglementMath.computeTripletMetrics(
                stateReal,
                stateImag,
                numQubits,
                a,
                b,
                c,
              ),
            );
          }
        }
      }
    }

    const system = EntanglementMath.computeSystemMetrics(
      stateReal,
      stateImag,
      numQubits,
    );

    this.setState({ stateReal, stateImag, entropies, pairs, triplets, system });
  }

  // Handle window resize
  onWindowResize() {
    clearTimeout(this._resizeTimer);
    this._resizeTimer = setTimeout(() => {
      this.updateWebCanvas();
    }, 150);
  }

  // Overrides UIComponent.render to map state to DOM
  render() {
    const { numQubits, selectedGate } = this.state;

    this.elements.qubitBtns.forEach((b) => {
      b.classList.toggle("active", parseInt(b.dataset.n, 10) === numQubits);
    });

    this.elements.paletteBtns.forEach((b) => {
      b.classList.toggle("active", b.dataset.gate === selectedGate);
    });

    if (!selectedGate) {
      this.updatePaletteHint(
        "Click a gate to select, then click a circuit slot.",
      );
    } else if (this.etPending) {
      this.updatePaletteHint(
        formatMultiGateHint(this.etPending.gate, this.etPending.step),
      );
    } else {
      const gDef = ET_PALETTE_GATES.find((g) => g.gate === selectedGate);
      this.updatePaletteHint(
        gDef?.multi
          ? formatMultiGateHint(selectedGate)
          : "Click a circuit slot to place the gate.",
      );
    }

    this.buildCircuitGrid();
    this.syncTabsUI();

    if (this.state.entropies.length > 0) {
      this.updateCenterParams();
      this.updateWebCanvas();
      this.updateSystemPanel();
      this.updateGauges();
      this.updateCutsPanel();
      this.updateSubsystemsPanel();
    }
  }

  // Build circuit grid
  buildCircuitGrid() {
    const el = this.elements.circuit;
    if (!el) {
      return;
    }

    MiniCircuitRenderer.render(
      el,
      {
        numQubits: this.state.numQubits,
        steps: this.state.steps,
        pendingMulti: this.etPending,
        showAddStep: false,
      },
      this.editor,
    );
  }

  // Update Entanglement Web canvas (2-qubit direct + multipartite factor edges)
  updateWebCanvas() {
    const { entropies, pairs, system, numQubits } = this.state;
    const canvas = this.elements.canvas;
    if (!canvas) {
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    const host = canvas.parentElement || canvas;
    const W = host.clientWidth;
    const H = host.clientHeight;
    if (W === 0 || H === 0) {
      return;
    }

    const styles = getComputedStyle(document.body);
    const hexEmber = styles.getPropertyValue("--ember").trim();
    const hexEmberFill =
      styles.getPropertyValue("--ember-fill").trim() || hexEmber;
    const hexAsh = styles.getPropertyValue("--ash").trim();
    const hexOrbNeutral =
      styles.getPropertyValue("--orb-neutral").trim() || hexAsh;

    const hexToRgba = (hex, alpha) => {
      if (!hex) {
        return "transparent";
      }
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };

    // Map each qubit to its irreducible entangled factor size (from 2–4Q bipartition cuts)
    const factorOf = new Map();
    if (system?.factors) {
      system.factors.forEach((grp, idx) => {
        grp.forEach((q) => factorOf.set(q, { id: idx, size: grp.length }));
      });
    }

    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    let overlaysHtml = "";
    const cx = W / 2;
    const cy = H / 2;
    const minDim = Math.min(W, H);
    const orbR = minDim < 340 ? 18 : 22;
    const labelOffsetX = minDim < 360 ? orbR + 30 : 48;
    const labelOffsetY = minDim < 360 ? orbR + 16 : 48;
    const padX = labelOffsetX + 28;
    const padY = labelOffsetY + 14;
    const radius = Math.max(
      44,
      Math.min(minDim * 0.32, W / 2 - padX, H / 2 - padY),
    );

    const positions = [];
    for (let q = 0; q < numQubits; q++) {
      const angle = (q / numQubits) * 2 * Math.PI - Math.PI / 2;
      positions.push({
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
        angle,
      });
    }

    // Draw a subtle shaded hyperedge polygon for any irreducible >=3-qubit entangled group
    if (system?.factors) {
      for (const grp of system.factors) {
        if (grp.length < 3) {
          continue;
        }
        const ordered = [...grp].sort((a, b) => a - b);
        ctx.save();
        ctx.beginPath();
        ordered.forEach((qIdx, idx) => {
          const p = positions[qIdx];
          if (!p) {
            return;
          }
          if (idx === 0) {
            ctx.moveTo(p.x, p.y);
          } else {
            ctx.lineTo(p.x, p.y);
          }
        });
        ctx.closePath();
        ctx.fillStyle = hexToRgba(hexEmber, 0.08);
        ctx.fill();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = hexToRgba(hexEmber, 0.25);
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();
      }
    }

    for (const pair of pairs) {
      const p1 = positions[pair.qA];
      const p2 = positions[pair.qB];
      if (!p1 || !p2) {
        continue;
      }
      const deg = pair.isEntangled
        ? pair.entanglementDegree
        : pair.correlationDegree;
      if (!pair.isEntangled && !pair.hasCorrelation) {
        continue;
      }

      const isMaximal = pair.classification === "MAXIMALLY ENTANGLED";

      const edgeColor = hexEmber;
      const alpha = isMaximal
        ? 0.92
        : pair.isEntangled
          ? 0.35 + deg * 0.55
          : 0.45 + deg * 0.35;
      const lineWidth = isMaximal
        ? 4.5
        : pair.isEntangled
          ? 1.5 + deg * 2.5
          : 2;

      ctx.save();
      ctx.beginPath();
      if (!pair.isEntangled) {
        ctx.setLineDash([6, 4]);
      }
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = hexToRgba(edgeColor, alpha);
      ctx.lineWidth = lineWidth;
      ctx.stroke();
      ctx.restore();

      if (pair.mutualInfoRaw >= 5e-4) {
        // On 4 qubits, shift labels on crossing diagonals (0-2, 1-3) off-center so they never overlap
        const isCrossingDiag =
          numQubits === 4 && Math.abs(pair.qB - pair.qA) === 2;
        const t = isCrossingDiag ? 0.27 : 0.5;
        const mx = p1.x + (p2.x - p1.x) * t;
        const my = p1.y + (p2.y - p1.y) * t;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        let nx = -dy / len;
        let ny = dx / len;
        // Push perimeter labels symmetrically outward from polygon center; keep diagonals offset cleanly
        if (!isCrossingDiag && numQubits >= 3) {
          if ((mx - cx) * nx + (my - cy) * ny < 0) {
            nx = -nx;
            ny = -ny;
          }
        } else if (nx < 0 || (Math.abs(nx) < 1e-6 && ny > 0)) {
          nx = -nx;
          ny = -ny;
        }

        const shift = isCrossingDiag
          ? Math.min(28, Math.max(18, radius * 0.22))
          : Math.min(34, Math.max(22, radius * 0.26));
        const rx = mx + nx * shift;
        const ry = my + ny * shift;
        const lblAlpha = Math.min(1, alpha + 0.2).toFixed(2);
        overlaysHtml += `<div class="et-web-label et-web-tether-lbl" style="left:${rx}px;top:${ry}px;opacity:${lblAlpha};">I=${pair.mutualInfo}</div>`;
      }
    }

    for (let q = 0; q < numQubits; q++) {
      const { x, y, angle } = positions[q];
      const entropy = entropies[q]?.entropy ?? 0;
      const entropyRaw = entropies[q]?.entropyRaw ?? entropy;
      const inEntangledFactor = (factorOf.get(q)?.size ?? 1) >= 2;
      const isEntangled =
        inEntangledFactor || entropyRaw > EntanglementMath.TOLERANCES.CORR_TOL;
      const orbColor = isEntangled ? hexEmberFill : hexOrbNeutral;

      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, orbR, 0, Math.PI * 2);
      ctx.fillStyle = orbColor;
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(x, y, orbR, 0, Math.PI * 2);
      ctx.strokeStyle = isEntangled
        ? hexToRgba(hexEmber, 0.5)
        : hexToRgba(hexAsh, 0.3);
      ctx.lineWidth = 1.5;
      ctx.stroke();

      overlaysHtml += `<div class="et-web-label et-web-qubit-lbl" style="left:${x}px;top:${y}px;">${GateMath.toHTML(`q_{${q}}`)}</div>`;

      let dx = Math.cos(angle);
      let dy = Math.sin(angle);
      if (Math.abs(dx) > Math.abs(dy)) {
        dx = dx > 0 ? 1 : -1;
        dy = 0;
      } else {
        dx = 0;
        dy = dy > 0 ? 1 : -1;
      }

      const labelX = x + dx * labelOffsetX;
      const labelY = y + dy * labelOffsetY;
      const entCls = isEntangled ? " is-entangled" : "";
      overlaysHtml += `<div class="et-web-label et-web-entropy-lbl${entCls}" style="left:${labelX}px;top:${labelY}px;">S=${entropy.toFixed(3)}</div>`;
    }

    if (this.elements.overlays) {
      this.elements.overlays.innerHTML = overlaysHtml;
    }
  }

  // Update center bottom global readout (matches QECC .qecc-params-row)
  updateCenterParams() {
    const el = this.elements.centerParams;
    const { system, numQubits } = this.state;
    if (!el || !system) {
      return;
    }

    const items = [
      `<span class="et-center-param"><span class="et-center-param-val et-state--${system.statusKind}">${EntanglementMath.formatClassification(system.classification)}</span></span>`,
    ];

    if (!system.isGenuine && !system.isFullySeparable) {
      const factorTex = system.factors
        .map((grp) => `\\{${grp.map((i) => `q_${i}`).join(",")}\\}`)
        .join(" \\otimes ");
      items.push(
        `<span class="et-center-param"><span class="et-center-param-val">${GateMath.toHTML(factorTex)}</span></span>`,
      );
    }

    const condTex = formatCondCutTex(system.minCondCut);
    const condVal = system.minCondEntropy;
    const isNegCond = condVal < -5e-4;
    items.push(
      `<span class="et-center-param"><span class="et-center-param-label">${GateMath.toHTML(condTex)} =</span><span class="et-center-param-val${isNegCond ? " et-state--entangled" : ""}">${formatSigned(condVal)}</span></span>`,
    );

    items.push(
      `<span class="et-center-param"><span class="et-center-param-label">${GateMath.toHTML("Q_1")} =</span><span class="et-center-param-val">${system.meyerWallach.toFixed(3)}</span></span>`,
    );

    if (numQubits === 3 && system.threeTangle) {
      items.push(
        `<span class="et-center-param"><span class="et-center-param-label">${GateMath.toHTML("\\tau_3")} =</span><span class="et-center-param-val">${system.threeTangle.tau3.toFixed(3)}</span></span>`,
      );
    } else if (numQubits === 4) {
      if (system.scottQ2 !== null) {
        items.push(
          `<span class="et-center-param"><span class="et-center-param-label">${GateMath.toHTML("Q_2")} =</span><span class="et-center-param-val">${system.scottQ2.toFixed(3)}</span></span>`,
        );
      }
      if (system.fourTangle) {
        items.push(
          `<span class="et-center-param"><span class="et-center-param-label">${GateMath.toHTML("\\tau_4")} =</span><span class="et-center-param-val">${system.fourTangle.tau4.toFixed(3)}</span></span>`,
        );
      }
    }

    el.innerHTML = items.join("");
  }

  // Update System tab summary using Circuit Builder key-value list aesthetics
  updateSystemPanel() {
    const el = this.elements.system;
    const { system, numQubits } = this.state;
    if (!el || !system) {
      return;
    }

    const factorTex = system.factors
      .map((grp) => `\\{${grp.map((i) => `q_${i}`).join(",")}\\}`)
      .join(" \\otimes ");

    const rows = [
      `<div class="et-info-row">
        <span class="et-info-label">Classification</span>
        <span class="et-info-val et-state--${system.statusKind}">${EntanglementMath.formatClassification(system.classification)}</span>
      </div>`,
    ];

    if (numQubits >= 3 && system.isGenuine) {
      rows.push(`
        <div class="et-info-row">
          <span class="et-info-label">Structure</span>
          <span class="et-info-val">${system.profile}</span>
        </div>`);
    }

    if (!system.isGenuine && !system.isFullySeparable) {
      rows.push(`
        <div class="et-info-row">
          <span class="et-info-label">Factorization</span>
          <span class="et-info-val">${GateMath.toHTML(factorTex)}</span>
        </div>`);
    }

    const condTex = formatCondCutTex(system.minCondCut);
    const condVal = system.minCondEntropy;
    const isNegCond = condVal < -5e-4;
    rows.push(`
      <div class="et-info-row">
        <span class="et-info-label">Cond. Entropy ${GateMath.toHTML(condTex)}</span>
        <span class="et-info-val${isNegCond ? " et-state--entangled" : ""}">${formatSigned(condVal)}</span>
      </div>`);

    if (numQubits === 2 && this.state.pairs[0]) {
      const p0 = this.state.pairs[0];
      rows.push(`
        <div class="et-info-row">
          <span class="et-info-label">Mutual Info ${GateMath.toHTML("I(q_0:q_1)")}</span>
          <span class="et-info-val">${p0.mutualInfo}</span>
        </div>
        <div class="et-info-row">
          <span class="et-info-label">Concurrence ${GateMath.toHTML("C")}</span>
          <span class="et-info-val">${p0.concurrence}</span>
        </div>`);
    }

    rows.push(`
      <div class="et-info-row">
        <span class="et-info-label">Meyer–Wallach ${GateMath.toHTML("Q_1")}</span>
        <span class="et-info-val">${system.meyerWallach.toFixed(3)}</span>
      </div>`);

    if (numQubits === 4 && system.scottQ2 !== null) {
      rows.push(`
        <div class="et-info-row">
          <span class="et-info-label">Scott ${GateMath.toHTML("Q_2")} (2|2)</span>
          <span class="et-info-val">${system.scottQ2.toFixed(3)}</span>
        </div>`);
    }

    if (numQubits >= 3) {
      rows.push(`
        <div class="et-info-row">
          <span class="et-info-label">Min Cut ${GateMath.toHTML("S_{\\min}")}</span>
          <span class="et-info-val">${system.minCut.toFixed(3)}</span>
        </div>`);
    }

    if (numQubits === 3 && system.threeTangle) {
      rows.push(`
        <div class="et-info-row">
          <span class="et-info-label">3-Tangle ${GateMath.toHTML("\\tau_3")}</span>
          <span class="et-info-val">${system.threeTangle.tau3.toFixed(3)}</span>
        </div>`);
    }

    if (numQubits === 4 && system.fourTangle) {
      rows.push(`
        <div class="et-info-row">
          <span class="et-info-label">4-Tangle ${GateMath.toHTML("\\tau_4")}</span>
          <span class="et-info-val">${system.fourTangle.tau4.toFixed(3)}</span>
        </div>`);
    }

    el.innerHTML = `
      <div class="et-info-list">${rows.join("")}</div>
      <div class="et-info-action">
        <button type="button" class="btn et-derivation-btn" id="et-open-system-math">
          View System Derivation
        </button>
      </div>
    `;

    el.querySelector("#et-open-system-math")?.addEventListener("click", () => {
      EntanglementModal.openSystem(this.state);
    });
  }

  // Update single-qubit Von Neumann entropy gauges
  updateGauges() {
    const { entropies, system } = this.state;
    const el = this.elements.gauges;
    if (!el) {
      return;
    }

    const factorOf = new Map();
    if (system?.factors) {
      system.factors.forEach((group) => {
        group.forEach((q) => factorOf.set(q, group.length));
      });
    }

    el.innerHTML = `
      <div class="et-gauges-grid">
        ${entropies
          .map((e) => {
            const pct = Math.round(e.entropy * 100);
            const isEntangled =
              (factorOf.get(e.qubit) ?? 1) >= 2 ||
              (e.entropyRaw ?? e.entropy) > EntanglementMath.TOLERANCES.CORR_TOL;
            return `
            <div class="et-gauge-item">
              <div class="et-gauge-label">${GateMath.toHTML(`q_{${e.qubit}}`)}</div>
              <div class="et-gauge-bar-wrap">
                <div class="et-gauge-bar ${isEntangled ? "entangled" : ""}" style="width:${pct}%"></div>
              </div>
              <div class="et-gauge-value ${isEntangled ? "entangled" : ""}">${e.entropy.toFixed(3)}</div>
            </div>`;
          })
          .join("")}
      </div>
      <div class="et-gauge-axis">
        <span>0.0 (Pure)</span><span>0.5</span><span>1.0 (Max)</span>
      </div>
    `;
  }

  // Update 2-vs-2 bipartition cut bars when size-2 cuts exist
  updateCutsPanel() {
    const el = this.elements.cutsWrap;
    const { system } = this.state;
    if (!el) {
      return;
    }
    const cuts2 = system?.cuts?.filter((c) => c.size === 2) || [];
    if (cuts2.length === 0) {
      el.innerHTML = "";
      return;
    }

    const maxEntropy = cuts2[0].maxEntropy;
    el.innerHTML = `
      <div class="et-pane-section">
        <div class="et-pane-heading">Bipartition Cuts (2 vs ${system.numQubits - 2})</div>
        <div class="et-gauges-grid">
          ${cuts2
            .map((c) => {
              const pct = Math.min(
                100,
                Math.round((c.entropy / c.maxEntropy) * 100),
              );
              const isEnt = !c.isSeparable;
              const cutLabel = GateMath.toHTML(
                c.left.map((q) => `q_${q}`).join(""),
              );
              return `
                <div class="et-gauge-item et-cut-gauge-item">
                  <div class="et-gauge-label">${cutLabel}</div>
                  <div class="et-gauge-bar-wrap">
                    <div class="et-gauge-bar ${isEnt ? "entangled" : ""}" style="width:${pct}%"></div>
                  </div>
                  <div class="et-gauge-value ${isEnt ? "entangled" : ""}">${c.entropy.toFixed(3)}</div>
                </div>`;
            })
            .join("")}
        </div>
        <div class="et-gauge-axis et-cut-gauge-axis">
          <span>0.0 (Split)</span><span>${(maxEntropy / 2).toFixed(1)}</span><span>${maxEntropy.toFixed(1)} (Max)</span>
        </div>
      </div>
    `;
  }

  // Update Subsystems tab with compact rows driven directly by EntanglementMath
  updateSubsystemsPanel() {
    const { pairs, triplets, system, numQubits, activeFilter } = this.state;
    const el = this.elements.subsystems;
    if (!el) {
      return;
    }

    const show2 = activeFilter === "all" || activeFilter === "2q";
    const show3 =
      numQubits >= 3 && (activeFilter === "all" || activeFilter === "3q");
    const show4 =
      numQubits === 4 && (activeFilter === "all" || activeFilter === "4q");

    let rowNum = 0;
    let html = "";

    // 2-Qubit Pairs
    if (show2 && pairs.length > 0) {
      html += pairs
        .map((p) => {
          rowNum++;
          const isEntangled = p.statusKind === "entangled";
          const metricSym = isEntangled ? "C" : "I";
          const metricVal = isEntangled
            ? formatSubsystemMetric(p.concurrence, p.concurrenceRaw, true)
            : formatSubsystemMetric(
                p.mutualInfo,
                p.mutualInfoRaw,
                p.statusKind !== "separable",
              );
          const rowKind = numQubits === 2 ? "system" : "pair";

          return `
            <button type="button" class="et-sub-row" data-kind="${rowKind}" data-qa="${p.qA}" data-qb="${p.qB}" title="Click to view full mathematical derivation">
              <span class="et-sub-idx">${rowNum}.</span>
              <span class="et-sub-label">${GateMath.toHTML(`q_{${p.qA}} \\leftrightarrow q_{${p.qB}}`)}</span>
              <span class="et-sub-metric">${GateMath.toHTML(metricSym)} ${metricVal}</span>
              <span class="et-sub-status et-state--${p.statusKind}">${EntanglementMath.formatClassification(p.classification)}</span>
            </button>`;
        })
        .join("");
    }

    // 3-Qubit Triplets
    if (show3 && triplets.length > 0) {
      html += triplets
        .map((t) => {
          rowNum++;
          let metricSym = "T";
          let metricVal = formatSubsystemMetric(
            t.totalCorrelation,
            t.totalCorrelationRaw,
            t.statusKind !== "separable",
          );
          if (t.isPure && t.tau3 !== null) {
            metricSym = "\\tau_3";
            metricVal = formatSubsystemMetric(
              t.tau3,
              t.tau3Raw,
              t.tau3Raw > EntanglementMath.TOLERANCES.EIG_TOL,
            );
          } else if (t.nptCutCount === 3) {
            metricSym = "\\mathcal{N}_3";
            metricVal = formatSubsystemMetric(
              t.tripartiteNegativity,
              t.tripartiteNegativityRaw,
              t.tripartiteNegativityRaw > EntanglementMath.TOLERANCES.PPT_TOL,
            );
          } else if (t.nptCutCount > 0) {
            metricSym = "\\mathcal{N}";
            metricVal = formatSubsystemMetric(
              t.maxNegativity,
              t.maxNegativityRaw,
              t.maxNegativityRaw > EntanglementMath.TOLERANCES.PPT_TOL,
            );
          }
          const rowKind = numQubits === 3 ? "system" : "triplet";
          return `
            <button type="button" class="et-sub-row" data-kind="${rowKind}" data-qa="${t.qA}" data-qb="${t.qB}" data-qc="${t.qC}" title="Click to view full mathematical derivation">
              <span class="et-sub-idx">${rowNum}.</span>
              <span class="et-sub-label">${GateMath.toHTML(`q_{${t.qA}},\\,q_{${t.qB}},\\,q_{${t.qC}}`)}</span>
              <span class="et-sub-metric">${GateMath.toHTML(metricSym)} ${metricVal}</span>
              <span class="et-sub-status et-state--${t.statusKind}">${EntanglementMath.formatClassification(t.classification)}</span>
            </button>`;
        })
        .join("");
    }

    // 4-Qubit System
    if (show4 && system) {
      rowNum++;
      const metricSym = system.isGenuine ? "Q_2" : "S_{\\min}";
      const metricVal = system.isGenuine
        ? formatSubsystemMetric(
            system.scottQ2.toFixed(3),
            system.scottQ2,
            true,
          )
        : system.minCut.toFixed(3);
      html += `
        <button type="button" class="et-sub-row" data-kind="system" title="Click to view full system mathematical derivation">
          <span class="et-sub-idx">${rowNum}.</span>
          <span class="et-sub-label">${GateMath.toHTML(`q_0 \\dots q_${numQubits - 1}`)}</span>
          <span class="et-sub-metric">${GateMath.toHTML(metricSym)} ${metricVal}</span>
          <span class="et-sub-status et-state--${system.statusKind}">${EntanglementMath.formatClassification(system.classification)}</span>
        </button>`;
    }

    el.innerHTML = `<div class="et-sub-list">${html}</div>`;

    el.querySelectorAll(".et-sub-row").forEach((row) => {
      row.addEventListener("click", () => {
        const kind = row.dataset.kind;
        if (kind === "pair") {
          EntanglementModal.openPair(
            this.state,
            parseInt(row.dataset.qa, 10),
            parseInt(row.dataset.qb, 10),
          );
        } else if (kind === "triplet") {
          EntanglementModal.openTriplet(
            this.state,
            parseInt(row.dataset.qa, 10),
            parseInt(row.dataset.qb, 10),
            parseInt(row.dataset.qc, 10),
          );
        } else {
          EntanglementModal.openSystem(this.state);
        }
      });
    });
  }
}

// Preserve API for modal system
let trackerInstance = null;
export const renderEntanglementTracker = (container) => {
  if (!trackerInstance) {
    trackerInstance = new EntanglementTracker();
  }
  trackerInstance.mount(container);
};
