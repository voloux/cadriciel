import type { QrErrorCorrection } from "./qr_error_correction.js";

export interface QrCodeOptions {
  readonly value: string;
  readonly size: number;
  readonly errorCorrection?: QrErrorCorrection | undefined;
  readonly rounded: boolean;
  readonly hasLogo: boolean;
  readonly foregroundColor: string;
  readonly backgroundColor: string;
  readonly quietZone: number;
  readonly ariaLabel?: string | undefined;
}
