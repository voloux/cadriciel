import { useEffect, useMemo, useState } from "react";
import { Dimensions } from "react-native";

import { BreakpointController } from "../../controllers/breakpoint_controller.js";
import { useVolouxConfig } from "../use-voloux-config/index.js";

import type { BreakpointState } from "../../types/breakpoint_state.js";

export function useBreakpoint(): BreakpointState {
  const config = useVolouxConfig();
  const [width, setWidth] = useState<number>(() => Dimensions.get("window").width);

  useEffect(() => {
    const subscription = Dimensions.addEventListener("change", (dims) => {
      setWidth(dims.window.width);
    });
    return (): void => {
      subscription.remove();
    };
  }, []);

  const { breakpoints } = config.layout;

  return useMemo(() => BreakpointController.resolve(width, breakpoints), [width, breakpoints]);
}
