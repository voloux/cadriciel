import { useMvcController } from "@voloux/ui/core";
import { Icon, IconController, TextPrimitive } from "@voloux/ui/primitives";
import { useVolouxTokens } from "@voloux/ui/surface";

import { IconSlotController } from "../controllers/icon_slot_controller.js";

import type { ReactNode } from "react";

import type { IconSlotProps } from "../types/icon_slot_props.js";
import type { IconSlotState } from "../types/icon_slot_state.js";

export function IconSlot(props: IconSlotProps): ReactNode {
  const { icon, size, color } = props;
  const tokens = useVolouxTokens();
  const [state] = useMvcController<IconSlotState, IconSlotController>(
    () => new IconSlotController(icon),
    (controller) => {
      controller.syncIcon(icon);
    },
  );

  if (state.kind === "bootstrap") {
    return <Icon color={color} name={state.name} size={size} />;
  }

  if (state.kind === "text") {
    return (
      <TextPrimitive
        as="span"
        style={{
          fontSize:
            size === undefined
              ? undefined
              : IconController.resolveSize(size, IconController.DEFAULT_SIZE, tokens),
          color,
        }}
      >
        {state.text}
      </TextPrimitive>
    );
  }

  return icon;
}
