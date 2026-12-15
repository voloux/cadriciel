export interface InteractionAxisConfig {
  readonly press?:
    | {
        readonly scale?: number | undefined;
        readonly opacity?: number | undefined;
        readonly effect?: "ripple" | "tint" | "specular-shift" | "indent" | "none" | undefined;
      }
    | undefined;
  readonly hover?:
    | {
        readonly lift?: number | undefined;
        readonly glow?: number | undefined;
        readonly magnetism?: number | undefined;
      }
    | undefined;
  readonly focusRing?:
    | {
        readonly width?: number | undefined;
        readonly offset?: number | undefined;
        readonly style?: "solid" | "glow" | "double" | undefined;
        readonly visibility?: "keyboard-only" | "always" | undefined;
      }
    | undefined;
  readonly haptics?:
    | {
        readonly enabled?: boolean | undefined;
        readonly intensity?: "subtle" | "standard" | "crisp" | undefined;
      }
    | undefined;
  readonly audio?:
    | {
        readonly enabled?: boolean | undefined;
        readonly profile?: "none" | "subtle" | "tactile" | undefined;
      }
    | undefined;
}
