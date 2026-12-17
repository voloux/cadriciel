import { useCallback, useSyncExternalStore } from "react";

import type { CSSProperties, ReactElement } from "react";

import type { LiveAnnouncerState } from "@voloux/ui/core";

import type { LiveAnnouncerRegionProps } from "../types/live_announcer_region_props.js";

export function LiveAnnouncerRegion(props: LiveAnnouncerRegionProps): ReactElement {
  const { controller } = props;
  const subscribe = useCallback(
    (listener: () => void): (() => void) => controller.subscribe(listener),
    [controller],
  );
  const getSnapshot = useCallback((): LiveAnnouncerState => controller.getState(), [controller]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const srOnlyStyle: CSSProperties = {
    position: "fixed",
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
    border: 0,
    pointerEvents: "none",
  };

  return (
    <div data-vx-live-announcer="true" style={srOnlyStyle}>
      <output aria-atomic="true" aria-live="polite" data-vx-live-channel="polite">
        {state.politeMessage}
      </output>
      <div
        aria-atomic="true"
        aria-live="assertive"
        data-vx-live-channel="assertive"
        role={state.assertiveMessage.length > 0 ? "alert" : undefined}
      >
        {state.assertiveMessage}
      </div>
    </div>
  );
}
