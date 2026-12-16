import { qrMaxPayloadBytes } from "../constants/qr-max-payload-bytes.js";

import type { QrErrorCorrection } from "../types/qr-error-correction.js";

const LEVELS_BY_REDUNDANCY: readonly QrErrorCorrection[] = ["H", "Q", "M", "L"];

/**
 * Returns the requested level when the payload fits, otherwise the most redundant level that still
 * holds the whole payload, or `null` when it cannot be encoded without truncation.
 */
export function resolveQrErrorCorrection(
  payloadBytes: number,
  requested: QrErrorCorrection,
): QrErrorCorrection | null {
  const startIndex = LEVELS_BY_REDUNDANCY.indexOf(requested);
  for (const level of LEVELS_BY_REDUNDANCY.slice(Math.max(0, startIndex))) {
    if (payloadBytes <= qrMaxPayloadBytes[level]) {
      return level;
    }
  }
  return null;
}
