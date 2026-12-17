import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ContainerProps } from "./container_props.js";

export interface ContainerStyleInput {
  readonly props: ContainerProps;
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly reducedMotion: boolean;
}
