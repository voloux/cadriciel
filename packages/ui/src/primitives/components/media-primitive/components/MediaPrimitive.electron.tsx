import { MediaPrimitive as WebMediaPrimitive } from "./MediaPrimitive.web.js";

import type { ReactElement } from "react";

import type { MediaPrimitiveProps } from "../types/media_primitive_props.js";

export function MediaPrimitive(props: MediaPrimitiveProps): ReactElement {
  return <WebMediaPrimitive {...props} />;
}
