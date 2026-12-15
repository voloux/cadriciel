import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { QrErrorCorrection } from "./qr-error-correction.js";

export interface QrCodeProps {
  readonly value: string;
  readonly size?: number | undefined;
  readonly errorCorrection?: QrErrorCorrection | undefined;
  readonly rounded?: boolean | undefined;
  readonly logo?: ReactNode | undefined;
  readonly foregroundColor?: string | undefined;
  readonly backgroundColor?: string | undefined;
  readonly quietZone?: number | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
