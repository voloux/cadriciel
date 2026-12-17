import { NodePqcCryptoAdapter } from "./node_pqc_crypto_adapter.js";

import type { KmsPqcCryptoConfig } from "../types/kms_pqc_crypto_config.js";
import type { PqcSecurityMode } from "../types/pqc_security_mode.js";

export class InMemoryPqcCryptoAdapter extends NodePqcCryptoAdapter {
  constructor(
    options: {
      readonly mode?: PqcSecurityMode;
      readonly allowNode22Shim?: boolean;
      readonly profiles?: KmsPqcCryptoConfig["profiles"];
      readonly dekCache?: KmsPqcCryptoConfig["dekCache"];
      readonly blindIndex?: KmsPqcCryptoConfig["blindIndex"];
      readonly maxRetainedKeyVersions?: number;
    } = {},
  ) {
    super({
      kmsBackend: "local",
      rootKeyId: "in-memory-root-kek",
      mode: options.mode ?? "pqc-preferred",
      allowNode22Shim: options.allowNode22Shim ?? true,
      ...(options.dekCache === undefined ? {} : { dekCache: options.dekCache }),
      ...(options.blindIndex === undefined ? {} : { blindIndex: options.blindIndex }),
      ...(options.maxRetainedKeyVersions === undefined
        ? {}
        : { maxRetainedKeyVersions: options.maxRetainedKeyVersions }),
      profiles: {
        tokenSigning: {
          algorithm: "ML-DSA-65",
          opaqueFallbackThresholdBytes: 4096,
          ...options.profiles?.tokenSigning,
        },
        auditSigning: { algorithm: "SLH-DSA-SHA2-128s", ...options.profiles?.auditSigning },
        fieldEncryption: {
          kem: "ML-KEM-768",
          cipher: "AES-256-GCM",
          rotationDays: 90,
          ...options.profiles?.fieldEncryption,
        },
        ...(options.profiles?.blindIndex === undefined
          ? {}
          : { blindIndex: options.profiles.blindIndex }),
      },
    });
  }
}
