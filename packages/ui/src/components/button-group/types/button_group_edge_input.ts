import type { ButtonGroupItemStyleInput } from "./button_group_item_style_input.js";

/** Look of the buttons whose shared edge is drawn. */
export type ButtonGroupEdgeInput = Pick<
  ButtonGroupItemStyleInput,
  "emphasis" | "fill" | "schemeTokens" | "tokens" | "tone"
>;
