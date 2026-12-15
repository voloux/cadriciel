import type { VolouxConfig } from "@voloux/ui/config";

import type { FlatConfigControls } from "./flat-config-controls.js";
import type { StorybookBackdropMode } from "./storybook-backdrop-mode.js";

export interface VolouxConfigStudioProps {
  readonly controls: FlatConfigControls;
  readonly config: VolouxConfig;
  readonly backdrop: StorybookBackdropMode;
  readonly onChangeControls: (next: FlatConfigControls) => void;
  readonly onChangeBackdrop: (next: StorybookBackdropMode) => void;
  readonly onApplyJsonConfig: (next: VolouxConfig) => void;
  readonly onResetPreset: () => void;
}
