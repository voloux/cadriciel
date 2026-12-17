import { err, ok, validationFault } from "../../result-pipeline/index.js";

import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { ContractDef } from "../types/contract_def.js";

export class ContractVersionRouter {
  static extractMajorVersion(contract: ContractDef): string {
    if (contract.version !== undefined) {
      const major = contract.version.split(".")[0];
      if (major !== undefined && major.length > 0) {
        return major.startsWith("v") ? major : `v${major}`;
      }
    }
    const pathMatch = /^\/(v\d+)\//.exec(contract.path);
    return pathMatch?.[1] ?? "v1";
  }

  static resolveRequestedVersion(input: {
    readonly path: string;
    readonly headers: Readonly<Record<string, string>>;
  }): string | undefined {
    const pathMatch = /^\/(v\d+)\//.exec(input.path);
    if (pathMatch?.[1] !== undefined) {
      return pathMatch[1];
    }
    const apiHeader = input.headers["x-api-version"];
    if (apiHeader !== undefined && apiHeader.trim().length > 0) {
      const trimmed = apiHeader.trim();
      return trimmed.startsWith("v") ? trimmed : `v${trimmed.split(".")[0] ?? trimmed}`;
    }
    const accept = input.headers["accept"];
    if (accept !== undefined) {
      const mediaMatch = /version=(v?\d+)/i.exec(accept);
      if (mediaMatch?.[1] !== undefined) {
        return mediaMatch[1].startsWith("v") ? mediaMatch[1] : `v${mediaMatch[1]}`;
      }
    }
    return undefined;
  }

  static checkLifecycle(
    contract: ContractDef,
    requestedVersion: string | undefined,
    nowMs = Date.now(),
  ): Result<Readonly<Record<string, string>>, PlatformFault> {
    const expectedMajor = ContractVersionRouter.extractMajorVersion(contract);
    if (requestedVersion !== undefined && requestedVersion !== expectedMajor) {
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

    const headers: Record<string, string> = { "x-api-version": expectedMajor };
    if (contract.deprecation !== undefined) {
      const sunsetMs = Date.parse(contract.deprecation.sunsetAtIso);
      if (Number.isFinite(sunsetMs) && nowMs >= sunsetMs) {
        return err(
          validationFault(
            [
              {
                path: "version",
                code: "VERSION_EXPIRED",
                message: `Contract "${contract.path}" reached sunset on ${contract.deprecation.sunsetAtIso}.`,
              },
            ],
            "API contract version has expired.",
          ),
        );
      }
      headers["deprecation"] =
        contract.deprecation.deprecatedAtIso === undefined
          ? "true"
          : `@${Math.floor(Date.parse(contract.deprecation.deprecatedAtIso) / 1000)}`;
      headers["sunset"] = new Date(sunsetMs).toUTCString();
      if (contract.deprecation.successorPath !== undefined) {
        headers["link"] = `<${contract.deprecation.successorPath}>; rel="successor-version"`;
      }
    }
    return ok(headers);
  }
}
