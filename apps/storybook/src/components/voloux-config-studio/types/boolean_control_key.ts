import type { FlatConfigControls } from "../../../types/flat_config_controls.js";

export type BooleanControlKey = {
  [K in keyof FlatConfigControls]: FlatConfigControls[K] extends boolean ? K : never;
}[keyof FlatConfigControls];
