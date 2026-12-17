import type { FlatConfigControls } from "../../../types/flat_config_controls.js";

export type StringControlKey = {
  [K in keyof FlatConfigControls]: FlatConfigControls[K] extends string ? K : never;
}[keyof FlatConfigControls];
