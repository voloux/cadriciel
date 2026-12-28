import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ResolvedTrigger } from "./resolved_trigger.js";

export interface TriggerSlotProps {
  readonly trigger: ResolvedTrigger;
  readonly onPress: () => void;
  readonly disabled?: boolean | undefined;
  readonly ariaControls?: string | undefined;
  readonly ariaExpanded?: boolean | undefined;
  readonly ariaHasPopup?: "menu" | "dialog" | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  /** Receives the control, or the button around the content. */
  readonly ref?: Ref<unknown> | undefined;
  /** Style of the button around content. */
  readonly style?: PrimitiveStyle | undefined;
  /**
   * Draws something around the content, inside of the button. Always return the same elements, also
   * for a control, so that the trigger stays mounted: `display: "contents"` hides a box.
   */
  readonly renderContent?: ((content: ReactNode) => ReactNode) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
  readonly onHoverIn?: (() => void) | undefined;
  readonly onHoverOut?: (() => void) | undefined;
  readonly onPressIn?: (() => void) | undefined;
  readonly onPressOut?: (() => void) | undefined;
}
