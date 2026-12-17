import { InMemoryPqcCryptoAdapter } from "../adapters/in_memory_pqc_crypto_adapter.js";

import type { KmsPqcCryptoConfig } from "../types/kms_pqc_crypto_config.js";
import type { PqcSecurityMode } from "../types/pqc_security_mode.js";

export function inMemoryPqcCrypto(options?: {
  readonly mode?: PqcSecurityMode;
  readonly allowNode22Shim?: boolean;
  readonly profiles?: KmsPqcCryptoConfig["profiles"];
  readonly dekCache?: KmsPqcCryptoConfig["dekCache"];
  readonly blindIndex?: KmsPqcCryptoConfig["blindIndex"];
  readonly maxRetainedKeyVersions?: number;
}): InMemoryPqcCryptoAdapter {
  return new InMemoryPqcCryptoAdapter(options);
}
