import type { VolouxConfig } from "@voloux/ui/config";

import type { FlatConfigControls } from "../../../types/flat_config_controls.js";
import type { StorybookBackdropMode } from "../../../types/storybook_backdrop_mode.js";

export interface VolouxConfigStudioProps {
  readonly controls: FlatConfigControls;
  readonly config: VolouxConfig;
  readonly backdrop: StorybookBackdropMode;
  readonly onChangeControls: (next: FlatConfigControls) => void;
  readonly onChangeBackdrop: (next: StorybookBackdropMode) => void;
  readonly onApplyJsonConfig: (next: VolouxConfig) => void;
  readonly onResetPreset: () => void;
}
