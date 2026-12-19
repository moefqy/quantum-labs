// QUANTUM LABS — QECC Qiskit Exporter
// Generates Qiskit Python code for QECC encoding and syndrome extraction.

function formatMatrix(mat) {
  if (!mat || mat.length === 0) return "    []";
  return mat.map(row => "    [" + row.join(",") + "]").join(",\n");
}

export function exportQeccQiskit(qeccData) {
  const { n, k, r, r_sf, Hx, Hz, permHx, permHz, isPermuted, colPerm, xBar, zBar, xBarSt, zBarSt } = qeccData;
  const activeXBar = (isPermuted && xBarSt) ? xBarSt : xBar;
  const activeZBar = (isPermuted && zBarSt) ? zBarSt : zBar;
  const activeR = r_sf !== undefined ? r_sf : r;

  const lines = [
    "# import libraries",
    "from qiskit import QuantumCircuit, QuantumRegister, ClassicalRegister, transpile",
    "from qiskit_aer import AerSimulator",
    "import sympy as sp",
    "",
    "# circuit generator",
    "def circuit_gen(n, m):",
    "    qr = QuantumRegister(n, 'q')",
    "    cr = ClassicalRegister(n, 'c')",
    "    if m == 0:",
    "        return QuantumCircuit(qr, cr)",
    "    sr = QuantumRegister(m, 'syndrome')",
    "    crs = ClassicalRegister(m, 'cs')",
    "    return QuantumCircuit(qr, cr, sr, crs)",
    "",
    "# stabilizer generator",
    "def stabilizer_gen(n, H, circuit):",
    "    m = H.rows",
    "    if m == 0:",
    "        return circuit",
    "    Hx = H[:, :H.shape[1] // 2]",
    "    Hz = H[:, H.shape[1] // 2:]",
    "    circuit.h(range(n, n + m))",
    "    for i in range(m):",
    "        for j in range(n):",
    "            if Hx[i, j] == 1 and Hz[i, j] == 1:",
    "                circuit.cy(n + i, j)",
    "            elif Hx[i, j] == 1 and Hz[i, j] == 0:",
    "                circuit.cx(n + i, j)",
    "            elif Hx[i, j] == 0 and Hz[i, j] == 1:",
    "                circuit.cz(n + i, j)",
    "        circuit.barrier()",
    "    circuit.h(range(n, n + m))",
    "    return circuit",
    "",
    "# encoder generator",
    "def encoder_gen(n, k, r, X_bar, H, signs, circuit):",
    "    Hx = H[:, :H.shape[1] // 2]",
    "    Hz = H[:, H.shape[1] // 2:]",
    "    for i in range(n - k):",
    "        if signs[i]:",
    "            circuit.x(i)",
    "    for i in range(k):",
    "        for j in range(r, n - k):",
    "            if X_bar[i, j]:",
    "                circuit.cx(n - k + i, j)",
    "    circuit.barrier()",
    "    for i in range(r):",
    "        circuit.h(i)",
    "        if Hx[i, i] and Hz[i, i]:",
    "            circuit.s(i)",
    "        for j in range(n):",
    "            if j == i or (i < j < r):",
    "                continue",
    "            elif Hx[i, j] and Hz[i, j]:",
    "                circuit.cy(i, j)",
    "            elif Hx[i, j]:",
    "                circuit.cx(i, j)",
    "            elif Hz[i, j]:",
    "                circuit.cz(i, j)",
    "        circuit.barrier()",
    "    return circuit",
    "",
    "# mod-4 phase exponent of multiplying two Hermitian Pauli rows",
    "def pauli_mul_phase(row_a, row_b, n):",
    "    phase = 0",
    "    for q in range(n):",
    "        ax, az = int(row_a[q]) & 1, int(row_a[n + q]) & 1",
    "        bx, bz = int(row_b[q]) & 1, int(row_b[n + q]) & 1",
    "        if (ax, az) == (0, 0) or (bx, bz) == (0, 0) or (ax, az) == (bx, bz):",
    "            continue",
    "        if (ax, az, bx, bz) in ((1, 0, 1, 1), (1, 1, 0, 1), (0, 1, 1, 0)):",
    "            phase = (phase + 1) & 3",
    "        else:",
    "            phase = (phase + 3) & 3",
    "    return phase",
    "",
    "# compute standard form (two-phase signed GF(2) gauss-jordan elimination on H)",
    "def gauss_jordan(H):",
    "    M = H.applyfunc(lambda x: int(x) % 2)",
    "    m, n, p = M.rows, M.cols // 2, 0",
    "    signs = [0] * m",
    "    for phase in (0, 1):",
    "        cols = range(n) if phase == 0 else range(n + p, 2 * n)",
    "        for col in cols:",
    "            piv = next((r for r in range(p, m) if M[r, col] % 2), None)",
    "            if piv is None:",
    "                continue",
    "            if piv != p:",
    "                M.row_swap(p, piv)",
    "                signs[p], signs[piv] = signs[piv], signs[p]",
    "            for r in range(m):",
    "                if r != p and M[r, col] % 2:",
    "                    ph = pauli_mul_phase(M[r, :], M[p, :], n)",
    "                    signs[r] ^= signs[p] ^ (1 if ph == 2 else 0)",
    "                    M[r, :] = (M[r, :] + M[p, :]).applyfunc(lambda x: x % 2)",
    "            p += 1",
    "    return M, signs",
    "",
    "# define parameters",
    `N = ${n}`,
    `K = ${k}`,
    `r = ${activeR}`,
    "",
  ];

  if (isPermuted) {
    // Commented out original PCM
    lines.push("# define PCM");
    lines.push("# define Hx");
    lines.push("# Hx = sp.Matrix([");
    Hx.forEach((row, i) => {
      const comma = i < Hx.length - 1 ? "," : "";
      lines.push(`#     [${row.join(",")}]${comma}`);
    });
    lines.push("# ], dtype=int)");
    lines.push("#");
    lines.push("# define Hz");
    lines.push("# Hz = sp.Matrix([");
    Hz.forEach((row, i) => {
      const comma = i < Hz.length - 1 ? "," : "";
      lines.push(`#     [${row.join(",")}]${comma}`);
    });
    lines.push("# ], dtype=int)");
    lines.push("");
    lines.push("# note: the original PCM cannot be reduced to standard form without column swaps.");
    lines.push("# a permuted PCM is defined below to enable standard-form gaussian elimination.");
    if (colPerm && colPerm.length) {
      lines.push(`col_perm = [${colPerm.join(", ")}]`);
    } else {
      lines.push("col_perm = list(range(N))");
    }
    lines.push("");
    lines.push("# define PCM");
    lines.push("# define Hx");
    lines.push("Hx = sp.Matrix([");
    lines.push(formatMatrix(permHx || Hx));
    lines.push("], dtype=int)");
    lines.push("");
    lines.push("# define Hz");
    lines.push("Hz = sp.Matrix([");
    lines.push(formatMatrix(permHz || Hz));
    lines.push("], dtype=int)");
  } else {
    lines.push("col_perm = list(range(N))");
    lines.push("");
    lines.push("# define PCM");
    lines.push("# define Hx");
    lines.push("Hx = sp.Matrix([");
    lines.push(formatMatrix(Hx));
    lines.push("], dtype=int)");
    lines.push("");
    lines.push("# define Hz");
    lines.push("Hz = sp.Matrix([");
    lines.push(formatMatrix(Hz));
    lines.push("], dtype=int)");
  }

  lines.push(
    "",
    "# define H",
    "H = Hx.row_join(Hz)",
    "",
    "# calculate SIP",
    "SIP = (Hx * Hz.transpose() + Hz * Hx.transpose()) % 2",
    "",
    "# perform gauss jordan elimination on H",
    "H_gauss_jordan, H_signs = gauss_jordan(H)",
    "m_stabs = H.rows",
    "",
    "# define logical operator X",
    "X_bar = sp.Matrix([",
    formatMatrix(activeXBar),
    "], dtype=int)",
    "",
    "# define logical operator Z",
    "Z_bar = sp.Matrix([",
    formatMatrix(activeZBar),
    "], dtype=int)",
    "",
    "# define the Pauli list",
    "pauli_list = [('I', -1)]",
    "for pauli in ['X', 'Y', 'Z']:",
    "    for i in range(N):",
    "        pauli_list.append((pauli, i))",
    "",
    "# define dummy list",
    "syndrome_result = []",
    "",
    "simulator = AerSimulator()",
    "",
    "# iterate over the Pauli list and apply the corresponding gates",
    "for pauli, qubit in pauli_list:",
    "    circuit = circuit_gen(N, m_stabs)",
    "    circuit = encoder_gen(N, K, r, X_bar, H_gauss_jordan, H_signs, circuit)",
    "    ",
    "    # map physical qubit to circuit qubit",
    "    target_qubit = col_perm.index(qubit) if qubit != -1 else -1",
    "    ",
    "    if pauli == 'X':",
    "        circuit.x(target_qubit)",
    "    elif pauli == 'Y':",
    "        circuit.y(target_qubit)",
    "    elif pauli == 'Z':",
    "        circuit.z(target_qubit)",
    "        ",
    "    circuit = stabilizer_gen(N, H, circuit)",
    "    if m_stabs > 0:",
    "        circuit.measure(range(N, N + m_stabs), range(N, N + m_stabs))",
    "        compiled_circuit = transpile(circuit, simulator)",
    "        job = simulator.run(compiled_circuit, shots=1)",
    "        result = job.result().get_counts()",
    "        # note: Qiskit returns bits in little-endian order (bit m_stabs-1 down to bit 0)",
    "        syndrome = list(result.keys())[0].split()[0][::-1]",
    "    else:",
    "        syndrome = ''",
    "    syndrome_result.append(syndrome)",
    "    ",
    "    pauli_str = ['I'] * N",
    "    if qubit != -1:",
    "        pauli_str[qubit] = pauli",
    "    pauli_str = ''.join(pauli_str)",
    "    print('Measured syndrome of ', pauli_str, ' are: ', {syndrome: 1})",
    "",
    "total_count = len(syndrome_result)",
    "unique_syndrome = set(syndrome_result)",
    "unique_count = len(unique_syndrome)",
    "",
    "print('----------------------------------------------------------')",
    "print('Unique syndrome is ', unique_count, ' out of ', total_count)"
  );

  return lines.join("\n");
}