import type { LabeledControlProps } from "./labeled_control_props.js";

export type LabeledControlHandlers = Pick<
  LabeledControlProps,
  "disabled" | "onPress" | "onPressIn"
>;
