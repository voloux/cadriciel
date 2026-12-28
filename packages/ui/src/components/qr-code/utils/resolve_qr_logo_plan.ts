import { qrLogoLimits } from "../constants/qr_logo_limits.js";

import type { QrLogoPlan } from "../types/qr_logo_plan.js";

/** Finds a code that can still be read with a logo in its middle, or `null` for long contents. */
export function resolveQrLogoPlan(payloadBytes: number, quietZone: number): QrLogoPlan | null {
  const limit = qrLogoLimits.find((entry) => payloadBytes <= entry.maxPayloadBytes);
  if (limit === undefined) {
    return null;
  }
  const preferredShare = 0.24;
  const totalCells = 17 + limit.version * 4 + quietZone * 2;
  // All codes have an odd number of modules, and only an odd square is exactly in their middle.
  const coveredModules = Math.ceil(totalCells * preferredShare);
  const clearedModules = Math.min(
    coveredModules % 2 === 0 ? coveredModules + 1 : coveredModules,
    limit.maxClearedModules,
  );
  return {
    errorCorrection: limit.errorCorrection,
    version: limit.version,
    clearedModules,
    logoShare: Math.min(preferredShare, clearedModules / totalCells),
  };
}
