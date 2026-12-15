export interface SurfaceAxisConfig {
  readonly material?: "matte" | "frosted" | "liquid-glass" | "metallic" | "paper" | undefined;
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
        readonly style?: "solid" | "hairline" | "inner-glow" | "gradient-rim" | "none" | undefined;
        readonly opacity?: number | undefined;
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
          | undefined;
        readonly intensity?: number | undefined;
        readonly offsetScale?: number | undefined;
      }
    | undefined;
  readonly texture?:
    | { readonly noiseOpacity?: number | undefined; readonly grainScale?: number | undefined }
    | undefined;
}
