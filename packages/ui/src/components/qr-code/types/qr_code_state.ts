import type { PresentationState } from "@voloux/ui/core";

import type { QrErrorCorrection } from "./qr_error_correction.js";
import type { QrVectorPath } from "./qr_vector_path.js";

export interface QrCodeState extends PresentationState {
  readonly value: string;
  readonly safeSize: number;
  readonly requestedCorrection: QrErrorCorrection;
  readonly resolvedCorrection: QrErrorCorrection | null;
  readonly isOverCapacity: boolean;
  readonly showLogo: boolean;
  readonly foregroundColor: string;
  readonly backgroundColor: string;
  readonly resolvedAriaLabel: string;
  readonly paths: readonly QrVectorPath[];
}
