import { NodePqcCryptoAdapter } from "../adapters/node_pqc_crypto_adapter.js";

import type { KmsPqcCryptoConfig } from "../types/kms_pqc_crypto_config.js";

export function kmsPqcCryptoProvider(config: KmsPqcCryptoConfig): NodePqcCryptoAdapter {
  return new NodePqcCryptoAdapter(config);
}
