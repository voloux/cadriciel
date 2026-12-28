export interface SplitWebStyles {
  readonly buttonLayout: Record<string, unknown>;
  readonly display: string | undefined;
  readonly hasWidth: boolean;
  readonly hasHeight: boolean;
  readonly isStretchable: boolean;
  readonly hasOverflow: boolean;
  readonly strippedFrameStyle: Record<string, unknown> | undefined;
}
