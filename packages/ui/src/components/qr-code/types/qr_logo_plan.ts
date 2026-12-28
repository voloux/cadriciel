import type { QrErrorCorrection } from "./qr_error_correction.js";

export interface QrLogoPlan {
  readonly errorCorrection: QrErrorCorrection;
  /** The size of the code: version 1 has 21 modules on each side, and every further one 4 more. */
  readonly version: number;
  /** Side of the free square in the middle, in modules. */
  readonly clearedModules: number;
  /** Side of the logo as a share of the whole code with its quiet zone. */
  readonly logoShare: number;
}
