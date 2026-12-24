/** The part of a CSS style that describes a grid. */
export interface NativeGridStyle {
  readonly display?: string | undefined;
  readonly gridTemplateColumns?: string | undefined;
  readonly alignItems?: string | undefined;
  readonly justifyItems?: string | undefined;
  readonly width?: number | string | undefined;
  readonly gap?: number | string | undefined;
  readonly rowGap?: number | string | undefined;
  readonly columnGap?: number | string | undefined;
}
