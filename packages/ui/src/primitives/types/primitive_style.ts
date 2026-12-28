export interface PrimitiveStyle {
  // Layout
  readonly display?:
    | "flex"
    | "inline-flex"
    | "block"
    | "inline-block"
    | "inline"
    | "grid"
    | "inline-grid"
    | "none"
    | "contents"
    | undefined;
  readonly position?: "static" | "relative" | "absolute" | "fixed" | "sticky" | undefined;
  readonly top?: number | string | undefined;
  readonly right?: number | string | undefined;
  readonly bottom?: number | string | undefined;
  readonly left?: number | string | undefined;
  readonly inset?: number | string | undefined;
  readonly insetInline?: number | string | undefined;
  readonly insetInlineStart?: number | string | undefined;
  readonly insetInlineEnd?: number | string | undefined;
  readonly insetBlock?: number | string | undefined;
  readonly insetBlockStart?: number | string | undefined;
  readonly insetBlockEnd?: number | string | undefined;
  readonly zIndex?: number | undefined;
  readonly overflow?: "visible" | "hidden" | "scroll" | "auto" | undefined;
  readonly overflowX?: "visible" | "hidden" | "scroll" | "auto" | undefined;
  readonly overflowY?: "visible" | "hidden" | "scroll" | "auto" | undefined;
  readonly boxSizing?: "border-box" | "content-box" | undefined;
  readonly width?: number | string | undefined;
  readonly height?: number | string | undefined;
  readonly minWidth?: number | string | undefined;
  /**
   * The room that the content of a flexible item needs, such as its longest word. Browsers measure
   * it by themselves, but React Native would let the item get narrower.
   */
  readonly minContentWidth?: number | undefined;
  readonly minHeight?: number | string | undefined;
  readonly maxWidth?: number | string | undefined;
  readonly maxHeight?: number | string | undefined;
  readonly aspectRatio?: number | string | undefined;

  // Flex
  readonly flex?: number | string | undefined;
  readonly flexGrow?: number | undefined;
  readonly flexShrink?: number | undefined;
  readonly flexBasis?: number | string | undefined;
  readonly flexDirection?: "row" | "row-reverse" | "column" | "column-reverse" | undefined;
  readonly flexWrap?: "nowrap" | "wrap" | "wrap-reverse" | undefined;
  readonly alignItems?: "flex-start" | "flex-end" | "center" | "stretch" | "baseline" | undefined;
  readonly alignSelf?:
    | "auto"
    | "flex-start"
    | "flex-end"
    | "center"
    | "stretch"
    | "baseline"
    | undefined;
  readonly alignContent?:
    | "flex-start"
    | "flex-end"
    | "center"
    | "stretch"
    | "space-between"
    | "space-around"
    | undefined;
  /** With `"safe center"`, content that is too large starts at the start instead of losing it. */
  readonly justifyContent?:
    | "flex-start"
    | "flex-end"
    | "center"
    | "safe center"
    | "space-between"
    | "space-around"
    | "space-evenly"
    | undefined;
  readonly justifyItems?: "start" | "end" | "center" | "stretch" | undefined;
  readonly justifySelf?: "auto" | "start" | "end" | "center" | "stretch" | undefined;
  readonly gap?: number | string | undefined;
  readonly rowGap?: number | string | undefined;
  readonly columnGap?: number | string | undefined;
  readonly order?: number | undefined;

  // Grid
  readonly gridTemplateColumns?: string | undefined;
  readonly gridTemplateRows?: string | undefined;
  readonly gridColumn?: string | undefined;
  readonly gridRow?: string | undefined;
  readonly gridAutoFlow?: "row" | "column" | "dense" | "row dense" | "column dense" | undefined;

  // Spacing
  readonly padding?: number | string | undefined;
  readonly paddingTop?: number | string | undefined;
  readonly paddingRight?: number | string | undefined;
  readonly paddingBottom?: number | string | undefined;
  readonly paddingLeft?: number | string | undefined;
  readonly paddingInline?: number | string | undefined;
  readonly paddingInlineStart?: number | string | undefined;
  readonly paddingInlineEnd?: number | string | undefined;
  readonly paddingBlock?: number | string | undefined;
  readonly paddingBlockStart?: number | string | undefined;
  readonly paddingBlockEnd?: number | string | undefined;
  readonly margin?: number | string | undefined;
  readonly marginTop?: number | string | undefined;
  readonly marginRight?: number | string | undefined;
  readonly marginBottom?: number | string | undefined;
  readonly marginLeft?: number | string | undefined;
  readonly marginInline?: number | string | undefined;
  readonly marginInlineStart?: number | string | undefined;
  readonly marginInlineEnd?: number | string | undefined;
  readonly marginBlock?: number | string | undefined;
  readonly marginBlockStart?: number | string | undefined;
  readonly marginBlockEnd?: number | string | undefined;

  // Color & Background
  readonly backgroundColor?: string | undefined;
  readonly backgroundImage?: string | undefined;
  readonly backgroundOrigin?: "border-box" | "padding-box" | "content-box" | undefined;
  readonly backgroundPosition?: string | undefined;
  readonly backgroundRepeat?:
    | "repeat"
    | "repeat-x"
    | "repeat-y"
    | "no-repeat"
    | "space"
    | "round"
    | undefined;
  readonly backgroundSize?: string | undefined;
  readonly color?: string | undefined;
  readonly colorScheme?: "light" | "dark" | "normal" | undefined;
  readonly opacity?: number | undefined;

  // Typography
  readonly fontFamily?: string | undefined;
  readonly fontSize?: number | string | undefined;
  readonly fontWeight?:
    | "normal"
    | "bold"
    | "100"
    | "200"
    | "300"
    | "400"
    | "500"
    | "600"
    | "700"
    | "800"
    | "900"
    | number
    | undefined;
  readonly fontStyle?: "normal" | "italic" | undefined;
  readonly fontVariantNumeric?: string | undefined;
  readonly fontOpticalSizing?: "auto" | "none" | undefined;
  readonly lineHeight?: number | string | undefined;
  readonly letterSpacing?: number | string | undefined;
  readonly listStyle?: string | undefined;
  readonly textAlign?: "left" | "right" | "center" | "justify" | "start" | "end" | undefined;
  readonly textDecoration?: string | undefined;
  readonly textDecorationColor?: string | undefined;
  readonly textDecorationThickness?: number | string | undefined;
  readonly textOverflow?: string | undefined;
  readonly textUnderlineOffset?: number | string | undefined;
  readonly textTransform?: "none" | "uppercase" | "lowercase" | "capitalize" | undefined;
  readonly textWrap?: "wrap" | "nowrap" | "balance" | "pretty" | undefined;
  readonly whiteSpace?: "normal" | "nowrap" | "pre" | "pre-wrap" | "pre-line" | undefined;
  readonly overflowWrap?: "normal" | "break-word" | "anywhere" | undefined;
  readonly wordBreak?: "normal" | "break-all" | "keep-all" | "break-word" | undefined;

  // Border
  readonly borderWidth?: number | undefined;
  readonly borderTopWidth?: number | undefined;
  readonly borderRightWidth?: number | undefined;
  readonly borderBottomWidth?: number | undefined;
  readonly borderLeftWidth?: number | undefined;
  readonly borderInlineStartWidth?: number | undefined;
  readonly borderInlineEndWidth?: number | undefined;
  readonly borderBlockStartWidth?: number | undefined;
  readonly borderBlockEndWidth?: number | undefined;
  readonly borderStyle?: "none" | "solid" | "dashed" | "dotted" | undefined;
  readonly borderTopStyle?: "none" | "solid" | "dashed" | "dotted" | undefined;
  readonly borderRightStyle?: "none" | "solid" | "dashed" | "dotted" | undefined;
  readonly borderBottomStyle?: "none" | "solid" | "dashed" | "dotted" | undefined;
  readonly borderLeftStyle?: "none" | "solid" | "dashed" | "dotted" | undefined;
  readonly borderInlineStartStyle?: "none" | "solid" | "dashed" | "dotted" | undefined;
  readonly borderInlineEndStyle?: "none" | "solid" | "dashed" | "dotted" | undefined;
  readonly borderBlockStartStyle?: "none" | "solid" | "dashed" | "dotted" | undefined;
  readonly borderBlockEndStyle?: "none" | "solid" | "dashed" | "dotted" | undefined;
  readonly borderColor?: string | undefined;
  readonly borderTopColor?: string | undefined;
  readonly borderRightColor?: string | undefined;
  readonly borderBottomColor?: string | undefined;
  readonly borderLeftColor?: string | undefined;
  readonly borderInlineStartColor?: string | undefined;
  readonly borderInlineEndColor?: string | undefined;
  readonly borderBlockStartColor?: string | undefined;
  readonly borderBlockEndColor?: string | undefined;
  readonly borderRadius?: number | string | undefined;
  readonly borderTopLeftRadius?: number | string | undefined;
  readonly borderTopRightRadius?: number | string | undefined;
  readonly borderBottomLeftRadius?: number | string | undefined;
  readonly borderBottomRightRadius?: number | string | undefined;
  readonly borderStartStartRadius?: number | string | undefined;
  readonly borderStartEndRadius?: number | string | undefined;
  readonly borderEndStartRadius?: number | string | undefined;
  readonly borderEndEndRadius?: number | string | undefined;
  readonly outline?: string | undefined;
  readonly outlineWidth?: number | string | undefined;
  readonly outlineStyle?: "none" | "solid" | "dashed" | "dotted" | "double" | "auto" | undefined;
  readonly outlineOffset?: number | string | undefined;

  // Shadow & Visual Effects
  readonly animation?: string | undefined;
  readonly animationDelay?: string | undefined;
  readonly animationFillMode?: string | undefined;
  readonly animationPlayState?: "running" | "paused" | undefined;
  readonly boxShadow?: string | undefined;
  readonly backdropFilter?: string | undefined;
  readonly WebkitBackdropFilter?: string | undefined;
  readonly maskImage?: string | undefined;
  readonly WebkitMaskImage?: string | undefined;
  readonly maskComposite?: "add" | "subtract" | "intersect" | "exclude" | undefined;
  readonly WebkitMaskComposite?: string | undefined;
  readonly boxDecorationBreak?: "slice" | "clone" | undefined;
  readonly WebkitBoxDecorationBreak?: "slice" | "clone" | undefined;
  readonly WebkitAppRegion?: "drag" | "no-drag" | undefined;
  readonly resize?: "none" | "both" | "horizontal" | "vertical" | undefined;
  readonly clipPath?: string | undefined;
  readonly filter?: string | undefined;
  readonly perspective?: number | string | undefined;
  readonly transform?: string | undefined;
  readonly transformOrigin?: string | undefined;
  readonly transition?: string | undefined;
  readonly willChange?: string | undefined;
  readonly touchAction?: string | undefined;
  readonly scrollBehavior?: "auto" | "smooth" | undefined;
  /** Room for something that covers the top of a scroll area, such as a sticky header. */
  readonly scrollPaddingTop?: number | string | undefined;
  readonly scrollPaddingBottom?: number | string | undefined;
  readonly scrollPaddingInlineStart?: number | string | undefined;
  readonly scrollPaddingInlineEnd?: number | string | undefined;
  readonly scrollbarWidth?: "auto" | "thin" | "none" | undefined;
  readonly cursor?:
    | "auto"
    | "default"
    | "pointer"
    | "not-allowed"
    | "text"
    | "crosshair"
    | "grab"
    | "grabbing"
    | "move"
    | "wait"
    | "ew-resize"
    | "ns-resize"
    | "col-resize"
    | "row-resize"
    | "nwse-resize"
    | "nesw-resize"
    | undefined;
  readonly userSelect?: "none" | "auto" | "text" | "all" | undefined;
  readonly pointerEvents?: "auto" | "none" | undefined;
  readonly visibility?: "visible" | "hidden" | undefined;
  readonly verticalAlign?: string | number | undefined;
  readonly objectFit?: "contain" | "cover" | "fill" | "none" | "scale-down" | undefined;
  readonly containerType?: "normal" | "size" | "inline-size" | undefined;
  readonly containerName?: string | undefined;
  readonly fieldSizing?: "fixed" | "content" | undefined;
  readonly anchorName?: string | undefined;
  readonly positionAnchor?: string | undefined;
  readonly positionTryFallbacks?: string | undefined;
  readonly interpolateSize?: "numeric-only" | "allow-keywords" | undefined;
}
