import type { PrimitiveStyle } from "./primitive-style.js";
import type { VectorPathCommand } from "./vector-path-command.js";

export interface VectorCanvasProps {
  readonly width: number;
  readonly height: number;
  readonly viewBox?: string | undefined;
  readonly paths: readonly VectorPathCommand[];
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaHidden?: boolean | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
