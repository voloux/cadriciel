import type { CborDecodeOptions } from "./cbor_decode_options.js";

export interface WireDeserializeOptions {
  readonly maxBodyBytes?: number;
  readonly cbor?: CborDecodeOptions;
}
