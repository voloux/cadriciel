export interface CryptoEnvelopeHeader {
  readonly version: number;
  readonly suiteId: string;
  readonly keyId: string;
  readonly wrappedDek: Uint8Array;
  readonly nonce: Uint8Array;
  readonly authTag: Uint8Array;
  readonly ciphertext: Uint8Array;
}
