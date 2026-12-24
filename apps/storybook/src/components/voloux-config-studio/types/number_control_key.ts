import type { FlatConfigControls } from "../../../types/flat_config_controls.js";

export type NumberControlKey = {
  [K in keyof FlatConfigControls]: NonNullable<FlatConfigControls[K]> extends number ? K : never;
}[keyof FlatConfigControls];
