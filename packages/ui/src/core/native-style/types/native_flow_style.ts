/** The properties that decide how a container places its content and whether it has its own size. */
export interface NativeFlowStyle {
  readonly alignItems?: string | undefined;
  readonly alignSelf?: string | undefined;
  readonly aspectRatio?: number | string | undefined;
  readonly bottom?: number | string | undefined;
  readonly display?: string | undefined;
  readonly flex?: number | string | undefined;
  readonly flexDirection?: string | undefined;
  readonly flexGrow?: number | string | undefined;
  readonly flexWrap?: string | undefined;
  readonly height?: number | string | undefined;
  readonly inset?: number | string | undefined;
  readonly insetBlock?: number | string | undefined;
  readonly insetBlockEnd?: number | string | undefined;
  readonly insetBlockStart?: number | string | undefined;
  readonly insetInline?: number | string | undefined;
  readonly insetInlineEnd?: number | string | undefined;
  readonly insetInlineStart?: number | string | undefined;
  readonly justifyItems?: string | undefined;
  readonly justifySelf?: string | undefined;
  readonly left?: number | string | undefined;
  readonly minHeight?: number | string | undefined;
  readonly minWidth?: number | string | undefined;
  readonly overflow?: string | undefined;
  readonly overflowX?: string | undefined;
  readonly overflowY?: string | undefined;
  readonly position?: string | undefined;
  readonly right?: number | string | undefined;
  readonly top?: number | string | undefined;
  readonly width?: number | string | undefined;
}
