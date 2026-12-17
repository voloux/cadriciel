import { Box } from "../../box/components/Box.web.js";

import type { ReactElement } from "react";

import type { LandmarkPrimitiveProps } from "../types/landmark_primitive_props.js";

export function LandmarkPrimitive(props: LandmarkPrimitiveProps): ReactElement {
  return (
    <Box
      ariaLabel={props.ariaLabel}
      ariaLabelledBy={props.ariaLabelledBy}
      as={props.as ?? "main"}
      className={props.className}
      id={props.id}
      ref={props.ref}
      style={props.style}
      testId={props.testId}
    >
      {props.children}
    </Box>
  );
}
