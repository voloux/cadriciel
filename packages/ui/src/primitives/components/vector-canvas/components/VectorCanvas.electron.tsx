import { VectorCanvas as WebVectorCanvas } from "./VectorCanvas.web.js";

import type { ReactElement } from "react";

import type { VectorCanvasProps } from "../types/vector_canvas_props.js";

export function VectorCanvas(props: VectorCanvasProps): ReactElement {
  return <WebVectorCanvas {...props} />;
}
