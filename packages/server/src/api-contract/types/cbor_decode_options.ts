export interface CborDecodeOptions {
  readonly maxDepth?: number;
  readonly maxBytes?: number;
  readonly maxContainerLength?: number;
  readonly allowTrailingBytes?: boolean;
  readonly allowBigInt?: boolean;
  readonly rejectDuplicateKeys?: boolean;
}
