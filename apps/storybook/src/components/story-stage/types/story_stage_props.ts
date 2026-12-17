import type { ReactNode } from "react";

import type { VolouxPreset } from "@voloux/ui/config";

import type { StorybookBackdropMode } from "../../../types/storybook_backdrop_mode.js";
import type { StorybookToolbarContrast } from "../../../types/storybook_toolbar_contrast.js";
import type { StorybookToolbarMotionProfile } from "../../../types/storybook_toolbar_motion_profile.js";

export interface StoryStageProps {
  readonly preset: VolouxPreset;
  readonly scheme: "system" | "light" | "dark";
  readonly contrast: StorybookToolbarContrast;
  readonly density: "compact" | "comfortable" | "spacious";
  readonly direction: "ltr" | "rtl" | "auto";
  readonly motionProfile: StorybookToolbarMotionProfile;
  readonly backdrop: StorybookBackdropMode;
  readonly viewMode?: "story" | "docs" | undefined;
  readonly fullWidth?: boolean | undefined;
  readonly children: ReactNode;
}
