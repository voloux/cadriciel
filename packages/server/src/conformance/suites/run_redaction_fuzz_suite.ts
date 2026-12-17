import { InMemoryTelemetryAdapter, SchemaRedactor } from "../../observability/index.js";
import { schema } from "../../schema-engine/index.js";

import type { ConformanceCaseResult } from "../types/conformance_case_result.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export function runRedactionFuzzSuite(iterations = 200): ConformanceSuiteResult {
  const telemetry = new InMemoryTelemetryAdapter();
  const payloadSchema = schema.object({
    email: schema.string().email().pii(),
    iban: schema.string().pii(),
    apiSecret: schema.string().secret(),
    safeId: schema.string(),
  });

  let leaks = 0;
  for (let i = 0; i < iterations; i += 1) {
    const rawEmail = `alice${i}@example.com`;
    const rawIban = `DE893704004405320130${String(i % 100).padStart(2, "0")}`;
    const rawSecret = `sk_live_secretTokenValue_${i}_abcdef123456`;
    const rawJwt = "eyJhbGciOiJNTC1EU0EtNjUifQ.eyJzdWIiOiJ1c3IxMjM0NSJ9.c2lnbmF0dXJlMTIzNDU2";

    const redactedObj = SchemaRedactor.redactBySchema(
      { email: rawEmail, iban: rawIban, apiSecret: rawSecret, safeId: `id-${i}` },
      payloadSchema,
    );
    telemetry.log({
      level: "error",
      message: `Upstream failure with Bearer ${rawJwt} and IBAN ${rawIban} and key ${rawSecret}`,
      timestampIso: new Date().toISOString(),
      fields:
        typeof redactedObj === "object" && redactedObj !== null && !Array.isArray(redactedObj)
          ? { ...redactedObj }
          : {},
    });

    const serialized = JSON.stringify(telemetry.getLogs().at(-1));
    if (
      serialized.includes(rawEmail) ||
      serialized.includes(rawIban) ||
      serialized.includes(rawSecret) ||
      serialized.includes(rawJwt)
    ) {
      leaks += 1;
    }
  }

  const cases: ConformanceCaseResult[] = [
    {
      name: "zero-pii-secret-telemetry-leaks",
      passed: leaks === 0,
      detail: `leaks=${leaks}/${iterations}`,
    },
  ];
  return { suite: "redaction-fuzz-conformance", passed: leaks === 0, cases };
}
