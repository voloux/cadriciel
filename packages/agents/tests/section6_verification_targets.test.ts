import assert from "node:assert/strict";
import { resolve } from "node:path";
import { describe, it } from "node:test";

import { PlaneBoundaryAuditor, runAllVerificationSuites } from "../dist/index.js";

void describe("Section 6 Quantified Verification Targets and Architectural Boundary Audit", () => {
  void it("passes all 9 Section 6 acceptance gates (portability, latency/failover, voice/barge-in, 500 crash kills, 200 VMs, 10k RAG ACL fuzz, MCP rug-pull, OTel Weaver, budget/kill-switch/HA)", async () => {
    const report = await runAllVerificationSuites();
    assert.equal(report.totalGates, 9);
    for (const gate of report.gates) {
      assert.equal(
        gate.passed,
        true,
        `Gate "${gate.gateName}" failed (target: ${gate.targetMetric}, observed: ${gate.observedMetric})`,
      );
    }
    assert.equal(report.passed, true);
  });

  void it("confirms zero vendor SDK imports and zero inter-plane boundary violations across packages/agents/src", async () => {
    const srcDir = resolve(import.meta.dirname, "../src");
    const audit = await PlaneBoundaryAuditor.auditSrcDirectory(srcDir);
    assert.equal(audit.passed, true, JSON.stringify(audit.violations));
    assert.ok(audit.filesScanned > 150);
  });
});
