import type { FloatingActionButtonPosition } from "./floating_action_button_position.js";

export interface FabPositionStyleInput {
  readonly position: FloatingActionButtonPosition;
  readonly offset: number;
  readonly zIndex: number;
}
