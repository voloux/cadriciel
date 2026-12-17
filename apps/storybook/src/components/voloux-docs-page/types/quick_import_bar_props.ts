import type { DocsImportMode } from "./docs_import_mode.js";

export interface QuickImportBarProps {
  readonly componentName: string;
  readonly domainLabel: string;
  readonly isDark: boolean;
  readonly importMode: DocsImportMode;
  readonly importSnippet: string;
  readonly copied: boolean;
  readonly onSelectMode: (nextMode: DocsImportMode) => void;
  readonly onCopy: () => void;
}
