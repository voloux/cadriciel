import { LandmarkPrimitive as WebLandmarkPrimitive } from "./LandmarkPrimitive.web.js";

import type { ReactElement } from "react";

import type { LandmarkPrimitiveProps } from "../types/landmark_primitive_props.js";

export function LandmarkPrimitive(props: LandmarkPrimitiveProps): ReactElement {
  return <WebLandmarkPrimitive {...props} />;
}
