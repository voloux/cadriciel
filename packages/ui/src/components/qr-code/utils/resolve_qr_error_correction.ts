import { qrMaxPayloadBytes } from "../constants/qr_max_payload_bytes.js";

import type { QrErrorCorrection } from "../types/qr_error_correction.js";

export function resolveQrErrorCorrection(
  payloadBytes: number,
  requested: QrErrorCorrection,
): QrErrorCorrection | null {
  const levelsByRedundancy: readonly QrErrorCorrection[] = ["H", "Q", "M", "L"];
  const startIndex = levelsByRedundancy.indexOf(requested);
  for (const level of levelsByRedundancy.slice(Math.max(0, startIndex))) {
    if (payloadBytes <= qrMaxPayloadBytes[level]) {
      return level;
    }
  }
  return null;
}
