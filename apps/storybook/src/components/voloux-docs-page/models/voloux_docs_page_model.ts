import { BaseModel } from "@voloux/ui/core";

import type { ComponentDocMeta } from "../types/component_doc_meta.js";
import type { DocsImportMode } from "../types/docs_import_mode.js";
import type { VolouxDocsPageState } from "../types/voloux_docs_page_state.js";

export class VolouxDocsPageModel extends BaseModel<VolouxDocsPageState> {
  constructor(
    initialState: VolouxDocsPageState = {
      componentMeta: undefined,
      isDark: false,
      importMode: "root",
      copied: false,
    },
  ) {
    super(initialState);
  }

  static isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
    return typeof value === "object" && value !== null;
  }

  static readIsDarkFromDocsContext(context: unknown): boolean {
    if (!VolouxDocsPageModel.isRecord(context)) {
      return false;
    }
    const store = context["store"];
    if (!VolouxDocsPageModel.isRecord(store)) {
      return false;
    }
    const userGlobals = store["userGlobals"];
    if (!VolouxDocsPageModel.isRecord(userGlobals)) {
      return false;
    }
    const globals = userGlobals["globals"];
    if (!VolouxDocsPageModel.isRecord(globals)) {
      return false;
    }
    const scheme = globals["scheme"];
    if (scheme === "dark") {
      return true;
    }
    return (
      scheme === "system" &&
      typeof globalThis.matchMedia === "function" &&
      globalThis.matchMedia("(prefers-color-scheme: dark)").matches
    );
  }

  static extractComponentMeta(resolved: unknown): ComponentDocMeta | undefined {
    if (!VolouxDocsPageModel.isRecord(resolved)) {
      return undefined;
    }
    const preparedMeta = resolved["preparedMeta"];
    if (!VolouxDocsPageModel.isRecord(preparedMeta)) {
      return undefined;
    }
    const title = preparedMeta["title"];
    if (typeof title !== "string" || !title.startsWith("Components/")) {
      return undefined;
    }
    const segments = title.split("/");
    const domainSegment = segments[1];
    const leafSegment = segments.at(-1);
    if (
      typeof domainSegment !== "string" ||
      domainSegment.length === 0 ||
      typeof leafSegment !== "string" ||
      leafSegment.length === 0
    ) {
      return undefined;
    }
    const componentName = leafSegment.replaceAll(/\s+/g, "");
    const domainSlug = domainSegment.toLowerCase().replaceAll(/\s+/g, "-");
    return { componentName, domainLabel: domainSegment, domainSlug };
  }

  static buildImportSnippet(meta: ComponentDocMeta, importMode: DocsImportMode): string {
    const importPath = importMode === "root" ? "@voloux/ui" : `@voloux/ui/${meta.domainSlug}`;
    return `import { ${meta.componentName} } from "${importPath}";`;
  }

  syncContext(docsContext: unknown, resolvedMeta: unknown): void {
    const nextMeta = VolouxDocsPageModel.extractComponentMeta(resolvedMeta);
    const nextIsDark = VolouxDocsPageModel.readIsDarkFromDocsContext(docsContext);
    this.syncStateSilent((prev) => {
      const sameMeta =
        prev.componentMeta?.componentName === nextMeta?.componentName &&
        prev.componentMeta?.domainLabel === nextMeta?.domainLabel &&
        prev.componentMeta?.domainSlug === nextMeta?.domainSlug;
      if (sameMeta && prev.isDark === nextIsDark) {
        return prev;
      }
      return { ...prev, componentMeta: nextMeta, isDark: nextIsDark };
    });
  }

  setImportMode(nextMode: DocsImportMode): void {
    this.updateState((prev) => ({ ...prev, importMode: nextMode, copied: false }));
  }

  setCopied(copied: boolean): void {
    this.updateState((prev) => (prev.copied === copied ? prev : { ...prev, copied }));
  }
}
