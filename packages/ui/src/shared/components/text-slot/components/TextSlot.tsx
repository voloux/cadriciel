import { useMvcController } from "@voloux/ui/core";
import { TextPrimitive } from "@voloux/ui/primitives";

import { TextSlotController } from "../controllers/text_slot_controller.js";

import type { ReactNode } from "react";

import type { TextSlotProps } from "../types/text_slot_props.js";
import type { TextSlotState } from "../types/text_slot_state.js";

export function TextSlot(props: TextSlotProps): ReactNode {
  const { content, style } = props;
  const [state] = useMvcController<TextSlotState, TextSlotController>(
    () => new TextSlotController(content),
    (controller) => {
      controller.syncContent(content);
    },
  );

  if (state.kind === "primitive") {
    return (
      <TextPrimitive as="span" style={style}>
        {state.value}
      </TextPrimitive>
    );
  }

  return content;
}
