import type { PqcSecurityMode } from "./pqc_security_mode.js";

export interface CryptoProfileConfig {
  readonly algorithm?:
    | "ML-DSA-44"
    | "ML-DSA-65"
    | "ML-DSA-87"
    | "SLH-DSA-SHA2-128s"
    | "SLH-DSA-SHA2-128f";
  readonly kem?: "ML-KEM-512" | "ML-KEM-768" | "ML-KEM-1024";
  readonly cipher?: "AES-256-GCM";
  readonly mode?: PqcSecurityMode;
  readonly rotationDays?: number;
  readonly opaqueFallbackThresholdBytes?: number;
}
