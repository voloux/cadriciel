import { VideoPrimitive as WebVideoPrimitive } from "./VideoPrimitive.web.js";

import type { ReactElement } from "react";

import type { VideoPrimitiveProps } from "../types/video_primitive_props.js";

export function VideoPrimitive(props: VideoPrimitiveProps): ReactElement {
  return <WebVideoPrimitive {...props} />;
}
