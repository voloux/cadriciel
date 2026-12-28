import type { OpenChangeReason } from "@voloux/ui/core";

export interface HoverCardDisclosureState {
  readonly isOpen: boolean;
  readonly handleTriggerPointerEnter: () => void;
  readonly handleTriggerPointerLeave: () => void;
  readonly handleContentPointerEnter: () => void;
  readonly handleContentPointerLeave: () => void;
  readonly handleFocus: () => void;
  readonly handleBlur: () => void;
  readonly closeImmediately: (reason?: OpenChangeReason) => void;
}
