import { useEffect } from "react";
import { Dimensions } from "react-native";

import { useMvcController } from "@voloux/ui/core";

import { ViewportController } from "../../controllers/viewport_controller.js";

import type { ViewportSize } from "../../types/viewport_size.js";

export function useViewport(): ViewportSize {
  const [size, controller] = useMvcController<ViewportSize, ViewportController>(() => {
    const dims = Dimensions.get("window");
    return new ViewportController({ width: dims.width, height: dims.height });
  });

  useEffect(() => {
    const subscription = Dimensions.addEventListener("change", ({ window: nextWindow }) => {
      controller.setSize(nextWindow.width, nextWindow.height);
    });

    return (): void => {
      subscription.remove();
    };
  }, [controller]);

  return size;
}
