import { useMemo, useSyncExternalStore } from "react";

import { BreakpointController } from "../../controllers/breakpoint_controller.js";
import { useVolouxConfig } from "../use-voloux-config/index.js";

import type { BreakpointState } from "../../types/breakpoint_state.js";

export function useBreakpoint(): BreakpointState {
  const config = useVolouxConfig();
  const width = useSyncExternalStore(
    BreakpointController.subscribeWindowResize,
    BreakpointController.getWindowWidthSnapshot,
    BreakpointController.getServerWidthSnapshot,
  );
  const { breakpoints } = config.layout;

  return useMemo(() => BreakpointController.resolve(width, breakpoints), [width, breakpoints]);
}
