import { BaseController } from "@voloux/ui/core";

import { VolouxDocsPageModel } from "../models/voloux_docs_page_model.js";

import type { DocsImportMode } from "../types/docs_import_mode.js";
import type { VolouxDocsPageState } from "../types/voloux_docs_page_state.js";

export class VolouxDocsPageController extends BaseController<
  VolouxDocsPageState,
  VolouxDocsPageModel
> {
  #resetTimer: ReturnType<typeof globalThis.setTimeout> | undefined = undefined;

  constructor(model: VolouxDocsPageModel = new VolouxDocsPageModel()) {
    super(model);
  }

  syncContext(docsContext: unknown, resolvedMeta: unknown): void {
    this.model.syncContext(docsContext, resolvedMeta);
  }

  selectImportMode(nextMode: DocsImportMode): void {
    this.#clearResetTimer();
    this.model.setImportMode(nextMode);
  }

  getImportSnippet(): string {
    const state = this.getState();
    if (state.componentMeta === undefined) {
      return "";
    }
    return VolouxDocsPageModel.buildImportSnippet(state.componentMeta, state.importMode);
  }

  async copySnippet(): Promise<void> {
    const snippet = this.getImportSnippet();
    if (snippet.length === 0) {
      return;
    }
    try {
      await globalThis.navigator.clipboard.writeText(snippet);
      this.model.setCopied(true);
      this.#clearResetTimer();
      this.#resetTimer = globalThis.setTimeout(() => {
        this.model.setCopied(false);
        this.#resetTimer = undefined;
      }, 2000);
    } catch {
      this.model.setCopied(false);
    }
  }

  protected override onUnmount(): void {
    this.#clearResetTimer();
  }

  #clearResetTimer(): void {
    if (this.#resetTimer !== undefined) {
      globalThis.clearTimeout(this.#resetTimer);
      this.#resetTimer = undefined;
    }
  }
}
