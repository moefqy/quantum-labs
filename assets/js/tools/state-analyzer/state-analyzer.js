// QUANTUM LABS — State Analyzer
// Interactive step-by-step playground for computing tensor products,
// visualizing unitary matrices, and analyzing state vectors.

import { CircuitEditor } from "../circuit-builder/circuit-editor.js";
import { EventBus } from "../../core/event-bus.js";
import { GateMath } from "../../core/math-renderer.js";
import { GateSymbolRenderer } from "../../core/gate-symbol-renderer.js";
import { QuantumGates } from "../../core/quantum-gates.js";
import { MiniCircuitRenderer } from "../../ui/mini-circuit/mini-circuit-renderer.js";
import { UI } from "../../ui/ui-helpers.js";
import { Icons } from "../../ui/ui-icons.js";
import { UIComponent } from "../../ui/ui-component.js";
import { App } from "../../app.js";
import { StateAnalyzerMath } from "./state-analyzer-math.js";

// Available gates in the state analyzer
const SA_GATES = ["H", "X", "Y", "Z", "S", "Sdg", "T", "Tdg", "CNOT", "CY", "CZ", "SWAP"];

// Gate palette for the state analyzer
const SA_PALETTE_GATES = SA_GATES.map((key) => {
  const g = QuantumGates.get(key);
  return {
    gate: key,
    label: g.palette.label,
    name: g.name,
    desc: g.palette.desc || "",
    multi: g.type === "multi",
  };
});

// State Analyzer component
class StateAnalyzer extends UIComponent {
  // Initialize component state and bindings
  constructor() {
    super();
    this.state = {
      numQubits: 2,
      steps: StateAnalyzerMath.initSteps(2),
      selectedGate: null,
    };
    this.saPending = null;
    this.editor = null;
    this._cleanupBindings = null;
  }

  // Render the UI HTML template
  template() {
    return `
      <div class="sa">
        <!-- Left: Controls -->
        <div class="sa-controls ql-bottom-sheet">
          ${UI.groupHeader("SYSTEM CONFIGURATION")}

          ${UI.accordion(
            "sa-acc-qubits",
            "Register Size",
            `
              <div class="ql-toggle-group" id="sa-qubit-toggle">
                <button class="ql-toggle-btn" data-q="1">1 Qubit</button>
                <button class="ql-toggle-btn" data-q="2">2 Qubits</button>
              </div>
          `,
          )}

          ${UI.groupHeader("APPLY OPERATIONS")}

          ${UI.accordion(
            "sa-acc-palette",
            "Quantum Gates",
            `
              <div class="et-palette" id="sa-palette">
                ${SA_PALETTE_GATES.map(
                  (g) => `
                  <button class="ql-gate-btn et-palette-btn ${g.multi ? "et-multi" : ""}" data-gate="${g.gate}"${g.desc ? ` data-desc="${g.desc}"` : ""}>
                    <span class="ql-gate-sym">${GateMath.toHTML(g.label)}</span>
                    <span class="ql-gate-label">${g.name}</span>
                  </button>`,
                ).join("")}
              </div>
              <div class="et-palette-hint" id="sa-palette-hint">Click a gate to select, then click a circuit slot.</div>
          `,
          )}

          ${UI.accordion(
            "sa-acc-circuit",
            "Circuit Design",
            `
              <div class="et-circuit" id="sa-circuit-grid"></div>
              <div class="et-palette-hint mt-3">Double-click a gate to delete it.</div>
          `,
          )}
        </div>

        <!-- Right: Output -->
        <div class="sa-output" id="sa-output">
          <!-- Circuit Preview -->
          <div class="sa-card sa-open">
            <div class="sa-card-head">
              <span class="sa-step-num">Preview</span>
              <span class="sa-step-title">Circuit Diagram</span>
            </div>
            <div class="sa-card-body sa-circuit-body" id="sa-circuit"></div>
          </div>

          <!-- Step 1: Initial State -->
          <div class="sa-card sa-open">
            <div class="sa-card-head sa-toggle">
              <span class="sa-step-num">Step 1</span>
              <span class="sa-step-title">Initial State |ψ<sub>in</sub>⟩</span>
              ${Icons.chevronDown}
            </div>
            <div class="sa-card-body sa-collapsible" id="sa-step1"></div>
          </div>

          <!-- Step 2: Apply Unitary -->
          <div class="sa-card sa-open">
            <div class="sa-card-head sa-toggle">
              <span class="sa-step-num">Step 2</span>
              <span class="sa-step-title">Apply Unitary</span>
              ${Icons.chevronDown}
            </div>
            <div class="sa-card-body sa-collapsible" id="sa-step2"></div>
          </div>

          <!-- Result -->
          <div class="sa-card sa-card-result sa-open">
            <div class="sa-card-head sa-toggle">
              <span class="sa-step-num">Result</span>
              <span class="sa-step-title">Final State |ψ<sub>out</sub>⟩</span>
              ${Icons.chevronDown}
            </div>
            <div class="sa-card-body sa-collapsible" id="sa-step3"></div>
          </div>
        </div>

        <!-- Mobile Toggle Button -->
        <button class="ql-mobile-toggle" id="ql-mobile-toggle" aria-label="Toggle Controls">
          ${Icons.hamburger}
        </button>
      </div>
    `;
  }

  // Get references to DOM elements
  bindElements() {
    this.elements = {
      toggleBtns: this.container.querySelectorAll("#sa-qubit-toggle .ql-toggle-btn"),
      paletteBtns: this.container.querySelectorAll("#sa-palette .et-palette-btn"),
      paletteHint: this.container.querySelector("#sa-palette-hint"),
      circuitGrid: this.container.querySelector("#sa-circuit-grid"),
      output: this.container.querySelector("#sa-output"),
      circuit: this.container.querySelector("#sa-circuit"),
      step1: this.container.querySelector("#sa-step1"),
      step2: this.container.querySelector("#sa-step2"),
      step3: this.container.querySelector("#sa-step3"),
    };
  }

  // Bind DOM events
  bindEvents() {
    UI.bindMobileToggle(".sa-controls");
    UI.bindAccordions(this.container);
    App.bindTooltips();

    if (this._cleanupBindings) {
      this._cleanupBindings();
    }

    // Register size toggle
    this.elements.toggleBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const numQubits = parseInt(btn.dataset.q, 10);
        if (numQubits === this.state.numQubits) {
          return;
        }
        this.saPending = null;
        this.editor?.clearPending();
        let selectedGate = this.state.selectedGate;
        if (numQubits === 1 && SA_PALETTE_GATES.find((g) => g.gate === selectedGate)?.multi) {
          this.editor?.clearSelectedGate();
          selectedGate = null;
        }
        const steps = StateAnalyzerMath.resizeSteps(this.state.steps, numQubits, StateAnalyzerMath.MAX_STEPS);
        this.setState({ numQubits, steps, selectedGate });
      });
    });

    // Collapsible output cards
    this.elements.output.addEventListener("click", (e) => {
      const head = e.target.closest(".sa-toggle");
      if (!head) {
        return;
      }
      const card = head.closest(".sa-card");
      const body = card?.querySelector(".sa-collapsible");
      if (card && body) {
        card.classList.toggle("sa-open");
        body.classList.toggle("sa-collapsed");
      }
    });

    const saRoot = this.container.querySelector(".sa");

    // Handle gate selection and outside-click clearing
    const onDocClick = (e) => {
      if (!saRoot || !document.body.contains(saRoot) || !saRoot.contains(e.target)) {
        return;
      }

      const filledCell = e.target.closest(".et-cell-filled");
      if (filledCell && !this.state.selectedGate) {
        saRoot.querySelectorAll(".et-cell-filled.selected").forEach((g) => g.classList.remove("selected"));
        filledCell.classList.add("selected");
        return;
      }

      if (
        !e.target.closest(".et-palette-btn") &&
        !e.target.closest(".et-cell") &&
        !e.target.closest(".sa-output") &&
        !e.target.closest(".ql-mobile-toggle")
      ) {
        this.editor?.clearSelectedGate();
        if (this.state.selectedGate !== null) {
          this.setState({ selectedGate: null });
        } else {
          this.updatePaletteHint("Click a gate to select, then click a circuit slot.");
        }
        saRoot.querySelectorAll(".et-cell-filled.selected").forEach((g) => g.classList.remove("selected"));
      }
    };

    // Detach listeners, observer, and editor bindings on close
    const cleanup = () => {
      document.removeEventListener("click", onDocClick);
      EventBus.off("tool:closed", onToolClosed);
      observer.disconnect();
      this.saPending = null;
      this.state.selectedGate = null;
      if (this.editor && typeof this.editor.destroy === "function") {
        this.editor.destroy();
        this.editor = null;
      }
      if (this._cleanupBindings === cleanup) {
        this._cleanupBindings = null;
      }
    };

    // Clean up when the State Analyzer modal closes
    const onToolClosed = (toolId) => {
      if (!toolId || toolId === "state-analyzer") {
        cleanup();
      }
    };

    const observer = new MutationObserver(() => {
      if (!saRoot || !document.body.contains(saRoot)) {
        cleanup();
      }
    });

    document.addEventListener("click", onDocClick);
    EventBus.on("tool:closed", onToolClosed);
    if (saRoot) {
      observer.observe(this.container, { childList: true });
    }
    this._cleanupBindings = cleanup;

    // Create the shared CircuitEditor instance for the mini circuit
    const paletteContainer = this.container.querySelector("#sa-palette");
    const gridContainer = this.elements.circuitGrid;
    if (paletteContainer && gridContainer) {
      this.editor = CircuitEditor.create({
        gridContainer,
        paletteContainer,
        paletteSelector: ".et-palette-btn",
        onSelectChange: (gate) => {
          this.setState({ selectedGate: gate });
        },
        getGateInfo: (gate) => {
          const g = SA_PALETTE_GATES.find((p) => p.gate === gate);
          if (!g) {
            return null;
          }
          return {
            type: g.multi ? "multi" : "single",
            targets: 2,
            name: g.name,
            param: false,
          };
        },
        onMove: (oldStep, oldQubit, newStep, newQubit) => {
          const { steps, numQubits } = this.state;
          const gateData = steps[oldStep]?.[oldQubit];
          if (!gateData?.gate) {
            return;
          }
          const deltaQ = newQubit - oldQubit;
          const qubits = gateData.linkedQubits ? [...gateData.linkedQubits] : [oldQubit];
          const newQubits = qubits.map((q) => q + deltaQ);
          if (newQubits.some((q) => q < 0 || q >= numQubits)) {
            return;
          }

          const newSteps = steps.map((s) => [...s]);
          qubits.forEach((q) => {
            newSteps[oldStep][q] = null;
          });
          newQubits.forEach((q) => this.clearLinkedCell(newSteps[newStep], q));
          this.writeGate(
            newSteps[newStep],
            gateData.gate,
            newQubits,
            gateData.controlStates || null,
          );
          this.setState({ steps: newSteps });
        },
        onPlace: (step, gate, qubits) => {
          const newSteps = this.state.steps.map((s) => [...s]);
          qubits.forEach((q) => this.clearLinkedCell(newSteps[step], q));
          this.writeGate(newSteps[step], gate, qubits);
          this.saPending = null;
          this.setState({ steps: newSteps });
        },
        onDelete: (step, qubit) => {
          this.clearCell(step, qubit);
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
          }
        },
        onPendingChange: (pending) => {
          this.saPending = pending;
          this.buildCircuitGrid();
          this.syncPaletteHint();
        },
      });
    }
  }

  // Clear a cell and any linked multi-qubit partner in a step column
  clearLinkedCell(stepArr, wire) {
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
  }

  // Write a single or two-qubit gate into a step column
  writeGate(stepArr, gate, qubits, controlStates = null) {
    if (qubits.length === 1) {
      stepArr[qubits[0]] = { gate, role: "single" };
    } else {
      const [controlQ, targetQ] = qubits;
      const controlProps = controlStates
        ? { controlStates: [...controlStates] }
        : {};
      stepArr[controlQ] = {
        gate,
        role: "control",
        linkedQubits: [...qubits],
        ...controlProps,
      };
      stepArr[targetQ] = {
        gate,
        role: "target",
        linkedQubits: [...qubits],
        ...controlProps,
      };
    }
  }

  // Update palette hint text
  updatePaletteHint(msg) {
    if (this.elements.paletteHint) {
      this.elements.paletteHint.textContent = msg;
    }
  }

  // Sync palette hint text to current selection or pending multi-gate
  syncPaletteHint() {
    if (this.saPending) {
      this.updatePaletteHint(`Now click the TARGET qubit in column T${this.saPending.step + 1}.`);
      return;
    }
    const { selectedGate } = this.state;
    if (!selectedGate) {
      this.updatePaletteHint("Click a gate to select, then click a circuit slot.");
      return;
    }
    const g = SA_PALETTE_GATES.find((p) => p.gate === selectedGate);
    this.updatePaletteHint(
      g?.multi
        ? "Click the CONTROL qubit in the circuit."
        : "Click a circuit slot to place the gate.",
    );
  }

  // Clear cell
  clearCell(step, qubit) {
    const { steps } = this.state;
    if (!steps[step]?.[qubit]) {
      return;
    }
    const newSteps = steps.map((s) => [...s]);
    this.clearLinkedCell(newSteps[step], qubit);
    this.setState({ steps: newSteps });
  }

  // Render mini-circuit grid
  buildCircuitGrid() {
    if (!this.elements.circuitGrid) {
      return;
    }
    MiniCircuitRenderer.render(
      this.elements.circuitGrid,
      {
        numQubits: this.state.numQubits,
        steps: this.state.steps,
        pendingMulti: this.saPending,
        showAddStep: false,
      },
      this.editor,
    );
  }

  // Render component state to the DOM
  render() {
    const { numQubits, steps, selectedGate } = this.state;
    const is2 = numQubits === 2;

    this.elements.toggleBtns.forEach((b) => {
      b.classList.toggle("active", parseInt(b.dataset.q, 10) === numQubits);
    });

    this.elements.paletteBtns.forEach((b) => {
      const disabled = !is2 && b.classList.contains("et-multi");
      b.classList.toggle("disabled", disabled);
      b.classList.toggle("active", !disabled && b.dataset.gate === selectedGate);
      b.disabled = disabled;
    });

    this.syncPaletteHint();
    this.buildCircuitGrid();

    const analysis = StateAnalyzerMath.analyzeCircuit(numQubits, steps);
    this.renderCircuit(analysis);
    this.renderStep1(is2);
    this.renderStep2(analysis);
    this.renderStep3(analysis);
  }

  // Render circuit preview
  renderCircuit(analysis) {
    const { numQubits, activeStepCount } = analysis;
    const { steps } = this.state;
    const ket0 = GateMath.toHTML("|0\\rangle");

    let html = '<div class="sa-circuit-preview">';

    for (let q = 0; q < numQubits; q++) {
      html += `
        <div class="qubit-row">
          <div class="qubit-label">${ket0}</div>
          <div class="qubit-wire">
            <span class="wire-name">${GateMath.toHTML(`q_{${q}}`)}</span>
            <div class="gate-slots">`;

      for (let s = 0; s < activeStepCount; s++) {
        const cell = steps[s]?.[q] || null;
        const connHtml =
          q === 0 && analysis.steps[s].kind === "multi"
            ? '<div class="gate-connector sa-preview-conn"></div>'
            : "";

        let gateHtml = "";
        if (cell?.role === "single") {
          const info = QuantumGates.get(cell.gate);
          const label = info?.palette?.label ?? StateAnalyzerMath.gateTex(cell.gate);
          gateHtml = `<div class="placed-gate">${GateMath.toHTML(label)}</div>`;
        } else if (cell && (cell.role === "control" || cell.role === "target")) {
          const sym = GateSymbolRenderer.resolveGateSymbol(QuantumGates.get(cell.gate), cell.role);
          if (sym.kind === "dot") {
            const isOpen = GateSymbolRenderer.isOpenControlCell(cell, q);
            gateHtml = `<div class="placed-gate multi-gate"><div class="control-dot${isOpen ? " open" : ""}"></div></div>`;
          } else if (sym.kind === "cross") {
            gateHtml = '<div class="placed-gate multi-gate"><div class="target-symbol"></div></div>';
          } else if (sym.kind === "swap") {
            gateHtml = '<div class="placed-gate multi-gate"><div class="swap-symbol"></div></div>';
          } else if (sym.kind === "box-label") {
            gateHtml = `<div class="placed-gate">${GateMath.toHTML(sym.label)}</div>`;
          }
        }

        html += `<div class="gate-slot${gateHtml ? " occupied" : " empty"}">${connHtml}${gateHtml}</div>`;
      }

      html += `
            </div>
          </div>
        </div>`;
    }

    html += "</div>";
    this.elements.circuit.innerHTML = html;
  }

  // Render initial state
  renderStep1(is2) {
    const el = this.elements.step1;
    let html = '<div class="sa-math-row">';
    if (!is2) {
      html += `<div class="sa-math-block sa-full"><span class="sa-math-caption">State of Qubit ${GateMath.toHTML("q_0")} (Ground State)</span><div class="sa-math-content" id="sa-s1a"></div></div>`;
    } else {
      html += `<div class="sa-math-block"><span class="sa-math-caption">State of Qubit ${GateMath.toHTML("q_0")} (Ground State)</span><div class="sa-math-content" id="sa-s1a"></div></div>`;
      html += `<div class="sa-math-block"><span class="sa-math-caption">State of Qubit ${GateMath.toHTML("q_1")} (Ground State)</span><div class="sa-math-content" id="sa-s1a2"></div></div>`;
      html += `<div class="sa-math-block sa-full"><span class="sa-math-caption">Tensor Product ${GateMath.toHTML("|0\\rangle_{q_0} \\otimes |0\\rangle_{q_1}")}</span><div class="sa-math-content" id="sa-s1b"></div></div>`;
    }
    html += "</div>";
    el.innerHTML = html;

    if (!is2) {
      GateMath.renderLatex(
        "|\\psi_{in}\\rangle = |0\\rangle_{q_0} = \\begin{bmatrix} 1 \\\\ 0 \\end{bmatrix}",
        el.querySelector("#sa-s1a"),
        true,
      );
    } else {
      GateMath.renderLatex("|0\\rangle_{q_0} = \\begin{bmatrix} 1 \\\\ 0 \\end{bmatrix}", el.querySelector("#sa-s1a"), true);
      GateMath.renderLatex("|0\\rangle_{q_1} = \\begin{bmatrix} 1 \\\\ 0 \\end{bmatrix}", el.querySelector("#sa-s1a2"), true);
      GateMath.renderLatex(
        "|\\psi_{in}\\rangle = |0\\rangle_{q_0} \\otimes |0\\rangle_{q_1} = \\begin{bmatrix} 1 \\\\ 0 \\end{bmatrix} \\otimes \\begin{bmatrix} 1 \\\\ 0 \\end{bmatrix} = \\begin{bmatrix} 1 \\\\ 0 \\\\ 0 \\\\ 0 \\end{bmatrix}",
        el.querySelector("#sa-s1b"),
        true,
      );
    }
  }

  // Render unitary layers and composed total unitary
  renderStep2(analysis) {
    const el = this.elements.step2;
    const { activeStepCount, steps, totalU, initVec, outVec, symbolicProductTex } = analysis;
    const multiStep = activeStepCount > 1;

    let html = "";

    for (const step of steps) {
      const m = step.stepNumber;
      const uLabel = multiStep ? `\\mathbf{U}_{${m}}` : "\\mathbf{U}";
      const inSym = m === 1 ? "|\\psi_{in}\\rangle" : `|\\psi_{${m - 1}}\\rangle`;
      const outSym = m === activeStepCount ? "|\\psi_{out}\\rangle" : `|\\psi_{${m}}\\rangle`;

      let blocks = "";
      if (step.kind === "single") {
        blocks += `<div class="sa-math-block sa-full"><span class="sa-math-caption">${GateMath.toHTML(step.symbolTex)} Gate</span><div class="sa-math-content" id="sa-st-${m}-a"></div></div>`;
      } else if (step.kind === "multi") {
        blocks += `<div class="sa-math-block sa-full"><span class="sa-math-caption">${step.label}</span><div class="sa-math-content" id="sa-st-${m}-a"></div></div>`;
      } else {
        const q0Tex = StateAnalyzerMath.gateTex(step.q0Gate);
        const q1Tex = StateAnalyzerMath.gateTex(step.q1Gate);
        blocks += `<div class="sa-math-block"><span class="sa-math-caption">Qubit ${GateMath.toHTML("q_0")}: ${GateMath.toHTML(q0Tex)}</span><div class="sa-math-content" id="sa-st-${m}-a"></div></div>`;
        blocks += `<div class="sa-math-block"><span class="sa-math-caption">Qubit ${GateMath.toHTML("q_1")}: ${GateMath.toHTML(q1Tex)}</span><div class="sa-math-content" id="sa-st-${m}-a2"></div></div>`;
        blocks += `<div class="sa-math-block sa-full"><span class="sa-math-caption">${GateMath.toHTML(q0Tex)} ⊗ ${GateMath.toHTML(q1Tex)} Tensor Product</span><div class="sa-math-content" id="sa-st-${m}-t"></div></div>`;
      }
      blocks += `<div class="sa-math-block sa-full"><span class="sa-math-caption">${GateMath.toHTML(`${outSym} = ${uLabel} \\cdot ${inSym}`)}</span><div class="sa-math-content" id="sa-st-${m}-b"></div></div>`;

      if (multiStep) {
        html += `
          <div class="sa-layer-section">
            <div class="sa-layer-head">Layer ${GateMath.toHTML(`T_{${m}}`)}</div>
            <div class="sa-math-row">${blocks}</div>
          </div>
        `;
      } else {
        html += `<div class="sa-math-row">${blocks}</div>`;
      }
    }

    if (multiStep) {
      const uOrderTex = [...steps].reverse().map((st) => `\\mathbf{U}_{${st.stepNumber}}`).join(" ");
      html += `
        <div class="sa-layer-section">
          <div class="sa-layer-head">Total Unitary ${GateMath.toHTML(`\\mathbf{U} = ${uOrderTex}`)}</div>
          <div class="sa-math-row">
            <div class="sa-math-block sa-full">
              <span class="sa-math-caption">Composed Unitary (applied right-to-left)</span>
              <div class="sa-math-content" id="sa-total-u"></div>
            </div>
            <div class="sa-math-block sa-full">
              <span class="sa-math-caption">${GateMath.toHTML("|\\psi_{out}\\rangle = \\mathbf{U} \\cdot |\\psi_{in}\\rangle")}</span>
              <div class="sa-math-content" id="sa-total-vec"></div>
            </div>
          </div>
        </div>
      `;
    }

    el.innerHTML = html;

    // Render KaTeX equations for each layer
    for (const step of steps) {
      const m = step.stepNumber;
      const uLabel = multiStep ? `\\mathbf{U}_{${m}}` : "\\mathbf{U}";
      const outSym = m === activeStepCount ? "|\\psi_{out}\\rangle" : `|\\psi_{${m}}\\rangle`;

      if (step.kind === "single" || step.kind === "multi") {
        GateMath.renderLatex(
          `${uLabel} = ${step.symbolTex} = ${GateMath.matrixToLatex(step.matrix)}`,
          el.querySelector(`#sa-st-${m}-a`),
          true,
        );
      } else {
        const q0Tex = StateAnalyzerMath.gateTex(step.q0Gate);
        const q1Tex = StateAnalyzerMath.gateTex(step.q1Gate);
        GateMath.renderLatex(`${q0Tex} = ${GateMath.matrixToLatex(StateAnalyzerMath.to2D(step.gateAFlat))}`, el.querySelector(`#sa-st-${m}-a`), true);
        GateMath.renderLatex(`${q1Tex} = ${GateMath.matrixToLatex(StateAnalyzerMath.to2D(step.gateBFlat))}`, el.querySelector(`#sa-st-${m}-a2`), true);
        GateMath.renderLatex(`${uLabel} = ${q0Tex} \\otimes ${q1Tex} = ${GateMath.matrixToLatex(step.matrix)}`, el.querySelector(`#sa-st-${m}-t`), true);
      }

      GateMath.renderLatex(
        `${outSym} = ${GateMath.matrixToLatex(step.matrix)} ${GateMath.vectorToLatex(step.inputVec)} = ${GateMath.vectorToLatex(step.outputVec)}`,
        el.querySelector(`#sa-st-${m}-b`),
        true,
      );
    }

    if (multiStep) {
      GateMath.renderLatex(
        `\\mathbf{U} = ${symbolicProductTex} = ${GateMath.matrixToLatex(totalU)}`,
        el.querySelector("#sa-total-u"),
        true,
      );
      GateMath.renderLatex(
        `|\\psi_{out}\\rangle = ${GateMath.matrixToLatex(totalU)} ${GateMath.vectorToLatex(initVec)} = ${GateMath.vectorToLatex(outVec)}`,
        el.querySelector("#sa-total-vec"),
        true,
      );
    }
  }

  // Render final state
  renderStep3(analysis) {
    const el = this.elements.step3;
    el.innerHTML = `
      <div class="sa-math-row">
        <div class="sa-math-block sa-math-block--result sa-full">
          <span class="sa-math-caption">Dirac Notation</span>
          <div class="sa-math-content" id="sa-s3b"></div>
        </div>
        <div class="sa-math-block sa-math-block--result sa-full">
          <span class="sa-math-caption">Column Vector</span>
          <div class="sa-math-content" id="sa-s3a"></div>
        </div>
      </div>
    `;

    GateMath.renderLatex(`|\\psi_{out}\\rangle = ${analysis.diracTex}`, el.querySelector("#sa-s3b"), true);
    GateMath.renderLatex(`|\\psi_{out}\\rangle = ${GateMath.vectorToLatex(analysis.outVec)}`, el.querySelector("#sa-s3a"), true);
  }
}

// Instance for preserving state between mounts
let analyzerInstance = null;

// Render state analyzer
export const renderStateAnalyzer = (container) => {
  if (!analyzerInstance) {
    analyzerInstance = new StateAnalyzer();
  }
  analyzerInstance.mount(container);
};
