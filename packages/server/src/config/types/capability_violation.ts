import type { CapabilityName } from "../../ports/index.js";

export interface CapabilityViolation {
  readonly category: string;
  readonly capability: CapabilityName;
  readonly reason: "missing_adapter" | "unsupported_capability";
  readonly adapterName?: string | undefined;
  readonly moduleName?: string | undefined;
  readonly message: string;
}
