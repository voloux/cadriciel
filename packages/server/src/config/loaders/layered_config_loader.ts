import { err, ok, validationFault } from "../../result-pipeline/index.js";

import type { SecretStorePort } from "../../ports/index.js";
import type { FieldValidationIssue, PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AnySettingsDefinition } from "../types/any_settings_definition.js";
import type { LayeredConfigLoadOptions } from "../types/layered_config_load_options.js";
import type { LayeredConfigSources } from "../types/layered_config_sources.js";
import type { SecretRef } from "../types/secret_ref.js";

export class LayeredConfigLoader {
  static readonly #FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
  static readonly #RESOLVED_CONFIGS = new WeakSet<object>();
  static readonly #SECRET_KEY_PATTERN =
    /(?:secret|password|api[-_]?key|private[-_]?key|token|credential|passphrase|signing[-_]?key)/i;
  static readonly #METADATA_KEY_SUFFIX_PATTERN =
    /(?:region|minlength|maxlength|length|ttl|ttlms|ttlseconds|rotationdays|rotationhours|rotationinterval|timeout|timeoutms|timeoutseconds|expiry|expiryms|expiryseconds|maxage|maxagems|algorithm|provider|issuer|audience|header|headername|enabled|required|policy|mode|count|limit|store)$/i;
  static readonly #CREDENTIALED_URL_PATTERN = /[a-z][a-z0-9+.-]*:\/\/[^/\s@]*:[^/\s@]+@[^/\s]+/i;

  static isSecretRef(value: unknown): value is SecretRef {
    return (
      typeof value === "object" &&
      value !== null &&
      "__secretRef" in value &&
      value.__secretRef === true &&
      "secretPath" in value &&
      typeof value.secretPath === "string" &&
      value.secretPath.trim().length > 0
    );
  }

  static async load(
    sources: LayeredConfigSources,
    secretStore?: SecretStorePort,
    options?: LayeredConfigLoadOptions,
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    if (sources.environment === "production") {
      const allowlist = new Set(options?.allowlistedKeys ?? []);
      const scanTiers: ReadonlyArray<
        readonly [string, Readonly<Record<string, unknown>> | undefined]
      > = [
        ["defaults", sources.defaults],
        ["baseFile", sources.baseFile],
        ["envOverlay", sources.envOverlay],
        ["dynamicOverrides", sources.dynamicOverrides],
      ];
      const plaintextIssues: FieldValidationIssue[] = [];
      for (const [tierName, tierData] of scanTiers) {
        if (tierData !== undefined) {
          LayeredConfigLoader.#detectPlaintextSecrets(
            tierData,
            tierName,
            "",
            allowlist,
            plaintextIssues,
          );
        }
      }
      if (plaintextIssues.length > 0) {
        return err(
          validationFault(
            plaintextIssues,
            "Plaintext secrets or invalid secret references are forbidden in production configuration.",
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
      LayeredConfigLoader.#envVarsToNested(sources.envVars, options),
      sources.dynamicOverrides,
    ];
    for (const tier of tiers) {
      if (tier !== undefined) {
        merged = LayeredConfigLoader.#deepMerge(merged, tier);
      }
    }

    const resolved = await LayeredConfigLoader.#resolveRefs(merged, secretStore, "");
    if (!resolved.ok) {
      return err(resolved.error);
    }
    const frozen = LayeredConfigLoader.#deepFreezeAndMarkResolved(resolved.value);
    return ok(frozen);
  }

  static async hydrateSettings<TOutput = unknown>(
    definition: AnySettingsDefinition<TOutput>,
    mergedConfig: Readonly<Record<string, unknown>>,
    secretStore?: SecretStorePort,
  ): Promise<Result<TOutput, PlatformFault>> {
    const rawSection = Object.hasOwn(mergedConfig, definition.namespace)
      ? mergedConfig[definition.namespace]
      : undefined;

    if (
      rawSection !== undefined &&
      (typeof rawSection !== "object" || rawSection === null || Array.isArray(rawSection))
    ) {
      let receivedType: string = typeof rawSection;
      if (rawSection === null) {
        receivedType = "null";
      } else if (Array.isArray(rawSection)) {
        receivedType = "array";
      }
      return err(
        validationFault(
          [
            {
              path: definition.namespace,
              code: "INVALID_SETTINGS_SECTION",
              message: `Settings namespace "${definition.namespace}" must be a plain object, received ${receivedType}.`,
            },
          ],
          `Settings namespace "${definition.namespace}" must be a plain object.`,
        ),
      );
    }

    const sectionObj: Record<string, unknown> = rawSection === undefined ? {} : { ...rawSection };

    const alreadyResolved =
      LayeredConfigLoader.#RESOLVED_CONFIGS.has(mergedConfig) ||
      (rawSection !== undefined && LayeredConfigLoader.#RESOLVED_CONFIGS.has(rawSection));

    let valueToParse: Record<string, unknown> = sectionObj;
    if (!alreadyResolved) {
      const resolved = await LayeredConfigLoader.#resolveRefs(
        sectionObj,
        secretStore,
        definition.namespace,
      );
      if (!resolved.ok) {
        return err(resolved.error);
      }
      valueToParse = resolved.value;
    }

    const parsed = definition.schema.parse(valueToParse);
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

  static #detectPlaintextSecrets(
    value: unknown,
    tierPath: string,
    relativePath: string,
    allowlist: ReadonlySet<string>,
    issues: FieldValidationIssue[],
    currentKey?: string,
  ): void {
    if (LayeredConfigLoader.isSecretRef(value)) {
      return;
    }

    if (typeof value === "string") {
      if (value.startsWith("secret://")) {
        if (value.slice("secret://".length).trim().length === 0) {
          issues.push({
            path: tierPath,
            code: "INVALID_SECRET_REF",
            message: `Bare or empty secret:// reference detected in "${tierPath}". Provide a non-empty secret path.`,
          });
        }
        return;
      }

      const isAllowlisted =
        (currentKey !== undefined && allowlist.has(currentKey)) ||
        (relativePath.length > 0 && allowlist.has(relativePath)) ||
        allowlist.has(tierPath);
      if (isAllowlisted) {
        return;
      }

      const isValidIamTokenRef =
        value.startsWith("iam-token://") && value.slice("iam-token://".length).trim().length > 0;
      if (isValidIamTokenRef) {
        return;
      }

      if (currentKey !== undefined && LayeredConfigLoader.#isSecretKeyName(currentKey)) {
        issues.push({
          path: tierPath,
          code: "PLAINTEXT_SECRET_FORBIDDEN",
          message: `Plaintext secret detected in "${tierPath}". Use secretRef(...) or secret:// scheme in production.`,
        });
        return;
      }

      if (LayeredConfigLoader.#CREDENTIALED_URL_PATTERN.test(value)) {
        issues.push({
          path: tierPath,
          code: "PLAINTEXT_SECRET_FORBIDDEN",
          message: `Credentialed URL with embedded password detected in "${tierPath}". Use secretRef(...) or secret:// scheme in production.`,
        });
      }
      return;
    }

    if (Array.isArray(value)) {
      const items: readonly unknown[] = value;
      for (let idx = 0; idx < items.length; idx += 1) {
        const item = items[idx];
        const nextTierPath = `${tierPath}[${idx}]`;
        const nextRelativePath = `${relativePath}[${idx}]`;
        LayeredConfigLoader.#detectPlaintextSecrets(
          item,
          nextTierPath,
          nextRelativePath,
          allowlist,
          issues,
          currentKey,
        );
      }
      return;
    }

    if (typeof value === "object" && value !== null) {
      for (const [key, nestedValue] of Object.entries(value)) {
        if (LayeredConfigLoader.#FORBIDDEN_KEYS.has(key)) {
          continue;
        }
        const nextTierPath = `${tierPath}.${key}`;
        const nextRelativePath = relativePath.length === 0 ? key : `${relativePath}.${key}`;
        LayeredConfigLoader.#detectPlaintextSecrets(
          nestedValue,
          nextTierPath,
          nextRelativePath,
          allowlist,
          issues,
          key,
        );
      }
    }
  }

  static #isSecretKeyName(key: string): boolean {
    if (!LayeredConfigLoader.#SECRET_KEY_PATTERN.test(key)) {
      return false;
    }
    const compact = key.toLowerCase().replaceAll(/[-_]/g, "");
    if (LayeredConfigLoader.#METADATA_KEY_SUFFIX_PATTERN.test(compact)) {
      return false;
    }
    return true;
  }

  static #envVarsToNested(
    envVars: Readonly<Record<string, string | undefined>> | undefined,
    options?: LayeredConfigLoadOptions,
  ): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    if (envVars === undefined) {
      return result;
    }
    const prefix = options?.envPrefix;
    const separator = options?.envSeparator ?? "__";
    const normalizer = options?.envKeyNormalizer;

    for (const [rawKey, val] of Object.entries(envVars)) {
      if (val === undefined) {
        continue;
      }
      let strippedKey = rawKey;
      if (prefix !== undefined && prefix.length > 0) {
        if (!rawKey.startsWith(prefix)) {
          continue;
        }
        strippedKey = rawKey.slice(prefix.length);
      }

      const rawParts = separator.length > 0 ? strippedKey.split(separator) : [strippedKey];
      const parts: string[] = [];
      for (const rawSeg of rawParts) {
        if (rawSeg.length === 0) {
          continue;
        }
        const normalizedSeg = normalizer === undefined ? rawSeg : normalizer(rawSeg);
        if (normalizedSeg.length === 0) {
          continue;
        }
        parts.push(normalizedSeg);
      }

      if (parts.length === 0) {
        continue;
      }
      if (parts.some((seg) => LayeredConfigLoader.#FORBIDDEN_KEYS.has(seg))) {
        continue;
      }

      let cursor: Record<string, unknown> = result;
      for (let idx = 0; idx < parts.length - 1; idx += 1) {
        const seg = parts[idx];
        if (seg === undefined) {
          continue;
        }
        const existing = Object.hasOwn(cursor, seg) ? cursor[seg] : undefined;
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
    if (/^-?(?:0|[1-9]\d*)$/.test(raw)) {
      const parsed = Number(raw);
      if (Number.isSafeInteger(parsed) && String(parsed) === raw) {
        return parsed;
      }
      return raw;
    }
    if (/^-?(?:0|[1-9]\d*)\.\d+$/.test(raw)) {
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
    const output: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(base)) {
      if (LayeredConfigLoader.#FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      output[key] = value;
    }
    for (const [key, value] of Object.entries(override)) {
      if (LayeredConfigLoader.#FORBIDDEN_KEYS.has(key) || value === undefined) {
        continue;
      }
      const existing = Object.hasOwn(output, key) ? output[key] : undefined;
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
    prefix: string,
  ): Promise<Result<Record<string, unknown>, PlatformFault>> {
    const errors: FieldValidationIssue[] = [];
    const resolved = await LayeredConfigLoader.#resolveObject(obj, secretStore, prefix, errors);
    if (errors.length > 0) {
      return err(
        validationFault(
          errors,
          errors.length === 1
            ? (errors[0]?.message ?? "Secret resolution failed.")
            : `Failed to resolve ${errors.length} secret references.`,
        ),
      );
    }
    return ok(resolved);
  }

  static async #resolveObject(
    obj: Readonly<Record<string, unknown>>,
    secretStore: SecretStorePort | undefined,
    prefix: string,
    errors: FieldValidationIssue[],
  ): Promise<Record<string, unknown>> {
    const entries = Object.entries(obj).filter(
      ([key]) => !LayeredConfigLoader.#FORBIDDEN_KEYS.has(key),
    );
    const resolvedEntries = await Promise.all(
      entries.map(async ([key, value]) => {
        const currentPath = prefix.length === 0 ? key : `${prefix}.${key}`;
        const nextVal = await LayeredConfigLoader.#resolveValue(
          value,
          secretStore,
          currentPath,
          errors,
        );
        return [key, nextVal] as const;
      }),
    );
    const out: Record<string, unknown> = {};
    for (const [key, val] of resolvedEntries) {
      out[key] = val;
    }
    return out;
  }

  static async #resolveValue(
    value: unknown,
    secretStore: SecretStorePort | undefined,
    currentPath: string,
    errors: FieldValidationIssue[],
  ): Promise<unknown> {
    if (LayeredConfigLoader.isSecretRef(value)) {
      const secretPath = value.secretPath.trim();
      if (secretStore === undefined) {
        errors.push({
          path: currentPath,
          code: "SECRET_STORE_MISSING",
          message: `Cannot resolve secretRef("${secretPath}") at "${currentPath}" without a SecretStorePort.`,
        });
        return undefined;
      }
      const secretRes = await secretStore.getSecret(secretPath);
      if (!secretRes.ok) {
        errors.push({
          path: currentPath,
          code: secretRes.error.code,
          message: `Failed to resolve secret "${secretPath}" at "${currentPath}": ${secretRes.error.message}`,
        });
        return undefined;
      }
      return secretRes.value;
    }

    if (typeof value === "string" && value.startsWith("secret://")) {
      const secretPath = value.slice("secret://".length).trim();
      if (secretPath.length === 0) {
        errors.push({
          path: currentPath,
          code: "INVALID_SECRET_REF",
          message: `Bare or empty secret:// reference at "${currentPath}" is not allowed.`,
        });
        return undefined;
      }
      if (secretStore === undefined) {
        errors.push({
          path: currentPath,
          code: "SECRET_STORE_MISSING",
          message: `Cannot resolve "${value}" at "${currentPath}" without SecretStorePort.`,
        });
        return undefined;
      }
      const secretRes = await secretStore.getSecret(secretPath);
      if (!secretRes.ok) {
        errors.push({
          path: currentPath,
          code: secretRes.error.code,
          message: `Failed to resolve secret "${secretPath}" at "${currentPath}": ${secretRes.error.message}`,
        });
        return undefined;
      }
      return secretRes.value;
    }

    if (Array.isArray(value)) {
      return Promise.all(
        value.map(async (item, idx) =>
          LayeredConfigLoader.#resolveValue(item, secretStore, `${currentPath}[${idx}]`, errors),
        ),
      );
    }

    if (typeof value === "object" && value !== null) {
      return LayeredConfigLoader.#resolveObject({ ...value }, secretStore, currentPath, errors);
    }

    return value;
  }

  static #deepFreezeAndMarkResolved<TValue>(value: TValue, seen = new WeakSet<object>()): TValue {
    if (typeof value !== "object" || value === null) {
      return value;
    }
    if (seen.has(value)) {
      return value;
    }
    seen.add(value);
    LayeredConfigLoader.#RESOLVED_CONFIGS.add(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        LayeredConfigLoader.#deepFreezeAndMarkResolved(item, seen);
      }
      return Object.freeze(value);
    }
    for (const nested of Object.values(value)) {
      LayeredConfigLoader.#deepFreezeAndMarkResolved(nested, seen);
    }
    return Object.freeze(value);
  }
}
