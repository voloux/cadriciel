import type { ReactNode } from "react";

import type { VolouxPreset } from "@voloux/ui/config";

import type { StorybookBackdropMode } from "./storybook-backdrop-mode.js";

export interface StoryStageProps {
  readonly preset: VolouxPreset;
  readonly scheme: "system" | "light" | "dark";
  readonly contrast: "preset" | "standard" | "high" | "apca-strict";
  readonly density: "compact" | "comfortable" | "spacious";
  readonly direction: "ltr" | "rtl" | "auto";
  readonly motionProfile: "preset" | "snappy" | "fluid" | "playful" | "calm" | "instant";
  readonly backdrop: StorybookBackdropMode;
  readonly viewMode?: "story" | "docs" | undefined;
  readonly fullWidth?: boolean | undefined;
  readonly children: ReactNode;
}
