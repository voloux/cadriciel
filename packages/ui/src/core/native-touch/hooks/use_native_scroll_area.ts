import { useMemo, useState } from "react";

import { NativeScrollAreaController } from "../controllers/native_scroll_area_controller.js";

import type { NativeScrollAxis } from "../../native-style/index.js";
import type { NativeScrollArea } from "../types/native_scroll_area.js";

/** Lets a React Native `ScrollView` scroll unless a control inside of it is dragged. */
export function useNativeScrollArea(axis: NativeScrollAxis): NativeScrollArea {
  const [isHeld, setIsHeld] = useState(false);
  const area = useMemo(() => new NativeScrollAreaController(axis, setIsHeld), [axis]);
  return { scrollEnabled: !isHeld, handlers: area.handlers };
}
