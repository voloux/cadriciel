import { Fragment, useCallback, useId, useLayoutEffect, useSyncExternalStore } from "react";

import type { ReactElement } from "react";

import type { NativeOverlayOutletProps } from "../types/native_overlay_outlet_props.js";
import type { NativeOverlayState } from "../types/native_overlay_state.js";

/** Draws the overlays in the page or, while a window covers the page, in the topmost window. */
export function NativeOverlayOutlet(props: NativeOverlayOutletProps): ReactElement | null {
  const { controller, isWindow = false } = props;
  const hostId = useId();
  const subscribe = useCallback(
    (listener: () => void): (() => void) => controller.subscribe(listener),
    [controller],
  );
  const getSnapshot = useCallback((): NativeOverlayState => controller.getState(), [controller]);
  const { hosts, overlays } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useLayoutEffect(() => controller.addHost(hostId, isWindow), [controller, hostId, isWindow]);

  if (hosts.at(-1) !== hostId) {
    return null;
  }
  return (
    <>
      {overlays.map(({ id, render }) => (
        <Fragment key={id}>{render()}</Fragment>
      ))}
    </>
  );
}
