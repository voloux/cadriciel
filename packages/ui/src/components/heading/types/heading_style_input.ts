import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { HeadingProps } from "./heading_props.js";

export interface HeadingStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly level: NonNullable<HeadingProps["level"]>;
  readonly size?: HeadingProps["size"];
  readonly tone?: SemanticTone | undefined;
  readonly align?: HeadingProps["align"];
  readonly style?: PrimitiveStyle | undefined;
  readonly anchorVisible: boolean;
  readonly copied: boolean;
  readonly reducedMotion: boolean;
}
