import { err, ok, validationFault } from "../../result-pipeline/index.js";

import type { SecretStorePort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AnySettingsDefinition } from "../types/any_settings_definition.js";
import type { LayeredConfigSources } from "../types/layered_config_sources.js";
import type { SecretRef } from "../types/secret_ref.js";

export class LayeredConfigLoader {
  static isSecretRef(value: unknown): value is SecretRef {
    return (
      typeof value === "object" &&
      value !== null &&
      "__secretRef" in value &&
      value.__secretRef === true &&
      "secretPath" in value &&
      typeof value.secretPath === "string"
    );
  }

  static async load(
    sources: LayeredConfigSources,
    secretStore?: SecretStorePort,
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    if (sources.environment === "production") {
      const plaintextViolations = [
        ...LayeredConfigLoader.#detectPlaintextSecrets(sources.baseFile ?? {}, "baseFile"),
        ...LayeredConfigLoader.#detectPlaintextSecrets(sources.envOverlay ?? {}, "envOverlay"),
      ];
      if (plaintextViolations.length > 0) {
        return err(
          validationFault(
            plaintextViolations.map((path) => ({
              path,
              code: "PLAINTEXT_SECRET_FORBIDDEN",
              message: `Plaintext secret detected in "${path}". Use secretRef(...) or secret:// scheme in production.`,
            })),
            "Plaintext secrets are forbidden in production repository config files.",
          ),
        );
      }
    }

    let merged: Record<string, unknown> = {};
    const tiers: ReadonlyArray<Readonly<Record<string, unknown>> | undefined> = [
      sources.defaults,
      sources.baseFile,
      sources.envOverlay,
      sources.secretValues,
      LayeredConfigLoader.#envVarsToNested(sources.envVars),
      sources.dynamicOverrides,
    ];
    for (const tier of tiers) {
      if (tier !== undefined) {
        merged = LayeredConfigLoader.#deepMerge(merged, tier);
      }
    }

    const resolved = await LayeredConfigLoader.#resolveRefs(merged, secretStore);
    if (!resolved.ok) {
      return err(resolved.error);
    }
    return ok(Object.freeze(resolved.value));
  }

  static async hydrateSettings<TOutput = unknown>(
    definition: AnySettingsDefinition<TOutput>,
    mergedConfig: Readonly<Record<string, unknown>>,
    secretStore?: SecretStorePort,
  ): Promise<Result<TOutput, PlatformFault>> {
    const rawSection = mergedConfig[definition.namespace];
    const sectionObj =
      typeof rawSection === "object" && rawSection !== null && !Array.isArray(rawSection)
        ? { ...rawSection }
        : {};
    const resolved = await LayeredConfigLoader.#resolveRefs(sectionObj, secretStore);
    if (!resolved.ok) {
      return err(resolved.error);
    }
    const parsed = definition.schema.parse(resolved.value);
    if (!parsed.ok) {
      return err(
        validationFault(
          parsed.error,
          `Settings validation failed for namespace "${definition.namespace}".`,
        ),
      );
    }
    return ok(parsed.value);
  }

  static #detectPlaintextSecrets(obj: Readonly<Record<string, unknown>>, prefix: string): string[] {
    const violations: string[] = [];
    for (const [key, value] of Object.entries(obj)) {
      const path = `${prefix}.${key}`;
      const lower = key.toLowerCase();
      const looksSecretKey =
        lower.includes("secret") ||
        lower.includes("password") ||
        lower.includes("apikey") ||
        lower.includes("privatekey");
      if (
        looksSecretKey &&
        typeof value === "string" &&
        !value.startsWith("secret://") &&
        !value.startsWith("iam-token://")
      ) {
        violations.push(path);
      } else if (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value) &&
        !LayeredConfigLoader.isSecretRef(value)
      ) {
        violations.push(...LayeredConfigLoader.#detectPlaintextSecrets({ ...value }, path));
      }
    }
    return violations;
  }

  static #envVarsToNested(
    envVars: Readonly<Record<string, string | undefined>> | undefined,
  ): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    if (envVars === undefined) {
      return result;
    }
    for (const [key, val] of Object.entries(envVars)) {
      if (val === undefined) {
        continue;
      }
      if (key.includes("__")) {
        const parts = key.split("__");
        let cursor: Record<string, unknown> = result;
        for (let idx = 0; idx < parts.length - 1; idx += 1) {
          const seg = parts[idx];
          if (seg === undefined) {
            continue;
          }
          const existing = cursor[seg];
          if (LayeredConfigLoader.#isPlainRecord(existing)) {
            const nextObj: Record<string, unknown> = { ...existing };
            cursor[seg] = nextObj;
            cursor = nextObj;
          } else {
            const nextObj: Record<string, unknown> = {};
            cursor[seg] = nextObj;
            cursor = nextObj;
          }
        }
        const leaf = parts.at(-1);
        if (leaf !== undefined) {
          cursor[leaf] = LayeredConfigLoader.#coerceEnvPrimitive(val);
        }
      } else {
        result[key] = LayeredConfigLoader.#coerceEnvPrimitive(val);
      }
    }
    return result;
  }

  static #isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  static #coerceEnvPrimitive(raw: string): string | number | boolean {
    if (raw === "true") {
      return true;
    }
    if (raw === "false") {
      return false;
    }
    if (/^-?\d+(?:\.\d+)?$/.test(raw)) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
    return raw;
  }

  static #deepMerge(
    base: Record<string, unknown>,
    override: Readonly<Record<string, unknown>>,
  ): Record<string, unknown> {
    const output: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(override)) {
      if (value === undefined) {
        continue;
      }
      const existing = output[key];
      if (
        typeof existing === "object" &&
        existing !== null &&
        !Array.isArray(existing) &&
        !LayeredConfigLoader.isSecretRef(existing) &&
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value) &&
        !LayeredConfigLoader.isSecretRef(value)
      ) {
        output[key] = LayeredConfigLoader.#deepMerge({ ...existing }, { ...value });
      } else {
        output[key] = value;
      }
    }
    return output;
  }

  static async #resolveRefs(
    obj: Record<string, unknown>,
    secretStore: SecretStorePort | undefined,
  ): Promise<Result<Record<string, unknown>, PlatformFault>> {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(obj);
    const resolvedEntries = await Promise.all(
      entries.map(
        async ([key, value]): Promise<Result<readonly [string, unknown], PlatformFault>> => {
          if (LayeredConfigLoader.isSecretRef(value)) {
            if (secretStore === undefined) {
              return err(
                validationFault(
                  [
                    {
                      path: key,
                      code: "SECRET_STORE_MISSING",
                      message: `Cannot resolve secretRef("${value.secretPath}") without a SecretStorePort.`,
                    },
                  ],
                  `Missing SecretStorePort to resolve "${value.secretPath}".`,
                ),
              );
            }
            const secretRes = await secretStore.getSecret(value.secretPath);
            if (!secretRes.ok) {
              return err(secretRes.error);
            }
            return ok([key, secretRes.value] as const);
          }
          if (typeof value === "string" && value.startsWith("secret://")) {
            const path = value.slice("secret://".length);
            if (secretStore === undefined) {
              return err(
                validationFault(
                  [
                    {
                      path: key,
                      code: "SECRET_STORE_MISSING",
                      message: `Cannot resolve "${value}" without SecretStorePort.`,
                    },
                  ],
                  `Missing SecretStorePort to resolve "${path}".`,
                ),
              );
            }
            const secretRes = await secretStore.getSecret(path);
            if (!secretRes.ok) {
              return err(secretRes.error);
            }
            return ok([key, secretRes.value] as const);
          }
          if (typeof value === "object" && value !== null && !Array.isArray(value)) {
            const nested = await LayeredConfigLoader.#resolveRefs({ ...value }, secretStore);
            if (!nested.ok) {
              return err(nested.error);
            }
            return ok([key, nested.value] as const);
          }
          return ok([key, value] as const);
        },
      ),
    );

    for (const entryRes of resolvedEntries) {
      if (!entryRes.ok) {
        return err(entryRes.error);
      }
      const [key, val] = entryRes.value;
      out[key] = val;
    }
    return ok(out);
  }
}
