import type { FlatConfigControls } from "./flat_config_controls.js";
import type { StorybookBackdropMode } from "./storybook_backdrop_mode.js";

export interface StorybookConfigSnapshot {
  readonly controls: FlatConfigControls | undefined;
  readonly backdropPreference: StorybookBackdropMode;
  readonly lastToolbarSignature: string | undefined;
}
