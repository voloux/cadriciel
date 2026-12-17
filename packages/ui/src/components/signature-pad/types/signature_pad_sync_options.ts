export interface SignaturePadSyncOptions {
  readonly width: number;
  readonly height: number;
  readonly minStrokeWidth: number;
  readonly maxStrokeWidth: number;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly onChange?: ((paths: readonly string[]) => void) | undefined;
  readonly onExport?: ((svgPaths: readonly string[]) => void) | undefined;
}
