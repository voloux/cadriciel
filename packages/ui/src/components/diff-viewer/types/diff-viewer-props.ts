import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DiffCommentTarget } from "./diff-comment-target.js";
import type { DiffViewerMode } from "./diff-viewer-mode.js";

export interface DiffViewerProps {
  readonly before: string;
  readonly after: string;
  readonly mode?: DiffViewerMode | undefined;
  readonly defaultMode?: DiffViewerMode | undefined;
  readonly contextLines?: number | undefined;
  readonly title?: string | undefined;
  readonly onModeChange?: ((mode: DiffViewerMode) => void) | undefined;
  readonly onAddComment?: ((target: DiffCommentTarget) => void) | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
