import type { PressablePrimitiveProps } from "@voloux/ui/primitives";

export interface PressTargetProps extends Omit<
  PressablePrimitiveProps,
  "children" | "focusRing" | "href" | "passive" | "render" | "style" | "type"
> {
  /** Ids of the elements that name the target, such as the title of the card it covers. */
  readonly ariaLabelledBy?: string | undefined;
  /** What these elements say, for `React Native` on iOS, which cannot point to them. */
  readonly labelText?: string | undefined;
  readonly onPress: () => void;
}
