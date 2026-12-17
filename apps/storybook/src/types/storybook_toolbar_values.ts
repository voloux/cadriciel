import type { VolouxPreset } from "@voloux/ui/config";

import type { StorybookBackdropMode } from "./storybook_backdrop_mode.js";
import type { StorybookToolbarContrast } from "./storybook_toolbar_contrast.js";
import type { StorybookToolbarMotionProfile } from "./storybook_toolbar_motion_profile.js";

export interface StorybookToolbarValues {
  readonly preset: VolouxPreset;
  readonly scheme: "system" | "light" | "dark";
  readonly contrast: StorybookToolbarContrast;
  readonly density: "compact" | "comfortable" | "spacious";
  readonly direction: "ltr" | "rtl" | "auto";
  readonly motionProfile: StorybookToolbarMotionProfile;
  readonly backdrop: StorybookBackdropMode;
}
