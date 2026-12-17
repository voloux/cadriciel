import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  CapabilityNegotiator,
  defineSettings,
  HotReloadPolicyStore,
  LayeredConfigLoader,
  secretRef,
} from "../../../dist/config/index.js";
import { err, ok, transientFault } from "../../../dist/result-pipeline/index.js";
import { schema } from "../../../dist/schema-engine/index.js";

import type { SecretStorePort } from "../../../dist/ports/index.js";

function createMockSecretStore(secrets: Readonly<Record<string, string>>): {
  readonly store: SecretStorePort;
  readonly calls: string[];
} {
  const calls: string[] = [];
  const store: SecretStorePort = {
    name: "mock-secret-store",
    ping: async () => {
      await Promise.resolve();
      return ok(undefined);
    },
    getSecret: async (path: string) => {
      calls.push(path);
      await Promise.resolve();
      if (Object.hasOwn(secrets, path)) {
        const val = secrets[path];
        if (val !== undefined) {
          return ok(val);
        }
      }
      return err(transientFault("SECRET_NOT_FOUND", `Secret "${path}" not found.`));
    },
    getLease: async (path: string) => {
      await Promise.resolve();
      return err(transientFault("LEASE_UNSUPPORTED", `No lease for "${path}".`));
    },
    onRotation: () => () => undefined,
    dispose: async () => {
      await Promise.resolve();
    },
  };
  return { store, calls };
}

void describe("Config Module", () => {
  void describe("LayeredConfigLoader", () => {
    void it("enforces 6-tier precedence and blocks prototype pollution in deepMerge and envVars", async () => {
      const rawPoisoned: unknown = JSON.parse(
        '{"__proto__":{"polluted":true},"constructor":{"prototype":{"evil":true}},"tier":"base","nested":{"fromBase":1,"shared":"base"}}',
      );
      assert.ok(typeof rawPoisoned === "object" && rawPoisoned !== null);
      const poisonedBase: Record<string, unknown> = { ...rawPoisoned };
      assert.equal(Object.hasOwn(poisonedBase, "__proto__"), true);
      const res = await LayeredConfigLoader.load(
        {
          environment: "development",
          defaults: {
            a: "defaults",
            b: "defaults",
            c: "defaults",
            d: "defaults",
            e: "defaults",
            f: "defaults",
            nested: { fromDefaults: true, shared: "defaults" },
          },
          baseFile: { ...poisonedBase, b: "base", c: "base", d: "base", e: "base", f: "base" },
          envOverlay: { c: "overlay", d: "overlay", e: "overlay", f: "overlay" },
          secretValues: { d: "secrets", e: "secrets", f: "secrets" },
          envVars: {
            APP_e: "env",
            APP_f: "env",
            APP___proto____pollutedEnv: "yes",
            APP_constructor__prototype__hacked: "yes",
          },
          dynamicOverrides: { f: "dynamic" },
        },
        undefined,
        { envPrefix: "APP_" },
      );

      assert.equal(res.ok, true);
      const cfg = res.value;
      assert.equal(cfg["a"], "defaults");
      assert.equal(cfg["b"], "base");
      assert.equal(cfg["c"], "overlay");
      assert.equal(cfg["d"], "secrets");
      assert.equal(cfg["e"], "env");
      assert.equal(cfg["f"], "dynamic");
      assert.deepEqual(cfg["nested"], { fromDefaults: true, fromBase: 1, shared: "base" });
      assert.equal("polluted" in Object.prototype, false);
      assert.equal("evil" in Object.prototype, false);
      assert.equal("pollutedEnv" in Object.prototype, false);
      assert.equal("hacked" in Object.prototype, false);
      assert.equal(Object.hasOwn(cfg, "__proto__"), false);
      assert.equal(Object.hasOwn(cfg, "constructor"), false);
      assert.equal(Object.isFrozen(cfg), true);
      assert.equal(Object.isFrozen(cfg["nested"]), true);
    });

    void it("coerces env primitives safely while preserving leading zeros, >MAX_SAFE_INTEGER, and filtering empty segments", async () => {
      const res = await LayeredConfigLoader.load(
        {
          environment: "development",
          envVars: {
            SVC____DB____PORT: "5432",
            SVC__DB__RATIO: "0.75",
            SVC__DB__ENABLED: "true",
            SVC__DB__DISABLED: "false",
            SVC__DB__ZIP_CODE: "00742",
            SVC__DB__SNOWFLAKE_ID: "9007199254740993",
            SVC__DB__NEG_ZERO: "-0",
            SVC__DB__NEGATIVE: "-42",
            SVC____: "ignored",
            OTHER__IGNORED: "nope",
          },
        },
        undefined,
        { envPrefix: "SVC__", envKeyNormalizer: (seg) => seg.toLowerCase() },
      );

      assert.equal(res.ok, true);
      assert.deepEqual(res.value, {
        db: {
          port: 5432,
          ratio: 0.75,
          enabled: true,
          disabled: false,
          zip_code: "00742",
          snowflake_id: "9007199254740993",
          neg_zero: "-0",
          negative: -42,
        },
      });
    });

    void it("rejects plaintext secrets, array secrets, credentialed URLs, and empty secret:// across all production tiers while honoring metadata & allowlist", async () => {
      const rejected = await LayeredConfigLoader.load({
        environment: "production",
        defaults: { apiKey: "plain-default-key" },
        baseFile: { db: { connectionUrl: "postgres://admin:supersecret@db.internal:5432/app" } },
        envOverlay: { webhooks: [{ signingSecret: "whsec_plain" }, { endpoint: "secret://   " }] },
        dynamicOverrides: { auth: { tokens: ["raw-token-in-array"] } },
      });

      assert.equal(rejected.ok, false);
      assert.equal(rejected.error.faultClass, "ValidationFault");
      const issues = rejected.error.fieldErrors ?? [];
      const paths = new Set(issues.map((item) => item.path));
      assert.ok(paths.has("defaults.apiKey"));
      assert.ok(paths.has("baseFile.db.connectionUrl"));
      assert.ok(paths.has("envOverlay.webhooks[0].signingSecret"));
      assert.ok(paths.has("envOverlay.webhooks[1].endpoint"));
      assert.ok(paths.has("dynamicOverrides.auth.tokens[0]"));
      const bareIssue = issues.find((item) => item.path === "envOverlay.webhooks[1].endpoint");
      assert.equal(bareIssue?.code, "INVALID_SECRET_REF");

      // Metadata suffixes, iam-token://, allowlisted keys, and secretRef/secret:// pass in production
      const { store } = createMockSecretStore({ "prod/db/pass": "resolved-db-pass" });
      const allowed = await LayeredConfigLoader.load(
        {
          environment: "production",
          defaults: {
            passwordMinLength: "12",
            tokenTtlMs: "3600000",
            apiKeyHeader: "x-api-key",
            secretRegion: "us-east-1",
            dbAuthToken: "iam-token://rds/primary",
            customPublicToken: "non-sensitive-marker",
            dbPassword: secretRef("prod/db/pass"),
          },
        },
        store,
        { allowlistedKeys: ["customPublicToken"] },
      );

      assert.equal(allowed.ok, true);
      assert.equal(allowed.value["dbPassword"], "resolved-db-pass");
      assert.equal(allowed.value["passwordMinLength"], "12");
      assert.equal(allowed.value["dbAuthToken"], "iam-token://rds/primary");
    });

    void it("resolves secretRef inside arrays, reports full dotted paths on failure, prevents double-resolution, and deep freezes", async () => {
      // 1. Secret resolution inside nested arrays + double-resolution prevention
      // Resolved value intentionally starts with "secret://" to prove hydrateSettings skips re-resolution
      const { store, calls } = createMockSecretStore({
        "k/primary": "secret://literal-payload-not-a-ref",
        "k/replica": "replica-val",
      });
      const loaded = await LayeredConfigLoader.load(
        {
          environment: "production",
          defaults: {
            db: {
              host: "db.internal",
              credentials: [secretRef("k/primary"), "secret://k/replica"],
            },
          },
        },
        store,
      );

      assert.equal(loaded.ok, true);
      assert.equal(calls.length, 2);
      assert.equal(Object.isFrozen(loaded.value), true);
      const dbSection = loaded.value["db"];
      assert.ok(typeof dbSection === "object" && dbSection !== null);
      assert.equal(Object.isFrozen(dbSection), true);

      const dbSettings = defineSettings("db", {
        host: schema.string(),
        credentials: schema.array(schema.string()),
      });
      const hydrated = await LayeredConfigLoader.hydrateSettings(dbSettings, loaded.value, store);
      assert.equal(hydrated.ok, true);
      assert.deepEqual(hydrated.value, {
        host: "db.internal",
        credentials: ["secret://literal-payload-not-a-ref", "replica-val"],
      });
      // Must NOT have called secretStore again during hydrateSettings
      assert.equal(calls.length, 2);

      // 2. Full dotted error paths when secret resolution fails or secretStore is missing
      const failed = await LayeredConfigLoader.load(
        {
          environment: "development",
          defaults: {
            db: {
              replicas: [{ password: secretRef("missing/a") }, { password: "secret://missing/b" }],
            },
          },
        },
        store,
      );
      assert.equal(failed.ok, false);
      const errPaths = (failed.error.fieldErrors ?? []).map((issue) => issue.path).toSorted();
      assert.deepEqual(errPaths, ["db.replicas[0].password", "db.replicas[1].password"]);

      // 3. hydrateSettings rejects non-object namespace cleanly
      const invalidNs = await LayeredConfigLoader.hydrateSettings(dbSettings, { db: ["not-obj"] });
      assert.equal(invalidNs.ok, false);
      assert.equal(invalidNs.error.fieldErrors?.[0]?.code, "INVALID_SETTINGS_SECTION");
    });
  });

  void describe("HotReloadPolicyStore", () => {
    void it("rejects invalid policy bounds, isolates subscriber errors, tracks version/rollback, and deletes flags", () => {
      assert.throws(() => new HotReloadPolicyStore({ rateLimitMultiplier: 0 }), RangeError);
      assert.throws(() => new HotReloadPolicyStore({ logSampleRate: 1.5 }), RangeError);

      const listenerErrors: unknown[] = [];
      const store = new HotReloadPolicyStore(
        { featureFlags: { betaCheckout: true, legacyFlow: true } },
        {
          onListenerError: (error) => {
            listenerErrors.push(error);
          },
        },
      );
      assert.equal(store.version, 0);
      assert.equal(store.rollback(), false);

      // Invalid tryApplyAtomicUpdate preserves version and state
      const badTry = store.tryApplyAtomicUpdate({
        circuitBreakerThreshold: 0,
        defaultCacheTtlMs: -1,
      });
      assert.equal(badTry.ok, false);
      assert.equal(badTry.error.faultClass, "ValidationFault");
      assert.equal(store.version, 0);

      assert.throws(() => {
        store.applyAtomicUpdate({ rateLimitMultiplier: Number.NaN });
      }, RangeError);
      assert.equal(store.version, 0);

      // Subscriber error isolation
      const observedVersions: number[] = [];
      store.subscribe(() => {
        throw new Error("subscriber-boom");
      });
      const unsubHealthy = store.subscribe((snapshot) => {
        observedVersions.push(snapshot.circuitBreakerThreshold);
      });

      const updated = store.applyAtomicUpdate({
        circuitBreakerThreshold: 12,
        featureFlags: { legacyFlow: null, newFlag: true },
      });
      assert.equal(store.version, 1);
      assert.equal(updated.circuitBreakerThreshold, 12);
      assert.equal("legacyFlow" in updated.featureFlags, false);
      assert.equal(updated.featureFlags["betaCheckout"], true);
      assert.equal(updated.featureFlags["newFlag"], true);
      assert.equal(listenerErrors.length, 1);
      assert.deepEqual(observedVersions, [12]);

      // Rollback restores previous snapshot, increments version, and notifies listeners
      assert.equal(store.rollback(), true);
      assert.equal(store.version, 2);
      assert.equal(store.getSnapshot().circuitBreakerThreshold, 5);
      assert.equal(store.getSnapshot().featureFlags["legacyFlow"], true);
      assert.equal("newFlag" in store.getSnapshot().featureFlags, false);
      assert.deepEqual(observedVersions, [12, 5]);
      assert.equal(store.rollback(), false);

      unsubHealthy();
    });
  });

  void describe("CapabilityNegotiator", () => {
    void it("separates required violations from preferred warnings and supports arbitrary adapter categories", () => {
      const report = CapabilityNegotiator.verify({
        adapters: {
          database: {
            name: "pg-adapter",
            capabilities: { acidTransactions: true, savepoints: false },
          },
          vectorSearch: { name: "qdrant-adapter", capabilities: { vectorSearch: true } },
        },
        requires: {
          database: ["acidTransactions", "savepoints"],
          vectorSearch: ["vectorSearch"],
          queueEngine: ["fifoQueues"],
        },
        preferred: { database: ["advisoryLocks"], analytics: ["fullTextSearch"] },
        moduleRequirements: [
          {
            moduleName: "BillingRepo",
            adapterCategory: "database",
            capabilities: ["savepoints"],
            preferred: ["fullTextSearch"],
          },
          { moduleName: "AuditWorker", adapterCategory: "broker", capabilities: ["outboxCdc"] },
        ],
      });

      assert.equal(report.satisfied, false);
      assert.equal(report.violations.length, 4);
      assert.deepEqual(
        report.violations.map((v) => ({
          category: v.category,
          capability: v.capability,
          reason: v.reason,
          adapterName: v.adapterName,
          moduleName: v.moduleName,
        })),
        [
          {
            category: "database",
            capability: "savepoints",
            reason: "unsupported_capability",
            adapterName: "pg-adapter",
            moduleName: undefined,
          },
          {
            category: "queueEngine",
            capability: "fifoQueues",
            reason: "missing_adapter",
            adapterName: undefined,
            moduleName: undefined,
          },
          {
            category: "database",
            capability: "savepoints",
            reason: "unsupported_capability",
            adapterName: "pg-adapter",
            moduleName: "BillingRepo",
          },
          {
            category: "broker",
            capability: "outboxCdc",
            reason: "missing_adapter",
            adapterName: undefined,
            moduleName: "AuditWorker",
          },
        ],
      );
      assert.equal(report.warnings.length, 3);

      // Missing only preferred capabilities still satisfies verification
      const preferredOnly = CapabilityNegotiator.verify({
        adapters: {
          vectorSearch: { name: "qdrant-adapter", capabilities: { vectorSearch: true } },
        },
        requires: { vectorSearch: ["vectorSearch"] },
        preferred: { vectorSearch: ["fullTextSearch"], cache: ["distributedLocks"] },
      });
      assert.equal(preferredOnly.satisfied, true);
      assert.deepEqual(preferredOnly.violations, []);
      assert.equal(preferredOnly.warnings.length, 2);
    });
  });
});
