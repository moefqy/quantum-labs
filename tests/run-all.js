// QUANTUM LABS — Test Suite Runner
// Executes all domain unit tests and reports aggregated results.
// Run with: node tests/run-all.js

import { runGatesTests } from "./gates.test.js";
import { runEngineTests } from "./engine.test.js";
import { runEntanglementTests } from "./entanglement.test.js";
import { runQECCTests } from "./qecc.test.js";
import { runQLDPCTests } from "./qldpc.test.js";
import { runExportTests } from "./export.test.js";

process.env.NODE_ENV = "test-runner";

console.log("╔══════════════════════════════════════════════════════════╗");
console.log("║         QUANTUM LABS — FULL TEST SUITE RUNNER            ║");
console.log("╚══════════════════════════════════════════════════════════╝");

const startTime = performance.now();

const gatesResult = runGatesTests();
const engineResult = runEngineTests();
const entanglementResult = runEntanglementTests();
const qeccResult = runQECCTests();
const qldpcResult = runQLDPCTests();
const exportResult = runExportTests();

const totalPassed =
  gatesResult.passed +
  engineResult.passed +
  entanglementResult.passed +
  qeccResult.passed +
  qldpcResult.passed +
  exportResult.passed;
const totalFailed =
  gatesResult.failed +
  engineResult.failed +
  entanglementResult.failed +
  qeccResult.failed +
  qldpcResult.failed +
  exportResult.failed;
const elapsedMs = (performance.now() - startTime).toFixed(2);

console.log("\n" + "█".repeat(60));
console.log(`  ALL SUITES FINISHED in ${elapsedMs}ms`);
console.log(`  Summary: ${totalPassed} passed, ${totalFailed} failed across 6 test suites`);
console.log("█".repeat(60) + "\n");

if (totalFailed > 0) {
  process.exit(1);
}
