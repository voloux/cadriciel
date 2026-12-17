import { createPlatformFault, err, ok, validationFault } from "../../result-pipeline/index.js";

import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { ContractDef } from "../types/contract_def.js";

export class ContractVersionRouter {
  static readonly #majorVersionRegex = /^[vV]?(\d+)(?:\.[0-9A-Za-z._-]+)?$/;
  static readonly #pathVersionRegex = /^(?:\/api)?\/[vV](\d+)(?:\/|$)/;
  static readonly #isoDateRegex =
    /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i;

  static extractMajorVersion(contract: ContractDef): string {
    if (contract.version !== undefined) {
      const normalized = ContractVersionRouter.#normalizeMajorVersion(contract.version);
      if (normalized !== undefined) {
        return normalized;
      }
    }
    return ContractVersionRouter.#extractVersionFromPath(contract.path) ?? "v1";
  }

  static resolveRequestedVersion(input: {
    readonly path: string;
    readonly headers: Readonly<Record<string, string>>;
  }): string | undefined {
    const pathVersion = ContractVersionRouter.#extractVersionFromPath(input.path);
    if (pathVersion !== undefined) {
      return pathVersion;
    }

    const apiHeader = ContractVersionRouter.#getHeaderCaseInsensitive(
      input.headers,
      "x-api-version",
    );
    if (apiHeader !== undefined && apiHeader.trim().length > 0) {
      const trimmed = apiHeader.trim();
      return ContractVersionRouter.#normalizeMajorVersion(trimmed) ?? trimmed;
    }

    const accept = ContractVersionRouter.#getHeaderCaseInsensitive(input.headers, "accept");
    if (accept !== undefined) {
      for (const mediaRange of accept.split(",")) {
        const params = mediaRange.split(";").slice(1);
        for (const rawParam of params) {
          const eqIdx = rawParam.indexOf("=");
          if (eqIdx <= 0) {
            continue;
          }
          const paramName = rawParam.slice(0, eqIdx).trim().toLowerCase();
          if (paramName !== "version") {
            continue;
          }
          let paramValue = rawParam.slice(eqIdx + 1).trim();
          if (paramValue.length >= 2 && paramValue.startsWith('"') && paramValue.endsWith('"')) {
            paramValue = paramValue.slice(1, -1).trim();
          }
          const normalized = ContractVersionRouter.#normalizeMajorVersion(paramValue);
          if (normalized !== undefined) {
            return normalized;
          }
        }
      }
    }
    return undefined;
  }

  static checkLifecycle(
    contract: ContractDef,
    requestedVersion: string | undefined,
    nowMs = Date.now(),
  ): Result<Readonly<Record<string, string>>, PlatformFault> {
    if (!Number.isFinite(nowMs)) {
      return err(
        createPlatformFault({
          code: "INVALID_LIFECYCLE_TIMESTAMP",
          faultClass: "InternalFault",
          message: "Lifecycle check requires a finite timestamp.",
          retryable: false,
        }),
      );
    }

    const expectedMajor = ContractVersionRouter.extractMajorVersion(contract);
    if (requestedVersion !== undefined) {
      const normalizedRequested =
        ContractVersionRouter.#normalizeMajorVersion(requestedVersion) ?? requestedVersion.trim();
      if (normalizedRequested !== expectedMajor) {
        return err(
          validationFault(
            [
              {
                path: "version",
                code: "UNDECLARED_VERSION",
                message: `Version "${requestedVersion}" is not supported on "${contract.path}" (expected "${expectedMajor}").`,
              },
            ],
            `Unsupported contract version "${requestedVersion}".`,
          ),
        );
      }
    }

    const headers: Record<string, string> = { "x-api-version": expectedMajor };
    if (contract.deprecation !== undefined) {
      const sunsetMs = ContractVersionRouter.#parseIsoTimestamp(contract.deprecation.sunsetAtIso);
      if (sunsetMs === undefined) {
        return err(
          createPlatformFault({
            code: "INVALID_CONTRACT_DEPRECATION",
            faultClass: "InternalFault",
            message: `Contract "${contract.path}" has an invalid sunsetAtIso value.`,
            retryable: false,
          }),
        );
      }

      let deprecatedMs: number | undefined;
      if (contract.deprecation.deprecatedAtIso !== undefined) {
        deprecatedMs = ContractVersionRouter.#parseIsoTimestamp(
          contract.deprecation.deprecatedAtIso,
        );
        if (deprecatedMs === undefined) {
          return err(
            createPlatformFault({
              code: "INVALID_CONTRACT_DEPRECATION",
              faultClass: "InternalFault",
              message: `Contract "${contract.path}" has an invalid deprecatedAtIso value.`,
              retryable: false,
            }),
          );
        }
      }

      const successorPath = contract.deprecation.successorPath;
      if (
        successorPath !== undefined &&
        ContractVersionRouter.#hasUnsafeLinkTargetChars(successorPath)
      ) {
        return err(
          createPlatformFault({
            code: "INVALID_CONTRACT_DEPRECATION",
            faultClass: "InternalFault",
            message: `Contract "${contract.path}" has an invalid successorPath containing forbidden header characters.`,
            retryable: false,
          }),
        );
      }

      const deprecationHeader =
        deprecatedMs === undefined ? "true" : `@${Math.floor(deprecatedMs / 1000)}`;
      const sunsetHeader = new Date(sunsetMs).toUTCString();
      const linkHeader =
        successorPath === undefined ? undefined : `<${successorPath}>; rel="successor-version"`;

      headers["deprecation"] = deprecationHeader;
      headers["sunset"] = sunsetHeader;
      if (linkHeader !== undefined) {
        headers["link"] = linkHeader;
      }

      if (nowMs >= sunsetMs) {
        return err(
          createPlatformFault({
            code: "VERSION_EXPIRED",
            faultClass: "ValidationFault",
            message: `API contract version "${expectedMajor}" for "${contract.path}" has expired.`,
            retryable: false,
            fieldErrors: [
              {
                path: "version",
                code: "VERSION_EXPIRED",
                message: `Contract "${contract.path}" reached sunset on ${contract.deprecation.sunsetAtIso}.`,
              },
            ],
            details: {
              headers,
              sunset: sunsetHeader,
              ...(linkHeader === undefined ? {} : { link: linkHeader }),
              ...(successorPath === undefined ? {} : { successorPath }),
            },
          }),
        );
      }
    }
    return ok(headers);
  }

  static #normalizeMajorVersion(raw: string): string | undefined {
    const trimmed = raw.trim();
    const match = ContractVersionRouter.#majorVersionRegex.exec(trimmed);
    const major = match?.[1];
    return major === undefined ? undefined : `v${major}`;
  }

  static #extractVersionFromPath(path: string): string | undefined {
    const pathname = path.split(/[?#]/, 1)[0] ?? path;
    const match = ContractVersionRouter.#pathVersionRegex.exec(pathname);
    const major = match?.[1];
    return major === undefined ? undefined : `v${major}`;
  }

  static #getHeaderCaseInsensitive(
    headers: Readonly<Record<string, string>>,
    targetLower: string,
  ): string | undefined {
    const direct = headers[targetLower];
    if (direct !== undefined) {
      return direct;
    }
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === targetLower) {
        return value;
      }
    }
    return undefined;
  }

  static #parseIsoTimestamp(raw: string): number | undefined {
    const trimmed = raw.trim();
    if (trimmed.length === 0 || !ContractVersionRouter.#isoDateRegex.test(trimmed)) {
      return undefined;
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  static #hasUnsafeLinkTargetChars(value: string): boolean {
    if (value.trim().length === 0) {
      return true;
    }
    for (let idx = 0; idx < value.length; idx += 1) {
      const code = value.charCodeAt(idx);
      if (code <= 31 || code === 127 || code === 62) {
        return true;
      }
    }
    return false;
  }
}
