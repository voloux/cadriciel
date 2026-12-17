import type { VolouxConfig } from "@voloux/ui/config";

import type { FlatConfigControls } from "../../../types/flat_config_controls.js";
import type { StorybookBackdropMode } from "../../../types/storybook_backdrop_mode.js";

export interface StoryStageState {
  readonly controls: FlatConfigControls;
  readonly backdropPreference: StorybookBackdropMode;
  readonly activeConfig: VolouxConfig;
  readonly effectiveBackdrop: "canvas" | "ambient-mesh";
  readonly direction: "ltr" | "rtl" | "auto";
}
