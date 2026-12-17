import type { QrErrorCorrectionLevel } from "./qr_error_correction_level.js";

export interface QrEncodeOptions {
  readonly version?: number | undefined;
  readonly errorCorrection?: QrErrorCorrectionLevel | undefined;
  readonly quietZone?: number | undefined;
}
