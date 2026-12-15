import type { FlatConfigControls } from "./flat-config-controls.js";
import type { StorybookBackdropMode } from "./storybook-backdrop-mode.js";

export interface StorybookConfigSnapshot {
  readonly controls: FlatConfigControls | undefined;
  readonly backdropPreference: StorybookBackdropMode;
  readonly lastToolbarSignature: string | undefined;
}
