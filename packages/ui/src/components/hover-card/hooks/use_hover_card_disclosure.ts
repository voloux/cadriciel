import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";

import { HoverCardController } from "../controllers/hover_card_controller.js";

import type { DisclosureState, OpenChangeReason } from "@voloux/ui/core";

import type { HoverCardDisclosureOptions } from "../types/hover_card_disclosure_options.js";
import type { HoverCardDisclosureState } from "../types/hover_card_disclosure_state.js";

export function useHoverCardDisclosure(
  options: HoverCardDisclosureOptions,
): HoverCardDisclosureState {
  const [, controller] = useMvcController<DisclosureState, HoverCardController>(
    () => new HoverCardController(options.open ?? options.defaultOpen === true),
    (instance) => {
      instance.syncOptions(options);
    },
  );

  const isOpen = options.open ?? controller.isCardOpen();

  const handleTriggerPointerEnter = useCallback((): void => {
    controller.scheduleOpen();
  }, [controller]);

  const handleTriggerPointerLeave = useCallback((): void => {
    controller.scheduleClose();
  }, [controller]);

  const handleContentPointerEnter = useCallback((): void => {
    controller.cancelClose();
  }, [controller]);

  const handleContentPointerLeave = useCallback((): void => {
    controller.scheduleClose();
  }, [controller]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus();
  }, [controller]);

  const handleBlur = useCallback((): void => {
    controller.scheduleClose();
  }, [controller]);

  const closeImmediately = useCallback(
    (reason?: OpenChangeReason): void => {
      controller.closeImmediately(reason);
    },
    [controller],
  );

  return useMemo(
    () => ({
      isOpen,
      handleTriggerPointerEnter,
      handleTriggerPointerLeave,
      handleContentPointerEnter,
      handleContentPointerLeave,
      handleFocus,
      handleBlur,
      closeImmediately,
    }),
    [
      isOpen,
      handleTriggerPointerEnter,
      handleTriggerPointerLeave,
      handleContentPointerEnter,
      handleContentPointerLeave,
      handleFocus,
      handleBlur,
      closeImmediately,
    ],
  );
}
