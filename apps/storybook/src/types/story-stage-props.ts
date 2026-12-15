import type { ReactNode } from "react";

import type { VolouxPreset } from "@voloux/config";

import type { StorybookBackdropMode } from "./storybook-backdrop-mode.js";

export interface StoryStageProps {
  readonly preset: VolouxPreset;
  readonly scheme: "system" | "light" | "dark";
  readonly contrast: "standard" | "high" | "apca-strict";
  readonly density: "compact" | "comfortable" | "spacious";
  readonly direction: "ltr" | "rtl" | "auto";
  readonly motionProfile: "snappy" | "fluid" | "playful" | "calm" | "instant";
  readonly backdrop: StorybookBackdropMode;
  readonly viewMode?: "story" | "docs" | undefined;
  readonly children: ReactNode;
}
