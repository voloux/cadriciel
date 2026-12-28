import { InteractiveSurface as WebInteractiveSurface } from "./InteractiveSurface.web.js";

import type { ReactElement } from "react";

import type { InteractiveSurfaceProps } from "../types/interactive_surface_props.js";

export function InteractiveSurface(props: InteractiveSurfaceProps): ReactElement {
  return <WebInteractiveSurface {...props} />;
}
