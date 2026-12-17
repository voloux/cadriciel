import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ImageCropperState } from "./image_cropper_state.js";

export interface ImageCropperStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: Readonly<ImageCropperState>;
  readonly isDragging: boolean;
  readonly isActiveManipulation: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
