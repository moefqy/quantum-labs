// QUANTUM LABS — Examples
// Controller logic for the Examples page.

import { GateMath } from "../core/math-renderer.js";
import { Icons } from "../ui/ui-icons.js";
import { UI } from "../ui/ui-helpers.js";
import { restoreFromUrl } from "../core/url-manager.js";

export const ExamplesPage = (() => {
  "use strict";

  let activeTab = "circuit";

  const CIRCUIT_EXAMPLES = [
    {
      name: "Bell State",
      url: "?qubits=2&cbits=0&steps=8&mode=exact&shots=0&gates=0:0:H:;1:0,1:CNOT:",
      desc: () =>
        `The simplest entangled state. Apply Hadamard to ${GateMath.toHTML("q_0")}, then CNOT to entangle ${GateMath.toHTML("q_0")} and ${GateMath.toHTML("q_1")}. Measurement outcomes are always correlated.`,
      qubits: 2,
      preview: [
        ["H", "●"],
        ["", "CX"],
      ],
      tags: ["Entanglement", "2 Qubits"],
    },
    {
      name: "GHZ State",
      url: "?qubits=3&cbits=0&steps=8&mode=exact&shots=0&gates=0:0:H:;1:0,1:CNOT:;2:1,2:CNOT:",
      desc: () =>
        "Greenberger–Horne–Zeilinger (GHZ) state. Maximally entangled 3-qubit state — a generalization of the Bell state.",
      qubits: 3,
      preview: [
        ["H", "●", ""],
        ["", "CX", "●"],
        ["", "", "CX"],
      ],
      tags: ["Entanglement", "3 Qubits"],
    },
    {
      name: "Equal Superposition",
      url: "?qubits=3&cbits=0&steps=8&mode=exact&shots=0&gates=0:0:H:;0:1:H:;0:2:H:",
      desc: () =>
        "Apply Hadamard to all qubits to create an equal superposition of all computational basis states.",
      qubits: 3,
      preview: [["H"], ["H"], ["H"]],
      tags: ["Superposition", "3 Qubits"],
    },
    {
      name: "Superdense Coding",
      url: "?qubits=2&cbits=2&steps=8&mode=exact&shots=0&gates=0:0:H:;1:0,1:CNOT:;2:0:X:;3:0:Z:;4:0,1:CNOT:;5:0:H:;6:0,2:M:;6:1,3:M:",
      desc: () =>
        "Alice transmits two classical bits of information (\"11\") to Bob using only one quantum bit, leveraging their shared entangled Bell state.",
      tip: () =>
        `The ${GateMath.toHTML("\\mathbf{Z}")} and ${GateMath.toHTML("\\mathbf{X}")} gates encodes the first and second bit (flips 0 to 1). Applying both encodes the message "11"!`,
      qubits: 2,
      preview: [
        ["H", "●", "X", "Z", "●", "H"],
        ["", "CX", "", "", "CX", ""],
      ],
      tags: ["Communication", "2 Qubits"],
    },
    {
      name: "Quantum Teleportation",
      url: "?qubits=3&cbits=2&steps=8&mode=exact&shots=0&gates=0:0:Rx:π/3;0:1:H:;1:1,2:CNOT:;2:0,1:CNOT:;3:0:H:;4:0,3:M:;4:1,4:M:;5:4,2:c-X:;6:3,2:c-Z:",
      desc: () =>
        `Alice teleports an unknown quantum state (${GateMath.toHTML("\\mathbf{R}_x")}) to Bob by measuring her qubits and sending the classical results to Bob, who applies conditional corrections.`,
      tip: () =>
        `Use the <strong>Step</strong> playback to observe the initial state of ${GateMath.toHTML("q_0")} and compare it to the final state of ${GateMath.toHTML("q_2")} after the classical ${GateMath.toHTML("c\\text{-}\\mathbf{X}")} and ${GateMath.toHTML("c\\text{-}\\mathbf{Z}")} corrections!`,
      qubits: 3,
      preview: [
        ["Rx", "", "", "●", "H", "M"],
        ["", "H", "●", "CX", "", "M"],
        ["", "", "CX", "", "", ""],
      ],
      tags: ["Teleportation", "3 Qubits"],
    },
    {
      name: "Swap Test",
      url: "?qubits=3&cbits=1&steps=5&mode=shots&shots=1024&gates=0%3A1%3AH%3A%3B1%3A0%3AH%3A%3B2%3A0%2C1%2C2%3ACSWAP%3A%3B3%3A0%3AH%3A%3B4%3A0%2C3%3AM%3A",
      desc: () =>
        `Estimates the state overlap ${GateMath.toHTML("|\\langle\\psi|\\phi\\rangle|^2")} between two qubits using a controlled-SWAP (Fredkin) gate. The ancilla measures ${GateMath.toHTML("0")} with probability ${GateMath.toHTML("\\frac{1 + |\\langle\\psi|\\phi\\rangle|^2}{2}")}.`,
      tip: () =>
        `By default ${GateMath.toHTML("q_1 = |+\\rangle")} and ${GateMath.toHTML("q_2 = |0\\rangle")} (overlap 0.5 → 75% ${GateMath.toHTML("0")}). Add ${GateMath.toHTML("\\mathcal{H}")} to ${GateMath.toHTML("q_2")} for identical states (100% ${GateMath.toHTML("0")}), or replace ${GateMath.toHTML("\\mathcal{H}")} on ${GateMath.toHTML("q_1")} with ${GateMath.toHTML("\\mathbf{X}")} for orthogonal states (50% ${GateMath.toHTML("0")})!`,
      qubits: 3,
      preview: [
        ["", "H", "●", "H", "M"],
        ["H", "", "SWAP", "", ""],
        ["", "", "SWAP", "", ""],
      ],
      tags: ["Algorithm", "3 Qubits"],
    },
    {
      name: "Deutsch–Jozsa Algorithm",
      url: "?qubits=4&cbits=3&steps=5&mode=shots&shots=1024&gates=0%3A3%3AX%3A%3B1%3A0%3AH%3A%3B1%3A1%3AH%3A%3B1%3A2%3AH%3A%3B1%3A3%3AH%3A%3B2%3A0%2C1%2C2%2C3%3Af%28x%29%3A%257B%2522name%2522%253A%2522Oracle%2522%252C%2522steps%2522%253A%25220%253A0%252C3%253ACNOT%253A%253B1%253A1%252C3%253ACNOT%253A%253B2%253A2%252C3%253ACNOT%253A%2522%257D%3B3%3A0%3AH%3A%3B3%3A1%3AH%3A%3B3%3A2%3AH%3A%3B4%3A0%2C4%3AM%3A%3B4%3A1%2C5%3AM%3A%3B4%3A2%2C6%3AM%3A",
      desc: () =>
        `Determines in a single query whether a black-box oracle ${GateMath.toHTML("f(x)")} is constant or balanced. Measuring ${GateMath.toHTML("|000\\rangle")} proves constant; any non-zero outcome guarantees balanced.`,
      tip: () =>
        `Click "Edit" on the Oracle subcircuit — delete the ${GateMath.toHTML("\\mathbf{CNOT}")} gates to make ${GateMath.toHTML("f(x)")} constant and watch the output flip from ${GateMath.toHTML("|111\\rangle")} to ${GateMath.toHTML("|000\\rangle")}!`,
      qubits: 4,
      preview: [
        ["", "H", "●", "", "H", "M"],
        ["", "H", "", "●", "H", "M"],
        ["X", "H", "CX", "CX", "", ""],
      ],
      tags: ["Algorithm", "4 Qubits"],
    },
    {
      name: "Bernstein–Vazirani Algorithm",
      url: "?qubits=5&cbits=4&steps=5&mode=shots&shots=1024&gates=0%3A4%3AX%3A%3B1%3A0%3AH%3A%3B1%3A1%3AH%3A%3B1%3A2%3AH%3A%3B1%3A3%3AH%3A%3B1%3A4%3AH%3A%3B2%3A0%2C1%2C2%2C3%2C4%3Af%28x%29%3A%257B%2522name%2522%253A%2522Oracle%2522%252C%2522steps%2522%253A%25220%253A0%252C4%253ACNOT%253A%253B1%253A2%252C4%253ACNOT%253A%253B2%253A3%252C4%253ACNOT%253A%2522%257D%3B3%3A0%3AH%3A%3B3%3A1%3AH%3A%3B3%3A2%3AH%3A%3B3%3A3%3AH%3A%3B4%3A0%2C5%3AM%3A%3B4%3A1%2C6%3AM%3A%3B4%3A2%2C7%3AM%3A%3B4%3A3%2C8%3AM%3A",
      desc: () =>
        `Recovers a hidden bitstring ${GateMath.toHTML("s = 1011")} encoded in an oracle ${GateMath.toHTML("f(x) = s \\cdot x \\bmod 2")} in a single quantum query instead of ${GateMath.toHTML("n")} classical queries.`,
      tip: () =>
        `Click "Edit" on the Oracle subcircuit to add or remove ${GateMath.toHTML("\\mathbf{CNOT}")} gates targeting ${GateMath.toHTML("q_4")} — the measured bitstring always matches the connected input qubits!`,
      qubits: 5,
      preview: [
        ["", "H", "●", "H", "M"],
        ["", "H", "", "H", "M"],
        ["X", "H", "CX", "", ""],
      ],
      tags: ["Algorithm", "5 Qubits"],
    },
    {
      name: "Simon's Algorithm",
      url: "?qubits=6&cbits=3&steps=4&mode=shots&shots=1024&gates=0%3A0%3AH%3A%3B0%3A1%3AH%3A%3B0%3A2%3AH%3A%3B1%3A0%2C1%2C2%2C3%2C4%2C5%3Af%28x%29%3A%257B%2522name%2522%253A%2522Oracle%2522%252C%2522steps%2522%253A%25220%253A0%252C4%253ACNOT%253A%253B1%253A1%252C4%253ACNOT%253A%253B2%253A2%252C5%253ACNOT%253A%2522%257D%3B2%3A0%3AH%3A%3B2%3A1%3AH%3A%3B2%3A2%3AH%3A%3B3%3A0%2C6%3AM%3A%3B3%3A1%2C7%3AM%3A%3B3%3A2%2C8%3AM%3A",
      desc: () =>
        `Finds a hidden XOR period ${GateMath.toHTML("s = 110")} of a 2-to-1 oracle satisfying ${GateMath.toHTML("f(x) = f(x \\oplus s)")} — the first algorithm to achieve an exponential speedup over classical queries.`,
      tip: () =>
        `Run in <strong>Shots</strong> mode: only bitstrings ${GateMath.toHTML("y")} orthogonal to ${GateMath.toHTML("s")} (${GateMath.toHTML("y \\cdot s = 0")}) appear (${GateMath.toHTML("000, 001, 110, 111")}), uniquely solving for ${GateMath.toHTML("s = 110")}!`,
      qubits: 6,
      preview: [
        ["H", "●", "", "H", "M"],
        ["H", "", "●", "H", "M"],
        ["", "CX", "CX", "", ""],
      ],
      tags: ["Algorithm", "6 Qubits"],
    },
    {
      name: "Grover Search",
      url: "?qubits=6&cbits=5&steps=11&mode=shots&shots=1024&gates=0%3A5%3AX%3A%3B1%3A0%3AH%3A%3B1%3A1%3AH%3A%3B1%3A2%3AH%3A%3B1%3A3%3AH%3A%3B1%3A4%3AH%3A%3B1%3A5%3AH%3A%3B2%3A0%2C%7E1%2C2%2C%7E3%2C4%2C5%3AMCX%3A%3B3%3A0%2C1%2C2%2C3%2C4%3Af%28x%29%3A%257B%2522name%2522%253A%2522Diffuser%2522%252C%2522steps%2522%253A%25220%253A0%253AH%253A%253B0%253A1%253AH%253A%253B0%253A2%253AH%253A%253B0%253A3%253AH%253A%253B0%253A4%253AZ%253A%253B1%253A%7E0%252C%7E1%252C%7E2%252C%7E3%252C4%253AMCX%253A%253B2%253A0%253AH%253A%253B2%253A1%253AH%253A%253B2%253A2%253AH%253A%253B2%253A3%253AH%253A%253B2%253A4%253AZ%253A%2522%257D%3B4%3A0%2C%7E1%2C2%2C%7E3%2C4%2C5%3AMCX%3A%3B5%3A0%2C1%2C2%2C3%2C4%3Af%28x%29%3A%257B%2522name%2522%253A%2522Diffuser%2522%252C%2522steps%2522%253A%25220%253A0%253AH%253A%253B0%253A1%253AH%253A%253B0%253A2%253AH%253A%253B0%253A3%253AH%253A%253B0%253A4%253AZ%253A%253B1%253A%7E0%252C%7E1%252C%7E2%252C%7E3%252C4%253AMCX%253A%253B2%253A0%253AH%253A%253B2%253A1%253AH%253A%253B2%253A2%253AH%253A%253B2%253A3%253AH%253A%253B2%253A4%253AZ%253A%2522%257D%3B6%3A0%2C%7E1%2C2%2C%7E3%2C4%2C5%3AMCX%3A%3B7%3A0%2C1%2C2%2C3%2C4%3Af%28x%29%3A%257B%2522name%2522%253A%2522Diffuser%2522%252C%2522steps%2522%253A%25220%253A0%253AH%253A%253B0%253A1%253AH%253A%253B0%253A2%253AH%253A%253B0%253A3%253AH%253A%253B0%253A4%253AZ%253A%253B1%253A%7E0%252C%7E1%252C%7E2%252C%7E3%252C4%253AMCX%253A%253B2%253A0%253AH%253A%253B2%253A1%253AH%253A%253B2%253A2%253AH%253A%253B2%253A3%253AH%253A%253B2%253A4%253AZ%253A%2522%257D%3B8%3A0%2C%7E1%2C2%2C%7E3%2C4%2C5%3AMCX%3A%3B9%3A0%2C1%2C2%2C3%2C4%3Af%28x%29%3A%257B%2522name%2522%253A%2522Diffuser%2522%252C%2522steps%2522%253A%25220%253A0%253AH%253A%253B0%253A1%253AH%253A%253B0%253A2%253AH%253A%253B0%253A3%253AH%253A%253B0%253A4%253AZ%253A%253B1%253A%7E0%252C%7E1%252C%7E2%252C%7E3%252C4%253AMCX%253A%253B2%253A0%253AH%253A%253B2%253A1%253AH%253A%253B2%253A2%253AH%253A%253B2%253A3%253AH%253A%253B2%253A4%253AZ%253A%2522%257D%3B10%3A0%2C6%3AM%3A%3B10%3A1%2C7%3AM%3A%3B10%3A2%2C8%3AM%3A%3B10%3A3%2C9%3AM%3A%3B10%3A4%2C10%3AM%3A",
      desc: () =>
        `A 5-qubit Grover's Search algorithm with 1 ancilla running 4 optimal iterations. The Oracle uses anti-controls to mark ${GateMath.toHTML("|10101\\rangle")} out of 32 possible combinations.`,
      tip: () =>
        `Run in <strong>Shots</strong> mode to observe ${GateMath.toHTML("10101")} spike to ~99.9%, flip any Oracle control dot to search for another target, or click "Edit" on a Diffuser to see inside!`,
      qubits: 6,
      preview: [
        ["", "H", "●", "H", "○", "H", "M"],
        ["", "H", "○", "Z", "CX", "Z", "M"],
        ["X", "H", "CX", "", "", "", ""],
      ],
      tags: ["Search Algorithm", "6 Qubits"],
    },
    {
      name: "Quantum Fourier Transform",
      url: "?qubits=3&cbits=0&steps=8&mode=exact&shots=0&gates=0:0:H:;1:1,0:CP:π/2;2:2,0:CP:π/4;3:1:H:;4:2,1:CP:π/2;5:2:H:;6:0,2:SWAP:",
      desc: () =>
        "The Quantum Fourier Transform (QFT) is a critical sub-routine in many advanced quantum algorithms. It changes the computational basis into the Fourier basis using Hadamards and Controlled-Phase rotations.",
      tip: () =>
        `Try changing the input state by adding an ${GateMath.toHTML("\\mathbf{X}")} gate before the QFT. Watch how the basis state is transformed into a specific frequency (phase gradient) across the qubits!`,
      qubits: 3,
      preview: [
        ["H", "CP", "CP", "", "", "", "SWAP"],
        ["", "●", "", "H", "CP", "", ""],
        ["", "", "●", "", "●", "H", "SWAP"],
      ],
      tags: ["Algorithm", "3 Qubits"],
    },
    {
      name: "Quantum Phase Estimation",
      url: "?qubits=4&cbits=3&steps=13&mode=exact&shots=0&gates=0:3:X:;1:0:H:;1:1:H:;1:2:H:;2:2,3:CP:π/4;3:1,3:CP:π/2;4:0,3:CP:π;5:0,2:SWAP:;6:2:H:;7:2,1:CP:-π/2;8:1:H:;9:2,0:CP:-π/4;10:1,0:CP:-π/2;11:0:H:;12:0,4:M:;12:1,5:M:;12:2,6:M:",
      desc: () =>
        "Estimates the phase of a Unitary operator. The bottom qubit is prepared as the target eigenstate, while the top qubits apply controlled powers of a Phase gate to measure its eigenvalue, finishing with an inverse QFT.",
      tip: () =>
        `Hover over the ${GateMath.toHTML("\\mathbf{P}")} gates in the simulator to see how their angles scale geometrically (${GateMath.toHTML("\\pi/4")}, ${GateMath.toHTML("\\pi/2")}, ${GateMath.toHTML("\\pi")}) to measure the phase bit by bit!`,
      qubits: 4,
      preview: [
        ["H", "", "●", "SWAP", "", "●", "H", "M"],
        ["H", "●", "", "SWAP", "H", "CP", "", "M"],
        ["X", "CP", "CP", "", "", "", "", ""],
      ],
      tags: ["Algorithm", "4 Qubits"],
    },
    {
      name: "Shor's Algorithm",
      url: "?qubits=7&cbits=3&steps=5&mode=shots&shots=1024&gates=0%3A0%3AH%3A%3B0%3A1%3AH%3A%3B0%3A2%3AH%3A%3B0%3A6%3AX%3A%3B1%3A2%2C3%2C4%2C5%2C6%3Af%28x%29%3A%257B%2522name%2522%253A%2522%25C3%25972%2520mod%252015%2522%252C%2522steps%2522%253A%25220%253A0%252C1%252C2%253ACSWAP%253A%253B1%253A0%252C2%252C3%253ACSWAP%253A%253B2%253A0%252C3%252C4%253ACSWAP%253A%2522%257D%3B2%3A1%2C2%2C3%2C4%2C5%2C6%3Af%28x%29%3A%257B%2522name%2522%253A%2522%25C3%25974%2520mod%252015%2522%252C%2522steps%2522%253A%25220%253A0%252C2%252C4%253ACSWAP%253A%253B1%253A0%252C3%252C5%253ACSWAP%253A%2522%257D%3B3%3A0%2C1%2C2%3Af%28x%29%3A%257B%2522name%2522%253A%2522QFT%25E2%2580%25A0%2522%252C%2522steps%2522%253A%25220%253A0%252C2%253ASWAP%253A%253B1%253A2%253AH%253A%253B2%253A2%252C1%253ACP%253A-%25CF%2580%252F2%253B3%253A1%253AH%253A%253B4%253A2%252C0%253ACP%253A-%25CF%2580%252F4%253B5%253A1%252C0%253ACP%253A-%25CF%2580%252F2%253B6%253A0%253AH%253A%2522%257D%3B4%3A0%2C7%3AM%3A%3B4%3A1%2C8%3AM%3A%3B4%3A2%2C9%3AM%3A",
      desc: () =>
        `Factors the RSA-style composite key 15 into its secret primes 3 and 5. Instead of guessing divisors, it uses controlled modular multiplication and an inverse QFT to detect the repeating period of ${GateMath.toHTML("2^x \\bmod 15")}.`,
      tip: () =>
        "Run this in <strong>Shots</strong> mode to observe the four evenly spaced period peaks, and click \"Edit\" on the subcircuits to see inside the modular multipliers!",
      qubits: 7,
      preview: [
        ["H", "", "●", "●", "H", "M"],
        ["H", "●", "", "CP", "", "M"],
        ["X", "SWAP", "SWAP", "", "", ""],
      ],
      tags: ["Cryptography", "7 Qubits"],
    },
    {
      name: "HHL Linear System Solver",
      url: "?qubits=4&cbits=0&steps=4&mode=exact&shots=0&gates=0%3A3%3AX%3A%3B1%3A1%2C2%2C3%3Af%28x%29%3A%257B%2522name%2522%253A%2522QPE%2522%252C%2522steps%2522%253A%25220%253A0%253AH%253A%253B0%253A1%253AH%253A%253B1%253A1%253AS%253A%253B1%253A2%253AH%253A%253B2%253A1%252C2%253ACP%253A%25CF%2580%252F2%253B3%253A2%253AH%253A%253B4%253A0%253AZ%253A%253B5%253A0%252C2%253ACNOT%253A%253B6%253A0%252C1%253ASWAP%253A%253B7%253A1%253AH%253A%253B8%253A1%252C0%253ACP%253A-%25CF%2580%252F2%253B9%253A0%253AH%253A%2522%257D%3B2%3A0%2C1%2C2%3Af%28x%29%3A%257B%2522name%2522%253A%25221%252F%25CE%25BB%2522%252C%2522steps%2522%253A%25220%253A%7E1%252C2%252C0%253AToffoli%253A%253B1%253A0%253ARy%253A%25CF%2580%252F6%253B2%253A1%252C%7E2%252C0%253AToffoli%253A%253B3%253A0%253ARy%253A-%25CF%2580%252F6%253B4%253A1%252C%7E2%252C0%253AToffoli%253A%2522%257D%3B3%3A1%2C2%2C3%3Af%28x%29%3A%257B%2522name%2522%253A%2522QPE%25E2%2580%25A0%2522%252C%2522steps%2522%253A%25220%253A0%253AH%253A%253B1%253A1%252C0%253ACP%253A%25CF%2580%252F2%253B2%253A1%253AH%253A%253B3%253A0%252C1%253ASWAP%253A%253B4%253A0%252C2%253ACNOT%253A%253B5%253A0%253AZ%253A%253B6%253A2%253AH%253A%253B7%253A1%252C2%253ACP%253A-%25CF%2580%252F2%253B8%253A1%253ASdg%253A%253B8%253A2%253AH%253A%253B9%253A0%253AH%253A%253B9%253A1%253AH%253A%2522%257D",
      desc: () =>
        `Solves a 2×2 linear system ${GateMath.toHTML("A\\vec{x} = \\vec{b}")} by estimating the matrix eigenvalues with QPE, inverting them onto an ancilla via ${GateMath.toHTML("1/\\lambda")}, and uncomputing the clock register.`,
      tip: () =>
        `Open the <strong>State Vector</strong> tab and click <strong>Hide zeros</strong> to read the solution in ${GateMath.toHTML("|1000\\rangle")} and ${GateMath.toHTML("|1001\\rangle")}, or delete ${GateMath.toHTML("\\mathbf{X}")} on ${GateMath.toHTML("q_3")} to flip ${GateMath.toHTML("\\vec{b}")}!`,
      qubits: 4,
      preview: [
        ["", "", "CX", "Ry", "CX", ""],
        ["H", "●", "○", "", "●", "H"],
        ["H", "CP", "●", "", "○", "H"],
      ],
      tags: ["Linear Algebra", "4 Qubits"],
    },
    {
      name: "Quantum Lookup Table (QROM)",
      url: "?qubits=5&cbits=0&steps=6&mode=exact&shots=0&gates=0%3A0%3AH%3A%3B0%3A1%3AH%3A%3B1%3A%7E0%2C%7E1%2C4%3AToffoli%3A%3B2%3A%7E0%2C1%2C3%3AToffoli%3A%3B3%3A0%2C%7E1%2C3%3AToffoli%3A%3B4%3A0%2C%7E1%2C4%3AToffoli%3A%3B5%3A0%2C1%2C2%3AToffoli%3A",
      desc: () =>
        "A 4-entry Quantum Read-Only Memory (QROM) storing the values 1, 2, 3, and 4 at addresses 00–11. Uses anti-controls and standard controls to load all four memory slots simultaneously in superposition.",
      tip: () =>
        `Click <strong>Hide zeros</strong> to view all four stored address–data pairs at once, or replace the ${GateMath.toHTML("\\mathcal{H}")} gates with ${GateMath.toHTML("\\mathbf{X}")} to read a single memory address!`,
      qubits: 5,
      preview: [
        ["H", "○", "○", "●", "●"],
        ["H", "○", "●", "○", "●"],
        ["", "CX", "CX", "CX", "CX"],
      ],
      tags: ["Memory", "5 Qubits"],
    },
    {
      name: "Variational Ansatz (VQE)",
      url: "?qubits=2&cbits=2&steps=4&mode=shots&shots=1024&gates=0:0:Rx:π/2;0:1:Rx:π/2;1:0,1:CNOT:;2:0:Ry:π/4;2:1:Ry:-π/4;3:0,2:M:;3:1,3:M:",
      desc: () =>
        "A simple hardware-efficient parameterized quantum circuit. The Variational Quantum Eigensolver uses classical optimizers to tune these parameters to find molecular ground states.",
      tip: () =>
        `Try tweaking the parameters of the ${GateMath.toHTML("\\mathbf{R}_x")} and ${GateMath.toHTML("\\mathbf{R}_y")} gates to see how the final expectation value changes. In a real VQE, a classical computer does this tuning automatically!`,
      qubits: 2,
      preview: [
        ["Rx", "●", "Ry", "M"],
        ["Rx", "CX", "Ry", "M"],
      ],
      tags: ["Variational", "2 Qubits"],
    },
    {
      name: "QAOA (MaxCut)",
      url: "?qubits=4&cbits=4&steps=6&mode=shots&shots=1024&gates=0%3A0%3AH%3A%3B0%3A1%3AH%3A%3B0%3A2%3AH%3A%3B0%3A3%3AH%3A%3B1%3A0%2C1%2C2%2C3%3Af%28x%29%3A%257B%2522name%2522%253A%2522Cost%25201%2522%252C%2522steps%2522%253A%25220%253A0%252C1%253ACNOT%253A%253B0%253A2%252C3%253ACNOT%253A%253B1%253A1%253ARz%253A%2525CF%252580%25252F2%253B1%253A3%253ARz%253A%2525CF%252580%25252F2%253B2%253A0%252C1%253ACNOT%253A%253B2%253A2%252C3%253ACNOT%253A%253B3%253A1%252C2%253ACNOT%253A%253B4%253A2%253ARz%253A%2525CF%252580%25252F2%253B5%253A1%252C2%253ACNOT%253A%253B6%253A0%252C3%253ACNOT%253A%253B7%253A3%253ARz%253A%2525CF%252580%25252F2%253B8%253A0%252C3%253ACNOT%253A%2522%257D%3B2%3A0%3ARx%3A-%25CF%2580%252F4%3B2%3A1%3ARx%3A-%25CF%2580%252F4%3B2%3A2%3ARx%3A-%25CF%2580%252F4%3B2%3A3%3ARx%3A-%25CF%2580%252F4%3B3%3A0%2C1%2C2%2C3%3Af%28x%29%3A%257B%2522name%2522%253A%2522Cost%25202%2522%252C%2522steps%2522%253A%25220%253A0%252C1%253ACNOT%253A%253B0%253A2%252C3%253ACNOT%253A%253B1%253A1%253ARz%253A%2525CF%252580%25252F4%253B1%253A3%253ARz%253A%2525CF%252580%25252F4%253B2%253A0%252C1%253ACNOT%253A%253B2%253A2%252C3%253ACNOT%253A%253B3%253A1%252C2%253ACNOT%253A%253B4%253A2%253ARz%253A%2525CF%252580%25252F4%253B5%253A1%252C2%253ACNOT%253A%253B6%253A0%252C3%253ACNOT%253A%253B7%253A3%253ARz%253A%2525CF%252580%25252F4%253B8%253A0%252C3%253ACNOT%253A%2522%257D%3B4%3A0%3ARx%3A-%25CF%2580%252F2%3B4%3A1%3ARx%3A-%25CF%2580%252F2%3B4%3A2%3ARx%3A-%25CF%2580%252F2%3B4%3A3%3ARx%3A-%25CF%2580%252F2%3B5%3A0%2C4%3AM%3A%3B5%3A1%2C5%3AM%3A%3B5%3A2%2C6%3AM%3A%3B5%3A3%2C7%3AM%3A",
      desc: () =>
        `Quantum Approximate Optimization Algorithm solving MaxCut on a 4-node ring graph using two alternating layers of ZZ cost subcircuits and ${GateMath.toHTML("\\mathbf{R}_x")} mixers.`,
      tip: () =>
        `Run in <strong>Shots</strong> mode to see all probability concentrate on ${GateMath.toHTML("|0101\\rangle")} and ${GateMath.toHTML("|1010\\rangle")} — the two optimal cuts dividing all 4 edges! Click "Edit" on Cost 1 or Cost 2 to inspect the edge interactions.`,
      qubits: 4,
      preview: [
        ["H", "●", "", "●", "", "", "", "Rx", "M"],
        ["H", "CX", "Rz", "CX", "●", "", "●", "Rx", "M"],
        ["H", "", "", "", "CX", "Rz", "CX", "Rx", "M"],
      ],
      tags: ["Optimization", "4 Qubits"],
    },
    {
      name: "Quantum Random Walk",
      url: "?qubits=3&cbits=2&steps=10&mode=shots&shots=1024&gates=0:0:H:;1:0,2,1:Toffoli:;2:0,2:CNOT:;3:0:H:;4:0,2,1:Toffoli:;5:0,2:CNOT:;6:0:H:;7:0,2,1:Toffoli:;8:0,2:CNOT:;9:1,3:M:;9:2,4:M:",
      desc: () =>
        `A quantum analog to the classical random walk. A coin qubit (${GateMath.toHTML("q_0")}) is tossed into superposition, and conditionally controls a shift operator moving the walker's position left or right.`,
      tip: () =>
        "Run this circuit using <strong>Shots</strong> mode. You'll notice the probability distribution of the walker's position is highly asymmetrical, unlike a classical random walk!",
      qubits: 3,
      preview: [
        ["H", "●", "●", "H", "●", "●", ""],
        ["", "●", "", "", "●", "", "M"],
        ["", "CX", "CX", "", "CX", "CX", "M"],
      ],
      tags: ["Simulation", "3 Qubits"],
    },
    {
      name: "W State",
      url: "?qubits=3&cbits=0&steps=8&mode=exact&shots=0&gates=0:0:Ry:1.910633;1:1:Ry:π/4;2:0,1:CNOT:;3:1:Ry:-π/4;4:0,1:CNOT:;5:1,2:CNOT:;6:0,1:CNOT:;7:0:X:",
      desc: () =>
        `A 3-qubit entangled state where exactly one qubit is in the ${GateMath.toHTML("|1\\rangle")} state. Unlike GHZ, it is robust against particle loss.`,
      tip: () =>
        `We use a combination of ${GateMath.toHTML("\\mathbf{R}_y")} rotations and ${GateMath.toHTML("\\mathbf{CNOT}")} gates to meticulously distribute the amplitude evenly across the three qubits!`,
      qubits: 3,
      preview: [
        ["Ry", "", "●", "", "●", "", "●", "X"],
        ["", "Ry", "CX", "Ry", "CX", "●", "CX", ""],
        ["", "", "", "", "", "CX", "", ""],
      ],
      tags: ["Entanglement", "3 Qubits"],
    },
    {
      name: "Amplitude Encoding",
      url: "?qubits=3&cbits=0&steps=3&mode=exact&shots=0&gates=0%3A0%3AH%3A%3B1%3A0%2C1%3Af%28x%29%3A%257B%2522name%2522%253A%2522Level%25201%2522%252C%2522steps%2522%253A%25220%253A1%253ARy%253A0.9912%253B1%253A%7E0%252C1%253ACNOT%253A%253B2%253A1%253ARy%253A-0.9912%253B3%253A%7E0%252C1%253ACNOT%253A%253B4%253A1%253ARy%253A0.5796%253B5%253A0%252C1%253ACNOT%253A%253B6%253A1%253ARy%253A-0.5796%253B7%253A0%252C1%253ACNOT%253A%2522%257D%3B2%3A0%2C1%2C2%3Af%28x%29%3A%257B%2522name%2522%253A%2522Level%25202%2522%252C%2522steps%2522%253A%25220%253A2%253ARy%253A0.9553%253B1%253A%7E0%252C%7E1%252C2%253AToffoli%253A%253B2%253A2%253ARy%253A-0.9553%253B3%253A%7E0%252C%7E1%252C2%253AToffoli%253A%253B4%253A2%253ARy%253A0.8571%253B5%253A%7E0%252C1%252C2%253AToffoli%253A%253B6%253A2%253ARy%253A-0.8571%253B7%253A%7E0%252C1%252C2%253AToffoli%253A%253B8%253A2%253ARy%253A0.7137%253B9%253A0%252C%7E1%252C2%253AToffoli%253A%253B10%253A2%253ARy%253A-0.7137%253B11%253A0%252C%7E1%252C2%253AToffoli%253A%253B12%253A2%253ARy%253A0.6155%253B13%253A0%252C1%252C2%253AToffoli%253A%253B14%253A2%253ARy%253A-0.6155%253B15%253A0%252C1%252C2%253AToffoli%253A%2522%257D",
      desc: () =>
        `Loads an 8-point symmetric bell distribution directly into qubit amplitudes using uniformly controlled ${GateMath.toHTML("\\mathbf{R}_y(\\theta)")} rotations — the standard data-loading tree for quantum machine learning.`,
      tip: () =>
        "Run in <strong>Statevector</strong> mode to see the 5%–20% bell curve on the <strong>Probabilities</strong> tab, and click \"Edit\" on Level 1 or Level 2 to inspect the anti-control branches!",
      qubits: 3,
      preview: [
        ["H", "", "○", "", "○", ""],
        ["", "Ry", "CX", "", "●", ""],
        ["", "", "", "Ry", "CX", "Ry"],
      ],
      tags: ["Machine Learning", "3 Qubits"],
    },
    {
      name: "Quantum Neural Network",
      url: "?qubits=2&cbits=1&steps=8&mode=shots&shots=1&gates=0%3A0%3AX%3A%3B0%3A1%3AX%3A%3B1%3A0%2C1%3Af(x)%3A%257B%2522name%2522%253A%25221st%2520layer%2522%252C%2522steps%2522%253A%25220%253A0%253ARy%253A1.5708%253B0%253A1%253ARy%253A-1.5708%2522%257D%3B2%3A0%2C1%3ACNOT%3A%3B3%3A0%2C1%3Af(x)%3A%257B%2522name%2522%253A%25222nd%2520layer%2522%252C%2522steps%2522%253A%25220%253A0%253ARy%253A1.5708%253B0%253A1%253ARy%253A1.4627%2522%257D%3B4%3A0%2C2%3AM%3A",
      desc: () =>
        `A Parameterized Quantum Circuit (PQC) solving the XOR benchmark. Unlike classical networks with weights on edges, it encodes learnable weights as rotation angles in parameterized gates like ${GateMath.toHTML("\\mathbf{R}_y(\\theta)")}.`,
      tip: () =>
        `To change the input, use an ${GateMath.toHTML("\\mathbf{X}")} gate to flip the qubit ${GateMath.toHTML("|0\\rangle")}, and click "Edit" on the subcircuits to see inside the layers!`,
      qubits: 2,
      preview: [
        ["Ry", "●", "Ry", "M"],
        ["Ry", "CX", "Ry", ""],
      ],
      tags: ["Machine Learning", "2 Qubits"],
    },
    {
      name: "Quantum Convolutional Neural Network",
      url: "?qubits=4&cbits=1&steps=4&mode=shots&shots=1024&gates=0%3A0%3AX%3A%3B0%3A2%3AX%3A%3B1%3A0%2C1%2C2%2C3%3Af%28x%29%3A%257B%2522name%2522%253A%2522Conv%2522%252C%2522steps%2522%253A%25220%253A0%253ARy%253A%2525CF%252580%25252F2%253B0%253A1%253ARy%253A-%2525CF%252580%25252F2%253B0%253A2%253ARy%253A%2525CF%252580%25252F2%253B0%253A3%253ARy%253A-%2525CF%252580%25252F2%253B1%253A0%252C1%253ACNOT%253A%253B1%253A2%252C3%253ACNOT%253A%253B2%253A0%253ARy%253A%2525CF%252580%25252F2%253B2%253A2%253ARy%253A%2525CF%252580%25252F2%2522%257D%3B2%3A0%2C1%2C2%3Af%28x%29%3A%257B%2522name%2522%253A%2522Pool%2522%252C%2522steps%2522%253A%25220%253A0%252C2%253ACNOT%253A%253B1%253A0%253ARy%253A%2525CF%252580%25252F4%253B2%253A2%252C0%253ACNOT%253A%253B3%253A0%253ARy%253A-%2525CF%252580%25252F4%253B4%253A2%252C0%253ACNOT%253A%2522%257D%3B3%3A0%2C4%3AM%3A",
      desc: () =>
        `A 4-qubit Quantum CNN classifying a 2×2 binary image (${GateMath.toHTML("q_0 q_1")} top row, ${GateMath.toHTML("q_2 q_3")} bottom row) as horizontal stripes (${GateMath.toHTML("0")}) or vertical bars (${GateMath.toHTML("1")}) using a shared-weight Conv filter and Pooling layer.`,
      tip: () =>
        `Toggle pixels at step 0 with ${GateMath.toHTML("\\mathbf{X}")} gates: vertical bars (${GateMath.toHTML("1010, 0101")}) output ${GateMath.toHTML("1")} (100%), horizontal stripes (${GateMath.toHTML("1100, 0011")}) output ${GateMath.toHTML("0")} (100%), and ambiguous 1-pixel edits split 50/50! Click "Edit" on Conv or Pool to inspect.`,
      qubits: 4,
      preview: [
        ["Ry", "●", "Ry", "●", "Ry", "CX", "M"],
        ["Ry", "CX", "", "", "", "", ""],
        ["Ry", "", "Ry", "CX", "", "●", ""],
      ],
      tags: ["Machine Learning", "4 Qubits"],
    },
  ];

  const QECC_EXAMPLES = [
    {
      name: "[[3, 1, 1]] Bit-Flip Code",
      url: "?pcm=gf2&type=non-css&hx=0+0+0%0A0+0+0&hz=1+1+0%0A0+1+1",
      desc: () => "A foundational quantum error-correcting code that protects quantum information from bit-flip errors. It functions as a repetition code to independently correct these errors, helping to simulate a noiseless qubit channel from a noisy one.",
      preview: "0 0 0\n0 0 0\n\n1 1 0\n0 1 1",
      tags: ["Non-CSS", "3 Qubits", "Distance 1"],
    },
    {
      name: "[[7, 1, 3]] Steane Code",
      url: "?pcm=gf2&type=dual-css&hx=1+0+0+1+0+1+1%0A0+1+0+1+1+0+1%0A0+0+1+0+1+1+1",
      desc: () => "Introduced by Andrew Steane in 1996, this CSS (Calderbank–Shor–Steane) code uses the classical binary [7, 4, 3] Hamming code to correct for both qubit flip errors and phase flip errors. It encodes one logical qubit into seven physical qubits to correct arbitrary single-qubit errors.",
      preview: "1 0 0 1 0 1 1\n0 1 0 1 1 0 1\n0 0 1 0 1 1 1",
      tags: ["Dual CSS", "7 Qubits", "Distance 3"],
    },
    {
      name: "[[9, 1, 3]] Shor Code",
      url: "?pcm=gf2&type=nondual-css&hx=1+1+1+1+1+1+0+0+0%0A0+0+0+1+1+1+1+1+1&hz=1+1+0+0+0+0+0+0+0%0A0+1+1+0+0+0+0+0+0%0A0+0+0+1+1+0+0+0+0%0A0+0+0+0+1+1+0+0+0%0A0+0+0+0+0+0+1+1+0%0A0+0+0+0+0+0+0+1+1",
      desc: () => "Introduced by Peter Shor in 1995, this was the first quantum error-correcting code. It encodes a single logical qubit into a system of nine physical qubits, allowing for the simultaneous correction of bit-flip, phase-flip, or joint errors on any single physical qubit.",
      preview: "1 1 1 1 1 1 0 0 0\n0 0 0 1 1 1 1 1 1\n\n1 1 0 0 0 0 0 0 0\n0 1 1 0 0 0 0 0 0\n    \\vdots    \n0 0 0 0 0 0 1 1 0\n0 0 0 0 0 0 0 1 1",
      tags: ["Non-Dual CSS", "9 Qubits", "Distance 3"],
    },
    {
      name: "[[5, 1, 3]] Perfect Code",
      url: "?pcm=gf4&type=custom&h=1+w+w+1+0%0A0+1+w+w+1%0A1+0+1+w+w%0Aw+1+0+1+w",
      desc: () => "Also known as the Laflamme–Miquel–Paz–Zurek code, this is the smallest quantum error-correcting code capable of protecting a logical qubit from any arbitrary single-qubit error. It uses exactly five physical qubits to encode one logical qubit.",
      preview: "1 w w 1 0\n0 1 w w 1\n1 0 1 w w\nw 1 0 1 w",
      tags: ["Custom", "5 Qubits", "Distance 3"],
    },
    {
      name: "[[8, 3, 3]] Gottesman Code",
      url: "?pcm=gf4&type=custom&h=1+w2+w2+1+w+0+0+w%0Aw+1+0+w+1+0+w+w%0A1+w+w+0+0+1+w+w%0Aw2+0+w2+w+0+w+1+w%0Aw2+w+1+0+w+w+0+w2",
      desc: () => "A non-degenerate quantum stabilizer code that efficiently encodes three logical qubits into eight physical qubits. It is uniquely built using a modified CSS construction derived from the classical [8, 4, 4] extended Hamming code.",
      preview: "1 w2 w2 1 w 0 0 w\nw 1 0 w 1 0 w w\n1 w w 0 0 1 w w\nw2 0 w2 w 0 w 1 w\nw2 w 1 0 w w 0 w2",
      tags: ["Custom", "8 Qubits", "Distance 3"],
    },
    {
      name: "[[4, 2, 2]] Quantum Code",
      url: "?pcm=gf2&type=dual-css&hx=1+1+1+1",
      desc: () => "The smallest quantum error-detecting code. While it cannot correct arbitrary single-qubit errors, it can reliably detect them, making it a foundational building block in fault-tolerant state preparation protocols.",
      preview: "1 1 1 1",
      tags: ["Dual CSS", "4 Qubits", "Distance 2"],
    },
    {
      name: "[[15, 7, 3]] Quantum Hamming Code",
      url: "?pcm=gf2&type=dual-css&hx=0+0+0+0+0+0+0+1+1+1+1+1+1+1+1%0A0+0+0+1+1+1+1+0+0+0+0+1+1+1+1%0A0+1+1+0+0+1+1+0+0+1+1+0+0+1+1%0A1+0+1+0+1+0+1+0+1+0+1+0+1+0+1",
      desc: () => "A CSS quantum error-correcting code constructed by applying the dual-containing framework to the classical binary [15, 11] Hamming code. It encodes 7 logical qubits into 15 physical qubits with a code distance of 3.",
      preview: "0 0 0 0 0 0 0 1 1 1 1 1 1 1 1\n0 0 0 1 1 1 1 0 0 0 0 1 1 1 1\n0 1 1 0 0 1 1 0 0 1 1 0 0 1 1\n1 0 1 0 1 0 1 0 1 0 1 0 1 0 1",
      tags: ["Dual CSS", "15 Qubits", "Distance 3"],
    },
    {
      name: "[[15, 1, 3]] Quantum Reed–Muller Code",
      url: "?pcm=gf2&type=nondual-css&hx=0+0+0+0+0+0+0+1+1+1+1+1+1+1+1%0A0+0+0+1+1+1+1+0+0+0+0+1+1+1+1%0A0+1+1+0+0+1+1+0+0+1+1+0+0+1+1%0A1+0+1+0+1+0+1+0+1+0+1+0+1+0+1&hz=1+1+0+1+0+0+1+0+0+0+0+0+0+0+0%0A1+1+0+0+0+0+0+1+0+0+1+0+0+0+0%0A1+0+0+1+0+0+0+1+0+0+0+0+1+0+0%0A0+1+0+1+0+0+0+1+0+0+0+0+0+1+0%0A0+1+1+1+1+0+0+0+0+0+0+0+0+0+0%0A1+0+1+1+0+1+0+0+0+0+0+0+0+0+0%0A0+1+1+0+0+0+0+1+1+0+0+0+0+0+0%0A1+0+1+0+0+0+0+1+0+1+0+0+0+0+0%0A1+1+1+1+0+0+0+1+0+0+0+1+0+0+0%0A0+0+1+1+0+0+0+1+0+0+0+0+0+0+1",
      desc: () => "A famous CSS code heavily studied in fault-tolerant quantum computing because its algebraic structure natively supports a transversal T gate, a crucial requirement for universal quantum computation.",
      preview: "0 0 0 0 0 0 0 1 1 1 1 1 1 1 1\n       \\vdots       \n1 0 1 0 1 0 1 0 1 0 1 0 1 0 1\n\n1 1 0 1 0 0 1 0 0 0 0 0 0 0 0\n       \\vdots       \n0 0 1 1 0 0 0 1 0 0 0 0 0 0 1",
      tags: ["Non-Dual CSS", "15 Qubits", "Distance 3"],
    },
    {
      name: "[[16, 6, 4]] Tesseract Color Code",
      url: "?pcm=gf2&type=dual-css&hx=1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1%0A0+1+0+1+0+1+0+1+0+1+0+1+0+1+0+1%0A0+0+1+1+0+0+1+1+0+0+1+1+0+0+1+1%0A0+0+0+0+1+1+1+1+0+0+0+0+1+1+1+1%0A0+0+0+0+0+0+0+0+1+1+1+1+1+1+1+1",
      desc: () => "A self-dual 4D color code defined on a tesseract, featuring both types of stabilizer generators on each cube. Two of its logical qubits can also be utilized as gauge qubits to adapt it into a tesseract subsystem code.",
      preview: "1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1\n0 1 0 1 0 1 0 1 0 1 0 1 0 1 0 1\n0 0 1 1 0 0 1 1 0 0 1 1 0 0 1 1\n0 0 0 0 1 1 1 1 0 0 0 0 1 1 1 1\n0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1",
      tags: ["Dual CSS", "16 Qubits", "Distance 4"],
    },
    {
      name: "[[9, 1, 3]] Rotated Surface Code",
      url: "?pcm=gf2&type=nondual-css&hx=0+1+0+0+0+0+0+1+0%0A0+0+0+1+1+0+0+0+0%0A0+0+1+0+0+1+1+1+0%0A1+0+0+1+0+1+0+0+1&hz=1+0+0+0+0+0+0+0+1%0A0+0+1+0+0+0+1+0+0%0A0+0+0+1+1+1+1+0+0%0A0+1+0+0+0+1+0+1+1",
      desc: () => "A 2D topological stabilizer code defined on a 3×3 square lattice of qubits. By rotating the surface code boundary by 45°, it encodes 1 logical qubit into 9 physical qubits with distance 3 using local weight-2 and weight-4 check operators.",
      preview: "0 1 0 0 0 0 0 1 0\n    \\vdots    \n1 0 0 1 0 1 0 0 1\n\n1 0 0 0 0 0 0 0 1\n    \\vdots    \n0 1 0 0 0 1 0 1 1",
      tags: ["Non-Dual CSS", "9 Qubits", "Distance 3"],
    },
    {
      name: "[[13, 1, 3]] Unrotated Surface Code",
      url: "?pcm=gf2&type=nondual-css&hx=1+1+0+0+0+0+0+0+0+1+0+0+0%0A0+1+1+0+0+0+0+0+0+0+0+1+0%0A0+0+0+1+1+0+0+0+0+1+1+0+0%0A0+0+0+0+1+1+0+0+0+0+0+1+1%0A0+0+0+0+0+0+1+1+0+0+1+0+0%0A0+0+0+0+0+0+0+1+1+0+0+0+1&hz=1+0+0+1+0+0+0+0+0+1+0+0+0%0A0+0+0+1+0+0+1+0+0+0+1+0+0%0A0+1+0+0+1+0+0+0+0+1+0+1+0%0A0+0+0+0+1+0+0+1+0+0+1+0+1%0A0+0+1+0+0+1+0+0+0+0+0+1+0%0A0+0+0+0+0+1+0+0+1+0+0+0+1",
      desc: () => "The original planar surface code defined on the edges of a 2D square lattice. It measures star (vertex) and plaquette (face) operators to encode 1 logical qubit into 13 physical qubits with distance 3.",
      preview: "1 1 0 0 0 0 0 0 0 1 0 0 0\n      \\vdots      \n0 0 0 0 0 0 0 1 1 0 0 0 1\n\n1 0 0 1 0 0 0 0 0 1 0 0 0\n      \\vdots      \n0 0 0 0 0 1 0 0 1 0 0 0 1",
      tags: ["Non-Dual CSS", "13 Qubits", "Distance 3"],
    },
    {
      name: "[[16, 2, 4]] Toric Code",
      url: "?pcm=gf2&type=nondual-css&hx=1+1+0+0+1+1+0+0+0+0+0+0+0+0+0+0%0A0+0+1+1+0+0+1+1+0+0+0+0+0+0+0+0%0A0+0+0+0+0+1+1+0+0+1+1+0+0+0+0+0%0A0+0+0+0+1+0+0+1+1+0+0+1+0+0+0+0%0A0+0+0+0+0+0+0+0+1+1+0+0+1+1+0+0%0A0+0+0+0+0+0+0+0+0+0+1+1+0+0+1+1%0A0+1+1+0+0+0+0+0+0+0+0+0+0+1+1+0&hz=0+1+1+0+0+1+1+0+0+0+0+0+0+0+0+0%0A1+0+0+1+1+0+0+1+0+0+0+0+0+0+0+0%0A0+0+0+0+1+1+0+0+1+1+0+0+0+0+0+0%0A0+0+0+0+0+0+1+1+0+0+1+1+0+0+0+0%0A0+0+0+0+0+0+0+0+0+1+1+0+0+1+1+0%0A0+0+0+0+0+0+0+0+1+0+0+1+1+0+0+1%0A1+1+0+0+0+0+0+0+0+0+0+0+1+1+0+0",
      desc: () => "A topological stabilizer code defined on a 4×4 square lattice with periodic boundary conditions (a 2-torus). It encodes 2 logical qubits into 16 physical qubits with code distance 4 using weight-4 star and plaquette check operators.",
      preview: "1 1 0 0 1 1 0 0 0 0 0 0 0 0 0 0\n       \\vdots       \n0 1 1 0 0 0 0 0 0 0 0 0 0 1 1 0\n\n0 1 1 0 0 1 1 0 0 0 0 0 0 0 0 0\n       \\vdots       \n1 1 0 0 0 0 0 0 0 0 0 0 1 1 0 0",
      tags: ["Non-Dual CSS", "16 Qubits", "Distance 4"],
    },
    {
      name: "[[5, 1, 3]] Quaternary Hamming Code",
      url: "?pcm=gf4&type=custom&h=1+w2+w2+1+0%0Aw2+w2+1+0+1%0Aw+1+1+w+0%0A1+1+w+0+w",
      desc: () => `A quantum error-correcting code derived from a classical quaternary [5, 3] Hamming code. Its stabilizer matrix is constructed by stacking the classical parity-check matrix ${GateMath.toHTML("\\mathbf{H}_C")} with its scalar multiple ${GateMath.toHTML("\\omega \\mathbf{H}_C")}.`,
      preview: "1 w2 w2 1 0\nw2 w2 1 0 1\n\nw 1 1 w 0\n1 1 w 0 w",
      tags: ["Custom", "5 Qubits", "Distance 3"],
    },
    {
      name: "[[10, 2, 3]] Expanded Quantum Code",
      url: "?pcm=gf4&type=custom&h=1+w2+w2+1+0+0+0+0+0+0%0Aw2+w2+1+0+0+0+0+0+1+0%0Aw+1+1+w+0+0+0+0+0+0%0A1+1+w+0+0+0+0+0+w+0%0A0+0+0+0+1+1+w2+w2+0+0%0A0+0+0+0+0+w2+w2+1+0+1%0A0+0+0+0+w+w+1+1+0+0%0A0+0+0+0+0+1+1+w+0+w",
      desc: () => `An expanded code built upon the [[5, 1, 3]] quaternary Hamming code. It uses a block-diagonal expansion structurally formulated as ${GateMath.toHTML("[\\mathbf{H}_Q\\ \\mathbf{0};\\ \\mathbf{0}\\ \\mathbf{H}_Q]")}, which increases logical capacity while guaranteeing orthogonality.`,
      preview: "\\mathbf{H}_Q\\ \\mathbf{0}\n\\mathbf{0} \\mathbf{H}_Q",
      tags: ["Custom", "10 Qubits", "Distance 3"],
    }
  ];

  const QLDPC_EXAMPLES = [
    {
      name: "[[13, 1, 3]] Surface Code",
      url: "?qldpc=hgp&h1=1+1+0%0A0+1+1&h2=1+1+0%0A0+1+1",
      desc: () => "The planar surface code constructed via the Tillich–Zémor hypergraph product of two classical [3, 1, 3] open repetition codes. Every X- and Z-stabilizer acts strictly on nearest neighbors of the 2D square lattice.",
      preview: "1 1 0\n0 1 1\n\n1 1 0\n0 1 1",
      tags: ["Hypergraph Product", "13 Qubits", "Distance 3"],
    },
    {
      name: "[[18, 2, 3]] Toric Code",
      url: "?qldpc=hgp&h1=1+1+0%0A0+1+1%0A1+0+1&h2=1+1+0%0A0+1+1%0A1+0+1",
      desc: () => "Kitaev's toric code obtained as the hypergraph product of two cyclic 3-bit ring codes. Periodic boundaries encode 2 logical qubits with weight-4 local checks and zero long-range couplers.",
      preview: "1 1 0\n0 1 1\n1 0 1\n\n1 1 0\n0 1 1\n1 0 1",
      tags: ["Hypergraph Product", "18 Qubits", "Distance 3"],
    },
    {
      name: "[[32, 2, 4]] Toric Code",
      url: "?qldpc=hgp&h1=1+1+0+0%0A0+1+1+0%0A0+0+1+1%0A1+0+0+1&h2=1+1+0+0%0A0+1+1+0%0A0+0+1+1%0A1+0+0+1",
      desc: () => "Distance-4 Kitaev toric code formed from the hypergraph product of two 4-bit cyclic ring codes on a 4×4 periodic lattice. Detects all weight-3 errors with strictly local weight-4 star and plaquette checks.",
      preview: "1 1 0 0\n0 1 1 0\n0 0 1 1\n1 0 0 1",
      tags: ["Hypergraph Product", "32 Qubits", "Distance 4"],
    },
    {
      name: "[[41, 1, 5]] Surface Code",
      url: "?qldpc=hgp&h1=1+1+0+0+0%0A0+1+1+0+0%0A0+0+1+1+0%0A0+0+0+1+1&h2=1+1+0+0+0%0A0+1+1+0+0%0A0+0+1+1+0%0A0+0+0+1+1",
      desc: () => "Unrotated distance-5 planar surface code built from two [5, 1, 5] repetition chains. Corrects any two-qubit error (t = 2) using local weight-3 boundary and weight-4 bulk checks.",
      preview: "1 1 0 0 0\n0 1 1 0 0\n0 0 1 1 0\n0 0 0 1 1",
      tags: ["Hypergraph Product", "41 Qubits", "Distance 5"],
    },
    {
      name: "[[27, 4, 3]] Hamming × Rep Code",
      url: "?qldpc=hgp&h1=1+0+0+1+0+1+1%0A0+1+0+1+1+0+1%0A0+0+1+0+1+1+1&h2=1+1+0%0A0+1+1",
      desc: () => "An asymmetric hypergraph product combining the classical [7, 4, 3] Hamming code with the [3, 1, 3] repetition code. Encodes 4 logical qubits in 27 physical qubits at a 14.8% encoding rate with sparse checks.",
      preview: "1 0 0 1 0 1 1\n0 1 0 1 1 0 1\n0 0 1 0 1 1 1\n\n  1 1 0  \n  0 1 1  ",
      tags: ["Hypergraph Product", "27 Qubits", "Distance 3"],
    },
    {
      name: "[[58, 16, 3]] Hamming × Hamming Code",
      url: "?qldpc=hgp&h1=1+0+0+1+0+1+1%0A0+1+0+1+1+0+1%0A0+0+1+0+1+1+1&h2=1+0+0+1+0+1+1%0A0+1+0+1+1+0+1%0A0+0+1+0+1+1+1",
      desc: () => "Tillich and Zémor's classic product of two [7, 4, 3] Hamming codes yielding 16 logical qubits in 58 physical qubits (27.6% rate). Demonstrates how non-local hypergraph products break the 2D surface-code rate ceiling.",
      preview: "1 0 0 1 0 1 1\n0 1 0 1 1 0 1\n0 0 1 0 1 1 1\n\n1 0 0 1 0 1 1\n0 1 0 1 1 0 1\n0 0 1 0 1 1 1",
      tags: ["Hypergraph Product", "58 Qubits", "Distance 3"],
    },
    {
      name: "[[80, 16, 4]] Extended Hamming HGP Code",
      url: "?qldpc=hgp&h1=1+1+1+1+1+1+1+1%0A0+0+0+0+1+1+1+1%0A0+0+1+1+0+0+1+1%0A0+1+0+1+0+1+0+1&h2=1+1+1+1+1+1+1+1%0A0+0+0+0+1+1+1+1%0A0+0+1+1+0+0+1+1%0A0+1+0+1+0+1+0+1",
      desc: () => "Symmetric hypergraph product of two self-dual [8, 4, 4] extended Hamming codes. Upgrades the Hamming product to exact distance 4 across 16 logical qubits at a 20% encoding rate.",
      preview: "1 1 1 1 1 1 1 1\n0 0 0 0 1 1 1 1\n0 0 1 1 0 0 1 1\n0 1 0 1 0 1 0 1",
      tags: ["Hypergraph Product", "80 Qubits", "Distance 4"],
    },
    {
      name: "[[18, 4, 4]] Bivariate Bicycle Code",
      url: "?qldpc=bb&l=3&m=3&a=1+%2B+x+%2B+y%5E2&b=1+%2B+y+%2B+x%5E2",
      desc: () => "A compact weight-6 Bivariate Bicycle code over a 3×3 torus encoding 4 logical qubits with distance 4. Ideal for inspecting exact binary matrices, Lemma 4 toric couplers, and Min-Sum BP decoding.",
      preview: "\\ell=3,\\;m=3\n\nA=1+x+y^2\nB=1+y+x^2",
      tags: ["Bivariate Bicycle", "18 Qubits", "Distance 4"],
    },
    {
      name: "[[36, 4, 6]] Bivariate Bicycle Code",
      url: "?qldpc=bb&l=6&m=3&a=x*y+%2B+y+%2B+y%5E2&b=x%5E5*y%5E2+%2B+x+%2B+x%5E2",
      desc: () => "A 36-qubit weight-6 Bivariate Bicycle code on a 6×3 cyclic lattice achieving exact distance 6 across 4 logical qubits — encoding 4× more logical qubits at higher distance than the 41-qubit planar surface code.",
      preview: "\\ell=6,\\;m=3\n\nA=xy+y+y^2\nB=x^5y^2+x+x^2",
      tags: ["Bivariate Bicycle", "36 Qubits", "Distance 6"],
    },
    {
      name: "[[54, 8, 6]] Bivariate Bicycle Code",
      url: "?qldpc=bb&l=9&m=3&a=1+%2B+y+%2B+x%5E3*y%5E2&b=1+%2B+x+%2B+x%5E2",
      desc: () => "Medium-scale weight-6 Bivariate Bicycle code over a 9×3 cyclic group encoding 8 logical qubits with exact distance 6 and a full Lemma 4 toric layout (4 local + 2 long-range couplers per check).",
      preview: "\\ell=9,\\;m=3\n\nA=1+y+x^3y^2\nB=1+x+x^2",
      tags: ["Bivariate Bicycle", "54 Qubits", "Distance 6"],
    },
    {
      name: "[[72, 12, 6]] Bivariate Bicycle Code",
      url: "?qldpc=bb&l=6&m=6&a=x%5E3+%2B+y+%2B+y%5E2&b=y%5E3+%2B+x+%2B+x%5E2",
      desc: () => "Weight-6 Bivariate Bicycle code from Bravyi et al. (2024) encoding 12 logical qubits with exact distance 6 on 72 data qubits. Each check uses 4 local torus couplers and 2 long-range couplers.",
      preview: "\\ell=6,\\;m=6\n\nA=x^3+y+y^2\nB=y^3+x+x^2",
      tags: ["Bivariate Bicycle", "72 Qubits", "Distance 6"],
    },
    {
      name: "[[90, 8, 10]] Bivariate Bicycle Code",
      url: "?qldpc=bb&l=15&m=3&a=x%5E9+%2B+y+%2B+y%5E2&b=1+%2B+x%5E2+%2B+x%5E7",
      desc: () => "High-distance weight-6 Bivariate Bicycle code from Bravyi et al. (2024) achieving distance 10 across 8 logical qubits using only 90 physical data qubits — far lower overhead than equivalent surface-code patches.",
      preview: "\\ell=15,\\;m=3\n\nA=x^9+y+y^2\nB=1+x^2+x^7",
      tags: ["Bivariate Bicycle", "90 Qubits", "Distance 10"],
    },
    {
      name: "[[108, 8, 10]] Bivariate Bicycle Code",
      url: "?qldpc=bb&l=9&m=6&a=x%5E3+%2B+y+%2B+y%5E2&b=y%5E3+%2B+x+%2B+x%5E2",
      desc: () => "Symmetric polynomial Bivariate Bicycle code on a 9×6 cyclic grid encoding 8 logical qubits with distance 10. Shares the Gross Code polynomial structure with constant weight-6 checks.",
      preview: "\\ell=9,\\;m=6\n\nA=x^3+y+y^2\nB=y^3+x+x^2",
      tags: ["Bivariate Bicycle", "108 Qubits", "Distance 10"],
    },
    {
      name: "[[144, 12, 12]] Gross Code",
      url: "?qldpc=bb&l=12&m=6&a=x%5E3+%2B+y+%2B+y%5E2&b=y%5E3+%2B+x+%2B+x%5E2",
      desc: () => "IBM's flagship Gross Code (Bravyi et al., Nature 2024): encodes 12 logical qubits at distance 12 in 144 data qubits (~10× lower overhead than surface codes) using weight-6 checks and depth-7 CNOT schedules.",
      preview: "\\ell=12,\\;m=6\n\nA=x^3+y+y^2\nB=y^3+x+x^2",
      tags: ["Bivariate Bicycle", "144 Qubits", "Distance 12"],
    },
    {
      name: "[[7, 1, 3]] Steane Code",
      url: "?qldpc=custom&hx=1+0+0+1+0+1+1%0A0+1+0+1+1+0+1%0A0+0+1+0+1+1+1&hz=1+0+0+1+0+1+1%0A0+1+0+1+1+0+1%0A0+0+1+0+1+1+1",
      desc: () => `Self-dual CSS code entered from the classical [7, 4, 3] Hamming parity-check matrix (${GateMath.toHTML("H_X = H_Z")}). A compact Custom CSS baseline for comparing sparse Bit-Flip and Min-Sum BP decoding against lookup tables.`,
      preview: "1 0 0 1 0 1 1\n0 1 0 1 1 0 1\n0 0 1 0 1 1 1",
      tags: ["Custom CSS", "7 Qubits", "Distance 3"],
    },
    {
      name: "[[9, 1, 3]] Shor Code",
      url: "?qldpc=custom&hx=1+1+1+1+1+1+0+0+0%0A0+0+0+1+1+1+1+1+1&hz=1+1+0+0+0+0+0+0+0%0A0+1+1+0+0+0+0+0+0%0A0+0+0+1+1+0+0+0+0%0A0+0+0+0+1+1+0+0+0%0A0+0+0+0+0+0+1+1+0%0A0+0+0+0+0+0+0+1+1",
      desc: () => `Peter Shor's 9-qubit degenerate CSS code specified directly via custom ${GateMath.toHTML("H_X")} and ${GateMath.toHTML("H_Z")} matrices. Useful for observing degenerate syndromes and stabilizer-equivalent recovery (${GateMath.toHTML("E\\hat{E} \\in \\mathcal{S}")}) in the decoder.`,
      preview: "1 1 1 1 1 1 0 0 0\n0 0 0 1 1 1 1 1 1\n\n1 1 0 0 0 0 0 0 0\n    \\vdots    \n0 0 0 0 0 0 0 1 1",
      tags: ["Custom CSS", "9 Qubits", "Distance 3"],
    },
    {
      name: "[[9, 1, 3]] Rotated Surface Code",
      url: "?qldpc=custom&hx=0+1+0+0+0+0+0+1+0%0A0+0+0+1+1+0+0+0+0%0A0+0+1+0+0+1+1+1+0%0A1+0+0+1+0+1+0+0+1&hz=1+0+0+0+0+0+0+0+1%0A0+0+1+0+0+0+1+0+0%0A0+0+0+1+1+1+1+0+0%0A0+1+0+0+0+1+0+1+1",
      desc: () => "Distance-3 planar surface code rotated by 45° on a 3×3 qubit grid. Reduces the physical qubit count from 13 (unrotated HGP) down to 9 using weight-2 boundary and weight-4 bulk checks.",
      preview: "0 1 0 0 0 0 0 1 0\n    \\vdots    \n1 0 0 1 0 1 0 0 1\n\n1 0 0 0 0 0 0 0 1\n    \\vdots    \n0 1 0 0 0 1 0 1 1",
      tags: ["Custom CSS", "9 Qubits", "Distance 3"],
    },
    {
      name: "[[25, 1, 5]] Rotated Surface Code",
      url: "?qldpc=custom&hx=1+1+0+0+0+1+1+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0%0A0+0+1+1+0+0+0+1+1+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0%0A0+0+0+0+0+0+1+1+0+0+0+1+1+0+0+0+0+0+0+0+0+0+0+0+0%0A0+0+0+0+0+0+0+0+1+1+0+0+0+1+1+0+0+0+0+0+0+0+0+0+0%0A0+0+0+0+0+0+0+0+0+0+1+1+0+0+0+1+1+0+0+0+0+0+0+0+0%0A0+0+0+0+0+0+0+0+0+0+0+0+1+1+0+0+0+1+1+0+0+0+0+0+0%0A0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+1+1+0+0+0+1+1+0+0%0A0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+1+1+0+0+0+1+1%0A0+0+0+0+0+1+0+0+0+0+1+0+0+0+0+0+0+0+0+0+0+0+0+0+0%0A0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+1+0+0+0+0+1+0+0+0+0%0A0+0+0+0+1+0+0+0+0+1+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0%0A0+0+0+0+0+0+0+0+0+0+0+0+0+0+1+0+0+0+0+1+0+0+0+0+0&hz=0+1+1+0+0+0+1+1+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0%0A0+0+0+1+1+0+0+0+1+1+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0%0A0+0+0+0+0+1+1+0+0+0+1+1+0+0+0+0+0+0+0+0+0+0+0+0+0%0A0+0+0+0+0+0+0+1+1+0+0+0+1+1+0+0+0+0+0+0+0+0+0+0+0%0A0+0+0+0+0+0+0+0+0+0+0+1+1+0+0+0+1+1+0+0+0+0+0+0+0%0A0+0+0+0+0+0+0+0+0+0+0+0+0+1+1+0+0+0+1+1+0+0+0+0+0%0A0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+1+1+0+0+0+1+1+0+0+0%0A0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+1+1+0+0+0+1+1+0%0A1+1+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0%0A0+0+1+1+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0%0A0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+1+1+0+0%0A0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+0+1+1",
      desc: () => "Distance-5 rotated surface code on a 5×5 square lattice (12 X-checks and 12 Z-checks of weight 2 and 4). Compresses the 41-qubit unrotated HGP surface code down to 25 data qubits while correcting any 2-qubit error.",
      preview: "1 1 0 \\cdots 0\n  \\vdots  \n0 0 0 \\cdots 0\n\n0 1 1 \\cdots 0\n  \\vdots  \n0 0 0 \\cdots 1",
      tags: ["Custom CSS", "25 Qubits", "Distance 5"],
    },
    {
      name: "[[15, 1, 3]] Quantum Reed–Muller Code",
      url: "?qldpc=custom&hx=0+0+0+0+0+0+0+1+1+1+1+1+1+1+1%0A0+0+0+1+1+1+1+0+0+0+0+1+1+1+1%0A0+1+1+0+0+1+1+0+0+1+1+0+0+1+1%0A1+0+1+0+1+0+1+0+1+0+1+0+1+0+1&hz=1+1+0+1+0+0+1+0+0+0+0+0+0+0+0%0A1+1+0+0+0+0+0+1+0+0+1+0+0+0+0%0A1+0+0+1+0+0+0+1+0+0+0+0+1+0+0%0A0+1+0+1+0+0+0+1+0+0+0+0+0+1+0%0A0+1+1+1+1+0+0+0+0+0+0+0+0+0+0%0A1+0+1+1+0+1+0+0+0+0+0+0+0+0+0%0A0+1+1+0+0+0+0+1+1+0+0+0+0+0+0%0A1+0+1+0+0+0+0+1+0+1+0+0+0+0+0%0A1+1+1+1+0+0+0+1+0+0+0+1+0+0+0%0A0+0+1+1+0+0+0+1+0+0+0+0+0+0+1",
      desc: () => "Asymmetric 3D tetrahedral CSS code with 4 weight-8 X-checks and 10 weight-4 Z-checks. Celebrated in fault-tolerant quantum computing for supporting a transversal non-Clifford T gate.",
      preview: "0 0 0 0 0 0 0 1 1 1 1 1 1 1 1\n       \\vdots       \n1 0 1 0 1 0 1 0 1 0 1 0 1 0 1\n\n1 1 0 1 0 0 1 0 0 0 0 0 0 0 0\n       \\vdots       \n0 0 1 1 0 0 0 1 0 0 0 0 0 0 1",
      tags: ["Custom CSS", "15 Qubits", "Distance 3"],
    },
    {
      name: "[[16, 6, 4]] Tesseract Color Code",
      url: "?qldpc=custom&hx=1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1%0A0+1+0+1+0+1+0+1+0+1+0+1+0+1+0+1%0A0+0+1+1+0+0+1+1+0+0+1+1+0+0+1+1%0A0+0+0+0+1+1+1+1+0+0+0+0+1+1+1+1%0A0+0+0+0+0+0+0+0+1+1+1+1+1+1+1+1&hz=1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1%0A0+1+0+1+0+1+0+1+0+1+0+1+0+1+0+1%0A0+0+1+1+0+0+1+1+0+0+1+1+0+0+1+1%0A0+0+0+0+1+1+1+1+0+0+0+0+1+1+1+1%0A0+0+0+0+0+0+0+0+1+1+1+1+1+1+1+1",
      desc: () => "Self-dual 4D topological color code defined on the 16 vertices of a hypercube (tesseract). Encodes 6 logical qubits at exact distance 4 (37.5% encoding rate) using 5 X-checks and 5 Z-checks.",
      preview: "1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1\n0 1 0 1 0 1 0 1 0 1 0 1 0 1 0 1\n0 0 1 1 0 0 1 1 0 0 1 1 0 0 1 1\n0 0 0 0 1 1 1 1 0 0 0 0 1 1 1 1\n0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1",
      tags: ["Custom CSS", "16 Qubits", "Distance 4"],
    },
  ];

  // Format a whitespace-delimited matrix preview string as KaTeX HTML.
  function renderMatrixPreview(preview) {
    let tex = preview.replace(/w2/g, "\\omega^2").replace(/w/g, "\\omega");
    tex = tex.replace(/ /g, " & ");
    tex = tex.replace(/\n\n/g, " \\\\[0.8em] ");
    tex = tex.replace(/\n/g, " \\\\ ");
    return `<div class="example-matrix-preview">${GateMath.toHTML(`\\begin{matrix} ${tex} \\end{matrix}`)}</div>`;
  }

  // Render the visual header preview for a circuit, QECC, or qLDPC example card.
  function renderExampleVisual(ex) {
    if (activeTab === "circuit") {
      return `
        <div class="example-circuit-preview">
          ${Array.from(
            { length: Math.min(ex.qubits, 3) },
            (_, q) => `
            <div class="example-wire">
              <span class="example-qubit-label">${GateMath.toHTML("|0\\rangle")}</span>
              <div class="example-wire-line">
                ${(ex.preview[q] || [])
                  .map((g, col) => {
                    if (g === "") {
                      return "<div class=\"example-gate example-empty\"></div>";
                    }

                    // Vertical line logic for multi-qubit gates
                    let lineHtml = "";
                    const multiGates = ["●", "○", "CX", "CP", "SWAP"];
                    if (multiGates.includes(g)) {
                      let minRow = q;
                      let maxRow = q;
                      for (let r = 0; r < ex.qubits; r++) {
                        const cell = ex.preview[r] ? ex.preview[r][col] : null;
                        if (multiGates.includes(cell)) {
                          if (r < minRow) minRow = r;
                          if (r > maxRow) maxRow = r;
                        }
                      }
                      // Only draw the line from the top-most involved qubit in this column
                      if (q === minRow && maxRow > minRow) {
                        const steps = maxRow - minRow;
                        lineHtml = `<div class="example-connector-line" style="--steps: ${steps};"></div>`;
                      }
                    }

                    if (g === "●" || g === "○") {
                      return `<div class="example-control-dot${g === "○" ? " open" : ""}">${lineHtml}</div>`;
                    }

                    let gateTex = g;
                    if (g === "Rx") gateTex = "R_x";
                    else if (g === "Ry") gateTex = "R_y";
                    else if (g === "Rz") gateTex = "R_z";
                    else if (g === "CP") gateTex = "P";

                    if (g === "CX") {
                      return `<div class="example-gate example-empty example-gate-relative"><div class="example-target-symbol"></div>${lineHtml}</div>`;
                    }
                    if (g === "SWAP") {
                      return `<div class="example-gate example-empty example-gate-relative"><div class="example-swap-symbol">${Icons.swap}</div>${lineHtml}</div>`;
                    }
                    if (g === "M") {
                      return `<div class="example-gate">${GateMath.toHTML("\\mathcal{M}")}${lineHtml}</div>`;
                    }
                    if (g === "H") {
                      return `<div class="example-gate">${GateMath.toHTML("\\mathcal{H}")}${lineHtml}</div>`;
                    }

                    return `<div class="example-gate">${GateMath.toHTML(`\\mathbf{${gateTex}}`)}${lineHtml}</div>`;
                  })
                  .join("")}
              </div>
            </div>
          `,
          ).join("")}
        </div>`;
    }

    return renderMatrixPreview(ex.preview);
  }

  // Render the Examples page with Circuit, QECC, and qLDPC tabs.
  function render(container) {
    const listToRender =
      activeTab === "circuit"
        ? CIRCUIT_EXAMPLES
        : activeTab === "qecc"
          ? QECC_EXAMPLES
          : QLDPC_EXAMPLES;

    container.innerHTML = `
      <section class="section">
        <h2 class="section-title">Examples</h2>
        <p class="section-desc">Pre-built quantum circuits, QECC matrices, and qLDPC codes you can load into the simulators and experiment with.</p>

        <div class="examples-tabs">
          <button class="examples-tab-btn ${activeTab === "circuit" ? "active" : ""}" data-tab="circuit">Circuit Example</button>
          <button class="examples-tab-btn ${activeTab === "qecc" ? "active" : ""}" data-tab="qecc">QECC Example</button>
          <button class="examples-tab-btn ${activeTab === "qldpc" ? "active" : ""}" data-tab="qldpc">qLDPC Example</button>
        </div>

        <div class="ui-grid">
          ${listToRender.map(
            (ex) => `
            <div class="ui-card interactive example-card-container">
              <div class="example-card-visual">
                ${renderExampleVisual(ex)}
              </div>
              <div class="example-card-body">
                <h3>${ex.name}</h3>
                <p>${typeof ex.desc === "function" ? ex.desc() : ex.desc}</p>
                ${ex.tip ? `<div class="example-tip"><strong>Tip:</strong> ${typeof ex.tip === "function" ? ex.tip() : ex.tip}</div>` : ""}
                <div class="example-card-meta">
                  ${ex.tags.map((t) => `<span class="example-meta-tag">${t}</span>`).join("")}
                </div>
                <div class="example-card-actions">
                  <button class="btn btn-primary btn-sm example-card-btn" data-url="${ex.url}">
                    Load in Simulator
                    ${Icons.arrowRight}
                  </button>
                </div>
              </div>
            </div>
          `,
          ).join("")}
          ${activeTab === "circuit" ? `
          <div class="ui-card interactive example-card-container saved-circuits-card">
              <div class="example-card-visual">
                <!-- Blank preview area -->
              </div>
              <div class="example-card-body">
                <h3>My Saved Circuits</h3>
                <p>Access your personally built quantum algorithms saved from the Circuit Builder.</p>
                <div class="example-card-meta">
                  <span class="example-meta-tag">Personal</span>
                </div>
                <div class="example-card-actions">
                  <button class="btn btn-primary btn-sm saved-circuits-btn" id="btn-open-saved-modal">
                    View Saved Circuits
                    <span class="saved-circuits-count" id="saved-circuits-count"></span>
                    ${Icons.arrowRight}
                  </button>
                </div>
              </div>
            </div>
          ` : ""}
        </div>
      </section>

      <footer class="site-footer">
        <p>© 2026 Quantum Labs by <a href="https://moefqy.com" target="_blank">moefqy.com</a>. All rights reserved.</p>
      </footer>

      <!-- Saved Circuits Modal -->
      <div class="modal-overlay" id="saved-circuits-modal">
        <div class="modal-container saved-circuits-modal-container">
          <div class="modal-header">
            <div class="modal-title">
              <div class="modal-icon">
                ${Icons.save}
              </div>
              <h2>My Saved Circuits</h2>
            </div>
            <button class="modal-close" id="btn-close-saved-modal" title="Close (Escape)">
              ${Icons.close}
            </button>
          </div>
          <div class="modal-body saved-circuits-modal-body" id="saved-circuits-list">
          </div>
        </div>
      </div>
    `;

    // Update saved count badge
    const updateSavedCount = () => {
      const saved = JSON.parse(
        localStorage.getItem("ql_saved_circuits") || "[]",
      );
      const badge = container.querySelector("#saved-circuits-count");
      if (badge) {
        badge.textContent = saved.length > 0 ? `(${saved.length})` : "";
      }
    };
    updateSavedCount();

    // Modal open/close
    const modal = container.querySelector("#saved-circuits-modal");
    const openBtn = container.querySelector("#btn-open-saved-modal");
    const closeBtn = container.querySelector("#btn-close-saved-modal");

    const handleKeydown = (e) => {
      if (e.key === "Escape") {
        closeModal();
      }
    };

    const openModal = () => {
      renderSavedList();
      modal.classList.add("open");
      document.addEventListener("keydown", handleKeydown);
      requestAnimationFrame(() => modal.classList.remove("entering"));
    };

    const closeModal = () => {
      modal.classList.remove("open");
      document.removeEventListener("keydown", handleKeydown);
    };

    openBtn?.addEventListener("click", openModal);
    closeBtn?.addEventListener("click", closeModal);
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });

    const escapeHtml = (str) =>
      String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    // Render saved circuits list inside modal
    const renderSavedList = () => {
      const list = container.querySelector("#saved-circuits-list");
      const saved = JSON.parse(
        localStorage.getItem("ql_saved_circuits") || "[]",
      );

      if (saved.length === 0) {
        list.innerHTML = `
          <div class="saved-circuits-empty">
            <p>No saved circuits yet.</p>
            <p class="saved-circuits-empty-subtitle">Build a circuit and click the Save button in the Circuit Builder!</p>
          </div>
        `;
        return;
      }

      list.innerHTML = saved
        .map(
          (circuit, index) => `
        <div class="saved-circuit-row" data-index="${index}">
          <span class="saved-circuit-name">${escapeHtml(circuit.name)}</span>
          <div class="saved-circuit-actions">
            <button class="saved-circuit-action-link load btn-load-saved" data-index="${index}" title="Load into Simulator">${Icons.arrowRight}</button>
            <button class="saved-circuit-action-link copy btn-rename-saved" data-index="${index}" title="Rename this circuit">${Icons.edit}</button>
            <button class="saved-circuit-action-link copy btn-copy-saved" data-url="${escapeHtml(circuit.url)}" title="Copy shareable link">${Icons.link}</button>
            <button class="saved-circuit-action-link delete btn-delete-saved" data-index="${index}" title="Delete this circuit">${Icons.trash}</button>
          </div>
        </div>
      `,
        )
        .join("");

      // Load button
      list.querySelectorAll(".btn-load-saved").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = parseInt(btn.dataset.index, 10);
          const saved = JSON.parse(
            localStorage.getItem("ql_saved_circuits") || "[]",
          );
          const circuit = saved[idx];
          if (!circuit) {
            return;
          }
          const query = circuit.url.startsWith("?")
            ? circuit.url
            : `?${circuit.url}`;
          closeModal();
          restoreFromUrl(query);
        });
      });

      // Copy Link button
      list.querySelectorAll(".btn-copy-saved").forEach((btn) => {
        btn.addEventListener("click", () => {
          const url = `${window.location.origin}/simulator?${btn.dataset.url}`;
          UI.copyToClipboard(url)
            .then(() => {
              const orig = btn.innerHTML;
              btn.innerHTML = "<span>Copied</span>";
              setTimeout(() => {
                btn.innerHTML = orig;
              }, 2000);
            })
            .catch(() => {});
        });
      });

      // Rename button
      list.querySelectorAll(".btn-rename-saved").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = parseInt(btn.dataset.index, 10);
          const saved = JSON.parse(
            localStorage.getItem("ql_saved_circuits") || "[]",
          );
          const circuit = saved[idx];
          if (!circuit) {
            return;
          }
          const newName = prompt("Rename circuit:", circuit.name);
          if (newName && newName.trim() !== "") {
            saved[idx].name = newName.trim();
            localStorage.setItem("ql_saved_circuits", JSON.stringify(saved));
            renderSavedList();
          }
        });
      });

      // Delete button
      list.querySelectorAll(".btn-delete-saved").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = parseInt(btn.dataset.index, 10);
          const saved = JSON.parse(
            localStorage.getItem("ql_saved_circuits") || "[]",
          );
          saved.splice(idx, 1);
          localStorage.setItem("ql_saved_circuits", JSON.stringify(saved));
          updateSavedCount();
          renderSavedList();
        });
      });
    };

    // Bind built-in example load buttons
    container.querySelectorAll(".example-card-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const url = btn.dataset.url;
        restoreFromUrl(url);
      });
    });

    // Bind tab switchers
    container.querySelectorAll(".examples-tab-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const newTab = e.currentTarget.dataset.tab;
        if (newTab !== activeTab) {
          activeTab = newTab;
          render(container);
        }
      });
    });
  }

  return { render };
})();
