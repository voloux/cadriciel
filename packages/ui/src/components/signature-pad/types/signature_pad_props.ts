import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface SignaturePadProps {
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  readonly minStrokeWidth?: number | undefined;
  readonly maxStrokeWidth?: number | undefined;
  readonly strokeColor?: string | undefined;
  readonly showBaseline?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onChange?: ((paths: readonly string[]) => void) | undefined;
  readonly onExport?: ((svgPaths: readonly string[]) => void) | undefined;
}
