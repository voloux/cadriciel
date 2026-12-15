import type { ReactNode } from "react";

import type { VectorCanvasProps } from "./vector-canvas-props.js";

export interface VectorRendererAdapter {
  readonly renderVector: (props: VectorCanvasProps) => ReactNode;
}
