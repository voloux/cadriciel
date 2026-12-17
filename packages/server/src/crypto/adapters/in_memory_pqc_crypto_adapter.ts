import { NodePqcCryptoAdapter } from "./node_pqc_crypto_adapter.js";

import type { PqcSecurityMode } from "../types/pqc_security_mode.js";

export class InMemoryPqcCryptoAdapter extends NodePqcCryptoAdapter {
  constructor(
    options: { readonly mode?: PqcSecurityMode; readonly allowNode22Shim?: boolean } = {},
  ) {
    super({
      kmsBackend: "local",
      rootKeyId: "in-memory-root-kek",
      mode: options.mode ?? "pqc-preferred",
      allowNode22Shim: options.allowNode22Shim ?? true,
      profiles: {
        tokenSigning: { algorithm: "ML-DSA-65", opaqueFallbackThresholdBytes: 4096 },
        auditSigning: { algorithm: "SLH-DSA-SHA2-128s" },
        fieldEncryption: { kem: "ML-KEM-768", cipher: "AES-256-GCM", rotationDays: 90 },
      },
    });
  }
}
