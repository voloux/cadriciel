import { ValkeyAdapter } from "../adapters/valkey_adapter.js";

import type { ValkeyAdapterConfig } from "../types/valkey_adapter_config.js";

export function valkeyAdapter(config: ValkeyAdapterConfig): ValkeyAdapter {
  return new ValkeyAdapter(config);
}
