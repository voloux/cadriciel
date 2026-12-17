import type { DiffViewerMode } from "./diff_viewer_mode.js";

export interface DiffViewerOptions {
  readonly mode?: DiffViewerMode | undefined;
  readonly defaultMode?: DiffViewerMode | undefined;
}
