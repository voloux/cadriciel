import { Icon as PrimitiveIcon } from "@voloux/ui/primitives";

import type { ReactElement } from "react";

import type { IconProps } from "@voloux/ui/primitives";

export function Icon(props: IconProps): ReactElement {
  return (
    <PrimitiveIcon
      ariaLabel={props.ariaLabel}
      color={props.color}
      flip={props.flip}
      mirrorInRtl={props.mirrorInRtl}
      name={props.name}
      rotate={props.rotate}
      size={props.size}
      spin={props.spin}
      style={props.style}
      testId={props.testId}
      tone={props.tone}
    />
  );
}
