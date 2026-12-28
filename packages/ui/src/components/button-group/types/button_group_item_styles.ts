import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface ButtonGroupItemStyles {
  /** Whether the button is joined to its neighbors. */
  readonly isJoined: boolean;
  readonly radius: number;
  readonly containerStyle: PrimitiveStyle;
  readonly cornerStyle: PrimitiveStyle;
  /** Line between two buttons whose borders do not already separate them. */
  readonly separatorStyle: PrimitiveStyle | undefined;
}
