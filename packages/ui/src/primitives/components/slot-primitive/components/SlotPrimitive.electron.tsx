import { SlotPrimitive as WebSlotPrimitive } from "./SlotPrimitive.web.js";

import type { ReactElement } from "react";

import type { SlotPrimitiveProps } from "../types/slot_primitive_props.js";

export function SlotPrimitive(props: SlotPrimitiveProps): ReactElement | null {
  return <WebSlotPrimitive {...props} />;
}
