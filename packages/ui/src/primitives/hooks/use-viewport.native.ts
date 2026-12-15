import { useEffect, useState } from "react";
import { Dimensions } from "react-native";

import type { ViewportSize } from "../types/viewport-size.js";

export function useViewport(): ViewportSize {
  const [size, setSize] = useState<ViewportSize>(() => {
    const dims = Dimensions.get("window");
    return { width: dims.width, height: dims.height };
  });

  useEffect(() => {
    const subscription = Dimensions.addEventListener("change", ({ window: nextWindow }) => {
      setSize({ width: nextWindow.width, height: nextWindow.height });
    });

    return () => {
      subscription.remove();
    };
  }, []);

  return size;
}
