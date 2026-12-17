import { Box } from "../../box/components/Box.native.js";

import type { ReactElement } from "react";

import type { LandmarkPrimitiveProps } from "../types/landmark_primitive_props.js";

export function LandmarkPrimitive(props: LandmarkPrimitiveProps): ReactElement {
  const landmarkTag = props.as ?? "main";
  let role = "main";
  if (landmarkTag === "nav") {
    role = "navigation";
  } else if (landmarkTag === "header") {
    role = "banner";
  } else if (landmarkTag === "footer") {
    role = "contentinfo";
  } else if (landmarkTag === "aside") {
    role = "complementary";
  }

  return (
    <Box
      ariaLabel={props.ariaLabel}
      ariaLabelledBy={props.ariaLabelledBy}
      id={props.id}
      ref={props.ref}
      role={role}
      style={props.style}
      testId={props.testId}
    >
      {props.children}
    </Box>
  );
}
