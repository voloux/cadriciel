import { useMvcController } from "@voloux/ui/core";
import { Icon as PrimitiveIcon } from "@voloux/ui/primitives";

import { IconController } from "../controllers/icon_controller.js";

import type { ReactElement } from "react";

import type { IconProps } from "@voloux/ui/primitives";

import type { IconState } from "../types/icon_state.js";

export function Icon(props: IconProps): ReactElement {
  const [state] = useMvcController<IconState, IconController>(
    () => new IconController({ name: props.name, size: props.size, ariaLabel: props.ariaLabel }),
    (controller) => {
      controller.syncOptions({ name: props.name, size: props.size, ariaLabel: props.ariaLabel });
    },
  );

  return (
    <PrimitiveIcon
      ariaLabel={props.ariaLabel}
      color={props.color}
      flip={props.flip}
      mirrorInRtl={props.mirrorInRtl}
      name={state.name}
      rotate={props.rotate}
      size={props.size}
      spin={props.spin}
      style={props.style}
      testId={props.testId}
      tone={props.tone}
    />
  );
}
