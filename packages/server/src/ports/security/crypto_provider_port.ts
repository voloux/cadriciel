import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AdapterCapabilities } from "../types/adapter_capabilities.js";

export interface CryptoProviderPort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities;
  readonly ping?: (signal?: AbortSignal) => Promise<Result<void, PlatformFault>>;
  readonly encryptEnvelope: (
    profile: string,
    plaintext: Uint8Array,
    aad?: Uint8Array,
  ) => Promise<Result<Uint8Array, PlatformFault>>;
  readonly decryptEnvelope: (
    profile: string,
    envelope: Uint8Array,
    aad?: Uint8Array,
  ) => Promise<Result<Uint8Array, PlatformFault>>;
  readonly reEncryptIfStale: (
    profile: string,
    envelope: Uint8Array,
    aad?: Uint8Array,
  ) => Promise<Result<{ readonly envelope: Uint8Array; readonly rotated: boolean }, PlatformFault>>;
  readonly computeBlindIndex: (
    profile: string,
    value: string,
  ) => Promise<Result<string, PlatformFault>>;
  readonly sign: (
    profile: string,
    payload: Uint8Array,
  ) => Promise<
    Result<
      { readonly signature: Uint8Array; readonly algorithm: string; readonly keyId: string },
      PlatformFault
    >
  >;
  readonly verify: (
    profile: string,
    payload: Uint8Array,
    signature: Uint8Array,
    keyId?: string,
  ) => Promise<Result<boolean, PlatformFault>>;
  readonly rotateKey: (
    profile: string,
  ) => Promise<Result<{ readonly newKeyId: string }, PlatformFault>>;
  readonly selfTest: () => Promise<Result<void, PlatformFault>>;
  readonly getProfileStatus: (profile: string) => {
    readonly activeKeyId: string;
    readonly algorithm: string;
    readonly shimActive: boolean;
  };
  readonly dispose?: () => Promise<void> | void;
}
