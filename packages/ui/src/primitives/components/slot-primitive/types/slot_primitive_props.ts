import type { ReactNode, Ref } from "react";

import type { SlotRenderProp } from "./slot_render_prop.js";

export interface SlotPrimitiveProps {
  readonly render?: SlotRenderProp | undefined;
  readonly children?: ReactNode | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly slotProps?: Readonly<Record<string, unknown>> | undefined;
}
