import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ImageState } from "./image_state.js";

export interface ImageStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: Readonly<ImageState>;
  readonly width: number | string;
  readonly height?: number | string | undefined;
  readonly aspectRatio?: number | string | undefined;
  readonly placeholderColor?: string | undefined;
  readonly radius?: number | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
