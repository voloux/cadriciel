import { InMemoryPqcCryptoAdapter } from "../adapters/in_memory_pqc_crypto_adapter.js";

import type { PqcSecurityMode } from "../types/pqc_security_mode.js";

export function inMemoryPqcCrypto(options?: {
  readonly mode?: PqcSecurityMode;
  readonly allowNode22Shim?: boolean;
}): InMemoryPqcCryptoAdapter {
  return new InMemoryPqcCryptoAdapter(options);
}
