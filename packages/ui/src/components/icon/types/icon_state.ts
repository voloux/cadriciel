import type { PresentationState } from "@voloux/ui/core";
import type { IconProps } from "@voloux/ui/primitives";

export interface IconState extends PresentationState {
  readonly name: IconProps["name"];
  readonly isDecorative: boolean;
}
