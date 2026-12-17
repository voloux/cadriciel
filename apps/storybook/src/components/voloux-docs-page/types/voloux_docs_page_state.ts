import type { ComponentDocMeta } from "./component_doc_meta.js";
import type { DocsImportMode } from "./docs_import_mode.js";

export interface VolouxDocsPageState {
  readonly componentMeta: ComponentDocMeta | undefined;
  readonly isDark: boolean;
  readonly importMode: DocsImportMode;
  readonly copied: boolean;
}
