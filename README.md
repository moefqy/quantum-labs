# Quantum Labs: Quantum Computing Toolkit

[![CI](https://github.com/moefqy/quantum-labs/actions/workflows/ci.yml/badge.svg)](https://github.com/moefqy/quantum-labs/actions/workflows/ci.yml)
[![Live](https://img.shields.io/badge/Live-quantumlabs.moefqy.com-C44B2B.svg)](https://quantumlabs.moefqy.com)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

## Introduction

A free, open-source quantum circuit simulator and toolkit built with pure HTML, CSS, and JavaScript. Build complex quantum circuits, visualize quantum states in real-time on the Bloch sphere, and explore quantum algorithms entirely in your browser using a drag-and-drop, no-code interface.

## Features

- **Drag-and-Drop Builder**: Intuitively design quantum circuits by dragging gates onto the grid.
- **Real-Time Simulation**: Instantly visualize the statevector and measurement probabilities of your circuit.
- **Custom Gates**: Encapsulate complex sub-circuits into custom f(x) gates, define arbitrary unitary rotations with U gates, or input custom 2x2 matrices backed by Unitary Projection Methods (U_mat).
- **Bloch Sphere, State Analyzer & Entanglement Tracker**: Dive deep into the mathematical state of each qubit and visualize quantum entanglement dynamics using interactive tools.
- **QECC Simulator**: Explore Quantum Error Correction Codes and noise models with a dedicated simulation environment.
- **qLDPC Simulator**: Construct Hypergraph Product, Bivariate Bicycle, and Custom Sparse CSS qLDPC codes (up to 144 qubits), inspect sparsity circuits and 2D coupler footprints, and decode errors with Bit-Flip and Min-Sum BP.
- **Stateless URL Sharing**: Share complex circuits instantly via deep links. The entire state of the simulator is serialized into a highly readable and compact URL query string.
- **Local Storage Saves**: Save your work securely in your browser's Local Storage for quick access later.
- **Zero Build Step**: Pure static files with no complex build processes.

## How to use?

### Local Development

Serve with any static file server:

```bash
# Using npx serve (recommended)
cd quantum-lab
npx serve .

# Or Python
python3 -m http.server 8080
```

Then open `http://localhost:3000` (or `8080`).

> **Note:** Do NOT open `index.html` directly via `file://` — module imports and web workers require a server environment to load properly.

### Running Tests

Run the zero-dependency automated test suite (Node.js 22+) to verify all core engines and tools:

```bash
node tests/run-all.js
```

## Project Structure

Quantum Labs relies on a deeply modular, static-file architecture:

```
quantum-lab/
├── .github/          # GitHub Actions CI workflow
├── assets/
│   ├── css/          # Modular design system, components, and page stylesheets
│   ├── img/          # Favicons, vector icons, and graphical assets
│   └── js/
│       ├── core/     # Simulation engine, quantum math library, Web Worker, and code exporters
│       ├── tools/    # Interactive tools (Circuit Builder, Bloch Sphere, State Analyzer, Entanglement Tracker, QECC, qLDPC)
│       ├── ui/       # Shared UI components, toolbars, matrix inputs, and popovers
│       ├── pages/    # SPA page controllers (Home, Simulator, Docs, Examples, About)
│       ├── app.js    # Application entry point and lifecycle coordinator
│       └── router.js # Client-side SPA routing system
├── tests/            # Automated test suites for simulation engine, gates, and math
├── 404.html          # SPA fallback route handler
├── index.html        # Main HTML host file
├── serve.json        # Static server rewrite configuration
└── sitemap.xml       # Search engine sitemap
```

## URL Serialization

Quantum Labs achieves stateless session portability without requiring a backend database. Each simulator serializes its active configuration directly into URL query parameters via `url-manager.js` and its corresponding tool serializer:

- **Automatic Routing**: Opening a shared link inspects the query signature, navigates to `/simulator`, and mounts the matching tool automatically.
- **Self-Contained State**: Circuits, parity-check matrices, and code definitions are encoded directly in the query string so any link reconstructs the exact workspace on load.
- **Zero Backend**: Everything runs client-side — links can be bookmarked, embedded in the Examples page, or shared directly without an account.

## Preview

Take a look at Quantum Labs in action! From building complex circuits to visualizing quantum states in real-time, the toolkit provides an intuitive and powerful interface for all your quantum computing learning needs.

### Circuit Builder
<img src="https://i.imgur.com/1QBvBlq.png" width="100%" alt="Circuit Builder" />

### Bloch Sphere
<img src="https://i.imgur.com/RoyQUOf.png" width="100%" alt="Bloch Sphere" />

### State Analyzer
<img src="https://i.imgur.com/094uwDI.png" width="100%" alt="State Analyzer" />

### Entanglement Tracker
<img src="https://i.imgur.com/lpIW2J6.png" width="100%" alt="Entanglement Tracker" />

### QECC Simulator
<img src="https://i.imgur.com/w86zmrU.png" width="100%" alt="QECC Simulator" />

### qLDPC Simulator
<img src="https://i.imgur.com/ogXA3tS.png" width="100%" alt="qLDPC Simulator" />

## Contact

For any inquiries or feedback, you can reach me at moefqy@rocketmail.com.