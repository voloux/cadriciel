import type { QrErrorCorrection } from "../types/qr_error_correction.js";

export const qrMaxPayloadBytes: Readonly<Record<QrErrorCorrection, number>> = {
  L: 134,
  M: 106,
  Q: 74,
  H: 58,
};
