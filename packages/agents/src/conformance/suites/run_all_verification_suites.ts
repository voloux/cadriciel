import { performance } from "node:perf_hooks";

import { runBudgetLoopKillSwitchSuite } from "./run_budget_loop_kill_switch_suite.js";
import { runDurableCrashRecoverySuite } from "./run_durable_crash_recovery_suite.js";
import { runGatewayLatencyFailoverSuite } from "./run_gateway_latency_failover_suite.js";
import { runMcpRugPullSuite } from "./run_mcp_rug_pull_suite.js";
import { runOtelWeaverComplianceSuite } from "./run_otel_weaver_compliance_suite.js";
import { runProviderPortabilitySuite } from "./run_provider_portability_suite.js";
import { runRagAclFuzzSuite } from "./run_rag_acl_fuzz_suite.js";
import { runSandboxContainmentSuite } from "./run_sandbox_containment_suite.js";
import { runVoiceLatencyBargeInSuite } from "./run_voice_latency_barge_in_suite.js";

import type { VerificationGateResult } from "../types/verification_gate_result.js";
import type { VerificationSuiteReport } from "../types/verification_suite_report.js";

export async function runAllVerificationSuites(): Promise<VerificationSuiteReport> {
  const startMs = performance.now();
  const runners: ReadonlyArray<() => Promise<VerificationGateResult>> = [
    runProviderPortabilitySuite,
    runGatewayLatencyFailoverSuite,
    runVoiceLatencyBargeInSuite,
    runDurableCrashRecoverySuite,
    runSandboxContainmentSuite,
    runRagAclFuzzSuite,
    runMcpRugPullSuite,
    runOtelWeaverComplianceSuite,
    runBudgetLoopKillSwitchSuite,
  ];
  const gates = await runners.reduce<Promise<VerificationGateResult[]>>(
    async (accPromise, runner) => {
      const acc = await accPromise;
      const result = await runner();
      acc.push(result);
      return acc;
    },
    Promise.resolve([]),
  );

  const passedGates = gates.filter((gate) => gate.passed).length;
  return {
    passed: passedGates === gates.length,
    totalGates: gates.length,
    passedGates,
    totalDurationMs: Number((performance.now() - startMs).toFixed(2)),
    gates,
  };
}
