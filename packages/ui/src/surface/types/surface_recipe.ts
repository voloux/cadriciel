export interface SurfaceRecipe {
  readonly backgroundColor: string;
  readonly foregroundColor: string;
  readonly borderColor: string;
  readonly borderWidth: number;
  readonly borderStyle:
    | "solid"
    | "hairline"
    | "inner-glow"
    | "gradient-rim"
    | "top-highlight"
    | "neon-edge"
    | "bevel"
    | "none";
  readonly backdropBlur: number;
  readonly backdropSaturation: number;
  readonly specularGradient: string | null;
  readonly fresnelRimGradient: string | null;
  readonly boxShadow: string;
  readonly elevationShadowOffset: { readonly width: number; readonly height: number };
  readonly elevationShadowRadius: number;
  readonly elevationShadowOpacity: number;
  readonly noiseOpacity: number;
  readonly grainScale: number;
  readonly focusRingShadow: string | null;
  readonly transformScale: number;
  readonly transformTranslateX: number;
  readonly transformTranslateY: number;
  readonly opacity: number;
  readonly borderRadius: number;
  readonly innerRadius: number;
}
