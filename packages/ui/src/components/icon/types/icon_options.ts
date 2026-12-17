import type { IconProps } from "@voloux/ui/primitives";

export interface IconOptions {
  readonly name: IconProps["name"];
  readonly size?: IconProps["size"];
  readonly ariaLabel?: string | undefined;
}
