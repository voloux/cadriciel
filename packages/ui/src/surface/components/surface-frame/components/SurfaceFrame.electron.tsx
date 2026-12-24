import { SurfaceFrame as WebSurfaceFrame } from "./SurfaceFrame.web.js";

import type { ReactElement } from "react";

import type { SurfaceFrameProps } from "../types/surface_frame_props.js";

export function SurfaceFrame(props: SurfaceFrameProps): ReactElement {
  return <WebSurfaceFrame {...props} />;
}
