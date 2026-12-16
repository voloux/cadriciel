import type { QrErrorCorrection } from "../types/qr-error-correction.js";

/**
 * Byte-mode payload capacity of the largest symbol `encodeQrMatrix` can build (version 6): total
 * data codewords minus the 2 codewords used by the mode indicator and length header. The encoder
 * truncates anything longer, which would silently encode a different value.
 */
export const qrMaxPayloadBytes: Readonly<Record<QrErrorCorrection, number>> = {
  L: 134,
  M: 106,
  Q: 74,
  H: 58,
};
