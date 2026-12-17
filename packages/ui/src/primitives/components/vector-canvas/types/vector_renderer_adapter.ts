import type { ReactNode } from "react";

import type { VectorCanvasProps } from "./vector_canvas_props.js";

export interface VectorRendererAdapter {
  readonly renderVector: (props: VectorCanvasProps) => ReactNode;
}
