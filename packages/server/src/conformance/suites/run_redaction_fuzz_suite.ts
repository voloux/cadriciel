import { InMemoryTelemetryAdapter, SchemaRedactor } from "../../observability/index.js";
import { schema } from "../../schema-engine/index.js";

import type { ConformanceCaseResult } from "../types/conformance_case_result.js";
import type { ConformanceSuiteOptions } from "../types/conformance_suite_options.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export function runRedactionFuzzSuite(
  iterations = 200,
  options?: ConformanceSuiteOptions,
): ConformanceSuiteResult {
  const cases: ConformanceCaseResult[] = [];
  const seed = Math.abs(Math.floor(options?.seed ?? 99_539_473)) % 4_294_967_296;

  if (!Number.isFinite(iterations) || iterations <= 0 || !Number.isInteger(iterations)) {
    return {
      suite: "redaction-fuzz-conformance",
      passed: false,
      cases: [
        {
          name: "zero-pii-secret-telemetry-leaks",
          passed: false,
          detail: `Invalid iterations (${String(iterations)}): must be a positive integer.`,
        },
      ],
    };
  }

  const shouldRun = (caseName: string): boolean => {
    if (options?.filter === undefined) {
      return true;
    }
    if (typeof options.filter === "function") {
      return options.filter(caseName);
    }
    return options.filter.includes(caseName);
  };

  let prngState = seed;
  const nextUint32 = (): number => {
    prngState = (prngState * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return prngState;
  };
  const nextAlphaNum = (len: number): string => {
    const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let out = "";
    for (let idx = 0; idx < len; idx += 1) {
      out += alphabet[nextUint32() % alphabet.length] ?? "a";
    }
    return out;
  };

  const payloadSchema = schema.object({
    email: schema.string().email().pii(),
    iban: schema.string().pii(),
    apiSecret: schema.string().secret(),
    safeId: schema.string(),
    profile: schema.object({
      backupEmail: schema.string().pii(),
      nestedSecret: schema.string().secret(),
    }),
    contacts: schema.array(
      schema.object({ contactEmail: schema.string().pii(), note: schema.string() }),
    ),
    headers: schema.object({
      authorization: schema.string(),
      cookie: schema.string(),
      "x-api-key": schema.string(),
    }),
    callbackUrl: schema.string(),
  });

  if (shouldRun("zero-pii-secret-telemetry-leaks")) {
    try {
      const telemetry = new InMemoryTelemetryAdapter();
      let leaks = 0;
      let firstLeakDetail: string | undefined;

      for (let i = 0; i < iterations; i += 1) {
        const randTag = nextAlphaNum(10);
        const rawEmail = `alice.${i}.${randTag.toLowerCase()}@example.com`;
        const rawBackupEmail = `backup.${i}.${randTag.toLowerCase()}@corp.example.org`;
        const rawIban = `DE893704004405320130${String((nextUint32() + i) % 100).padStart(2, "0")}`;
        const rawSecret = `sk_live_${randTag}_${i}_abcdef123456`;
        const rawWebhookSecret = `whsec_${nextAlphaNum(16)}_${i}`;
        const rawCookieVal = `sess_${nextAlphaNum(18)}`;
        const rawJwt = `eyJhbGciOiJNTC1EU0EtNjUifQ.eyJzdWIiOiJ1c3Jf${randTag}In0.c2ln_${nextAlphaNum(16)}`;
        const rawUrl = `https://hooks.example.com/v1/events?email=${rawEmail}&key=${rawSecret}&token=${rawJwt}`;

        const rawPayload = {
          email: rawEmail,
          iban: rawIban,
          apiSecret: rawSecret,
          safeId: `id-${i}`,
          profile: { backupEmail: rawBackupEmail, nestedSecret: rawWebhookSecret },
          contacts: [
            {
              contactEmail: rawBackupEmail,
              note: `Escalation for ${rawEmail} using ${rawWebhookSecret}`,
            },
          ],
          headers: {
            authorization: `Bearer ${rawJwt}`,
            cookie: `sid=${rawCookieVal}`,
            "x-api-key": rawSecret,
          },
          callbackUrl: rawUrl,
        };

        const redactedObj = SchemaRedactor.redactBySchema(rawPayload, payloadSchema);
        telemetry.log({
          level: "error",
          message: `Upstream failure on ${rawUrl} with Bearer ${rawJwt}, IBAN ${rawIban}, key ${rawSecret}, email ${rawEmail}`,
          timestampIso: "2026-01-01T00:00:00.000Z",
          fields:
            typeof redactedObj === "object" && redactedObj !== null && !Array.isArray(redactedObj)
              ? { ...redactedObj }
              : {},
        });

        const serialized = JSON.stringify(telemetry.getLogs().at(-1));
        const sensitiveTokens = [
          ["email", rawEmail],
          ["backupEmail", rawBackupEmail],
          ["iban", rawIban],
          ["apiSecret", rawSecret],
          ["webhookSecret", rawWebhookSecret],
          ["cookie", rawCookieVal],
          ["jwt", rawJwt],
        ] as const;

        const leaked = sensitiveTokens.find(([, token]) => serialized.includes(token));
        if (leaked !== undefined) {
          leaks += 1;
          firstLeakDetail ??= `iteration=${i}, seed=${seed}, leakedKind=${leaked[0]}`;
        }
      }

      cases.push({
        name: "zero-pii-secret-telemetry-leaks",
        passed: leaks === 0,
        detail:
          leaks === 0
            ? `leaks=0/${iterations}, seed=${seed}`
            : `leaks=${leaks}/${iterations} (${firstLeakDetail ?? "unknown"})`,
      });
    } catch (error) {
      cases.push({
        name: "zero-pii-secret-telemetry-leaks",
        passed: false,
        detail: `Uncaught error: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }

  if (shouldRun("raw-error-object-and-url-redaction")) {
    try {
      let leaks = 0;
      let firstLeakDetail: string | undefined;
      const sampleCount = Math.min(iterations, 50);

      for (let i = 0; i < sampleCount; i += 1) {
        const tag = nextAlphaNum(8);
        const rawEmail = `err.${i}.${tag.toLowerCase()}@example.net`;
        const rawSecret = `ghp_${nextAlphaNum(20)}`;
        const rawJwt = `eyJhbGciOiJNTC1EU0EtNjUifQ.eyJzdWIiOiJlcnJf${tag}In0.c2ln_${nextAlphaNum(14)}`;
        const rawError = new Error(
          `Request https://api.example.net/pay?user=${rawEmail}&token=${rawJwt} failed with ${rawSecret}`,
        );

        const redactedErr = SchemaRedactor.redactBySchema(rawError);
        const serialized = JSON.stringify(redactedErr);
        if (
          serialized.includes(rawEmail) ||
          serialized.includes(rawSecret) ||
          serialized.includes(rawJwt)
        ) {
          leaks += 1;
          firstLeakDetail ??= `iteration=${i}, seed=${seed}`;
        }
      }

      cases.push({
        name: "raw-error-object-and-url-redaction",
        passed: leaks === 0,
        detail:
          leaks === 0
            ? `leaks=0/${sampleCount}, seed=${seed}`
            : `leaks=${leaks}/${sampleCount} (${firstLeakDetail ?? "unknown"})`,
      });
    } catch (error) {
      cases.push({
        name: "raw-error-object-and-url-redaction",
        passed: false,
        detail: `Uncaught error: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }

  return { suite: "redaction-fuzz-conformance", passed: cases.every((item) => item.passed), cases };
}
