import type { SecretRef } from "../types/secret_ref.js";

export function secretRef(secretPath: string): SecretRef {
  if (secretPath.trim().length === 0) {
    throw new TypeError("SecretRef path must be a non-empty string.");
  }
  return Object.freeze({ __secretRef: true, secretPath });
}
