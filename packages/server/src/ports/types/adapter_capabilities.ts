import type { CapabilityName } from "./capability_name.js";

export type AdapterCapabilities = Readonly<Partial<Record<CapabilityName, boolean>>>;
