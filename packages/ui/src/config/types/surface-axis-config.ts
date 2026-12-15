export interface SurfaceAxisConfig {
  readonly material?:
    | "matte"
    | "frosted"
    | "liquid-glass"
    | "metallic"
    | "paper"
    | "clay"
    | "crt-matte"
    | undefined;
  readonly translucency?:
    | {
        readonly opacity?: number | undefined;
        readonly blur?: number | undefined;
        readonly saturation?: number | undefined;
        readonly tintStrength?: number | undefined;
      }
    | undefined;
  readonly refraction?:
    | {
        readonly index?: number | undefined;
        readonly specularIntensity?: number | undefined;
        readonly fresnelEdge?: number | undefined;
        readonly chromaticAberration?: number | undefined;
        readonly lightAngle?: number | "pointer-reactive" | "gyro-reactive" | undefined;
      }
    | undefined;
  readonly border?:
    | {
        readonly width?: number | undefined;
        readonly style?:
          | "solid"
          | "hairline"
          | "inner-glow"
          | "gradient-rim"
          | "top-highlight"
          | "neon-edge"
          | "bevel"
          | "none"
          | undefined;
        readonly opacity?: number | undefined;
        readonly colorMode?: "subtle" | "strong" | "foreground" | "tone" | undefined;
      }
    | undefined;
  readonly elevation?:
    | {
        readonly model?:
          | "none"
          | "layered-shadow"
          | "ambient-glow"
          | "neumorphic-dual"
          | "hard-offset"
          | "clay-puff"
          | "bevel-tactile"
          | "neon-glow"
          | "bottom-lip"
          | undefined;
        readonly intensity?: number | undefined;
        readonly offsetScale?: number | undefined;
        readonly shadowTint?: "neutral" | "tone" | "foreground" | "brand" | undefined;
      }
    | undefined;
  readonly texture?:
    | { readonly noiseOpacity?: number | undefined; readonly grainScale?: number | undefined }
    | undefined;
}
