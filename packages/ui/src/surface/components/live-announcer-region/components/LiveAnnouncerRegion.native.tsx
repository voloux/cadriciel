import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

import type { ReactNode } from "react";

import type { LiveAnnouncerState } from "@voloux/ui/core";

import type { LiveAnnouncerRegionProps } from "../types/live_announcer_region_props.js";

export function LiveAnnouncerRegion(props: LiveAnnouncerRegionProps): ReactNode {
  const { controller } = props;
  const subscribe = useCallback(
    (listener: () => void): (() => void) => controller.subscribe(listener),
    [controller],
  );
  const getSnapshot = useCallback((): LiveAnnouncerState => controller.getState(), [controller]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const lastSequenceRef = useRef(0);

  useEffect(() => {
    if (state.sequence === 0 || state.sequence === lastSequenceRef.current) {
      return;
    }
    lastSequenceRef.current = state.sequence;
    const message = (
      state.assertiveMessage.length > 0 ? state.assertiveMessage : state.politeMessage
    ).trim();
    if (message.length > 0) {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [state.assertiveMessage, state.politeMessage, state.sequence]);

  return null;
}
