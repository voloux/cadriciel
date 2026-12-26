import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { VideoLayout } from "./video_layout.js";
import type { VideoPlayerState } from "./video_player_state.js";

export interface VideoPlayerStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: Readonly<VideoPlayerState>;
  readonly layout: VideoLayout;
  readonly style?: PrimitiveStyle | undefined;
}
