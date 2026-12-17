import type { AdapterCapabilities, CapabilityName } from "../../ports/index.js";
import type { CapabilityRequirementMap } from "../types/capability_requirement_map.js";
import type { CapabilityVerificationReport } from "../types/capability_verification_report.js";

export class CapabilityNegotiator {
  static verify(input: {
    readonly adapters: {
      readonly database?: { readonly name: string; readonly capabilities: AdapterCapabilities };
      readonly cache?: { readonly name: string; readonly capabilities: AdapterCapabilities };
      readonly broker?: { readonly name: string; readonly capabilities: AdapterCapabilities };
      readonly crypto?: { readonly name: string; readonly capabilities: AdapterCapabilities };
      readonly transport?: { readonly name: string; readonly capabilities: AdapterCapabilities };
    };
    readonly requires: CapabilityRequirementMap;
    readonly moduleRequirements?: ReadonlyArray<{
      readonly moduleName: string;
      readonly adapterCategory: "database" | "cache" | "broker" | "crypto" | "transport";
      readonly capabilities: readonly CapabilityName[];
    }>;
  }): CapabilityVerificationReport {
    const diagnostics: string[] = [];
    const categories: ReadonlyArray<keyof CapabilityRequirementMap> = [
      "database",
      "cache",
      "broker",
      "crypto",
      "transport",
    ];

    for (const category of categories) {
      const required = input.requires[category] ?? [];
      const adapter = input.adapters[category];
      for (const cap of required) {
        if (adapter === undefined) {
          diagnostics.push(
            `Required capability "${cap}" on "${category}" cannot be verified because no ${category} adapter is configured.`,
          );
        } else if (adapter.capabilities[cap] !== true) {
          diagnostics.push(
            `Adapter "${adapter.name}" (${category}) does not support required capability "${cap}".`,
          );
        }
      }
    }

    for (const mod of input.moduleRequirements ?? []) {
      const adapter = input.adapters[mod.adapterCategory];
      for (const cap of mod.capabilities) {
        if (adapter === undefined) {
          diagnostics.push(
            `Module "${mod.moduleName}" requires "${cap}" on "${mod.adapterCategory}", but no adapter is bound.`,
          );
        } else if (adapter.capabilities[cap] !== true) {
          diagnostics.push(
            `Module "${mod.moduleName}" requires "${cap}", which is unsupported by adapter "${adapter.name}".`,
          );
        }
      }
    }

    return { satisfied: diagnostics.length === 0, diagnostics };
  }
}
