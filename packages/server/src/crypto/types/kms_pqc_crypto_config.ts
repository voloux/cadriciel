import type { CryptoProfileConfig } from "./crypto_profile_config.js";
import type { PqcSecurityMode } from "./pqc_security_mode.js";

export interface KmsPqcCryptoConfig {
  readonly kmsBackend: "aws-kms" | "gcp-kms" | "azure-key-vault" | "vault" | "pkcs11-hsm" | "local";
  readonly rootKeyId: string | { readonly secretPath: string };
  readonly mode?: PqcSecurityMode;
  readonly allowNode22Shim?: boolean;
  readonly profiles: {
    readonly tokenSigning?: CryptoProfileConfig;
    readonly auditSigning?: CryptoProfileConfig;
    readonly fieldEncryption?: CryptoProfileConfig;
    readonly blindIndex?: CryptoProfileConfig;
  };
}
