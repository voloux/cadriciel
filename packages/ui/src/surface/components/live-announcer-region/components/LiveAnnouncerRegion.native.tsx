import { useEffect, useRef } from "react";
import { AccessibilityInfo } from "react-native";

import type { ReactNode } from "react";

import type { LiveAnnouncerRegionProps } from "../types/live_announcer_region_props.js";

export function LiveAnnouncerRegion(props: LiveAnnouncerRegionProps): ReactNode {
  const { controller } = props;
  // Messages from before the region was there are not repeated.
  const lastStateRef = useRef(controller.getState());

  useEffect(() => {
    const readOutNewMessages = (): void => {
      const last = lastStateRef.current;
      const state = controller.getState();
      lastStateRef.current = state;
      if (state.assertiveMessage !== last.assertiveMessage && state.assertiveMessage.length > 0) {
        AccessibilityInfo.announceForAccessibility(state.assertiveMessage.trim());
      }
      if (state.politeMessage !== last.politeMessage && state.politeMessage.length > 0) {
        // Waits for what is being read out. Other messages interrupt it.
        AccessibilityInfo.announceForAccessibilityWithOptions(state.politeMessage.trim(), {
          queue: true,
        });
      }
    };
    readOutNewMessages();
    return controller.subscribe(readOutNewMessages);
  }, [controller]);

  return null;
}
