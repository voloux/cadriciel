import { useCallback, useEffect, useRef, useState } from "react";

import type { HoverCardDisclosureOptions } from "../types/hover-card-disclosure-options.js";
import type { HoverCardDisclosureState } from "../types/hover-card-disclosure-state.js";

export function useHoverCardDisclosure(
  options: HoverCardDisclosureOptions,
): HoverCardDisclosureState {
  const {
    open: controlledOpen,
    defaultOpen,
    onOpenChange,
    openDelayMs,
    closeDelayMs,
    disabled,
  } = options;

  const [uncontrolledOpen, setUncontrolledOpen] = useState<boolean>(defaultOpen === true);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const isOpenRef = useRef(isOpen);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const clearTimers = useCallback((): void => {
    if (openTimerRef.current !== null) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const setOpenState = useCallback(
    (nextOpen: boolean): void => {
      // Leaving before the open delay elapsed, or re-entering an open card, is not a change;
      // do not report it to onOpenChange.
      if (isOpenRef.current === nextOpen) {
        return;
      }
      if (!isControlled) {
        isOpenRef.current = nextOpen;
        setUncontrolledOpen(nextOpen);
      }
      if (onOpenChange !== undefined) {
        onOpenChange(nextOpen);
      }
    },
    [isControlled, onOpenChange],
  );

  const scheduleOpen = useCallback((): void => {
    if (disabled) {
      return;
    }
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (openDelayMs <= 0) {
      setOpenState(true);
      return;
    }
    if (openTimerRef.current !== null) {
      clearTimeout(openTimerRef.current);
    }
    openTimerRef.current = setTimeout(() => {
      openTimerRef.current = null;
      setOpenState(true);
    }, openDelayMs);
  }, [disabled, openDelayMs, setOpenState]);

  const scheduleClose = useCallback((): void => {
    if (openTimerRef.current !== null) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeDelayMs <= 0) {
      setOpenState(false);
      return;
    }
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setOpenState(false);
    }, closeDelayMs);
  }, [closeDelayMs, setOpenState]);

  const cancelClose = useCallback((): void => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const handleFocus = useCallback((): void => {
    if (disabled) {
      return;
    }
    clearTimers();
    setOpenState(true);
  }, [disabled, clearTimers, setOpenState]);

  const closeImmediately = useCallback((): void => {
    clearTimers();
    setOpenState(false);
  }, [clearTimers, setOpenState]);

  return {
    isOpen,
    handleTriggerPointerEnter: scheduleOpen,
    handleTriggerPointerLeave: scheduleClose,
    handleContentPointerEnter: cancelClose,
    handleContentPointerLeave: scheduleClose,
    handleFocus,
    handleBlur: scheduleClose,
    closeImmediately,
  };
}
