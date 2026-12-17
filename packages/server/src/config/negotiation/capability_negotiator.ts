import type { AdapterCapabilities, CapabilityName } from "../../ports/index.js";
import type { CapabilityRequirementMap } from "../types/capability_requirement_map.js";
import type { CapabilityVerificationReport } from "../types/capability_verification_report.js";
import type { CapabilityViolation } from "../types/capability_violation.js";

export class CapabilityNegotiator {
  static verify(input: {
    readonly adapters: Readonly<
      Record<
        string,
        { readonly name: string; readonly capabilities: AdapterCapabilities } | undefined
      >
    >;
    readonly requires: CapabilityRequirementMap;
    readonly preferred?: CapabilityRequirementMap | undefined;
    readonly moduleRequirements?: ReadonlyArray<{
      readonly moduleName: string;
      readonly adapterCategory: string;
      readonly capabilities: readonly CapabilityName[];
      readonly preferred?: readonly CapabilityName[] | undefined;
    }>;
  }): CapabilityVerificationReport {
    const diagnostics: string[] = [];
    const seenDiagnostics = new Set<string>();
    const warnings: string[] = [];
    const seenWarnings = new Set<string>();
    const violations: CapabilityViolation[] = [];
    const seenViolationKeys = new Set<string>();

    const recordViolation = (violation: CapabilityViolation): void => {
      const key = `${violation.moduleName ?? ""}::${violation.category}::${violation.capability}::${violation.reason}`;
      if (!seenViolationKeys.has(key)) {
        seenViolationKeys.add(key);
        violations.push(violation);
      }
      if (!seenDiagnostics.has(violation.message)) {
        seenDiagnostics.add(violation.message);
        diagnostics.push(violation.message);
      }
    };

    const recordWarning = (message: string): void => {
      if (!seenWarnings.has(message)) {
        seenWarnings.add(message);
        warnings.push(message);
      }
    };

    for (const [category, required] of Object.entries(input.requires)) {
      if (required === undefined) {
        continue;
      }
      const adapter = Object.hasOwn(input.adapters, category)
        ? input.adapters[category]
        : undefined;
      for (const cap of required) {
        if (adapter === undefined) {
          recordViolation({
            category,
            capability: cap,
            reason: "missing_adapter",
            message: `Required capability "${cap}" on "${category}" cannot be verified because no ${category} adapter is configured.`,
          });
        } else if (adapter.capabilities[cap] !== true) {
          recordViolation({
            category,
            capability: cap,
            reason: "unsupported_capability",
            adapterName: adapter.name,
            message: `Adapter "${adapter.name}" (${category}) does not support required capability "${cap}".`,
          });
        }
      }
    }

    for (const [category, preferredCaps] of Object.entries(input.preferred ?? {})) {
      if (preferredCaps === undefined) {
        continue;
      }
      const adapter = Object.hasOwn(input.adapters, category)
        ? input.adapters[category]
        : undefined;
      for (const cap of preferredCaps) {
        if (adapter === undefined) {
          recordWarning(
            `Preferred capability "${cap}" on "${category}" cannot be verified because no ${category} adapter is configured.`,
          );
        } else if (adapter.capabilities[cap] !== true) {
          recordWarning(
            `Adapter "${adapter.name}" (${category}) does not support preferred capability "${cap}".`,
          );
        }
      }
    }

    for (const mod of input.moduleRequirements ?? []) {
      const adapter = Object.hasOwn(input.adapters, mod.adapterCategory)
        ? input.adapters[mod.adapterCategory]
        : undefined;
      for (const cap of mod.capabilities) {
        if (adapter === undefined) {
          recordViolation({
            category: mod.adapterCategory,
            capability: cap,
            reason: "missing_adapter",
            moduleName: mod.moduleName,
            message: `Module "${mod.moduleName}" requires "${cap}" on "${mod.adapterCategory}", but no adapter is bound.`,
          });
        } else if (adapter.capabilities[cap] !== true) {
          recordViolation({
            category: mod.adapterCategory,
            capability: cap,
            reason: "unsupported_capability",
            adapterName: adapter.name,
            moduleName: mod.moduleName,
            message: `Module "${mod.moduleName}" requires "${cap}", which is unsupported by adapter "${adapter.name}".`,
          });
        }
      }
      for (const cap of mod.preferred ?? []) {
        if (adapter === undefined) {
          recordWarning(
            `Module "${mod.moduleName}" prefers "${cap}" on "${mod.adapterCategory}", but no adapter is bound.`,
          );
        } else if (adapter.capabilities[cap] !== true) {
          recordWarning(
            `Module "${mod.moduleName}" prefers "${cap}", which is unsupported by adapter "${adapter.name}".`,
          );
        }
      }
    }

    return { satisfied: diagnostics.length === 0, diagnostics, warnings, violations };
  }
}
