import { PresentationController } from "@voloux/ui/core";

import { TextModel } from "../models/text_model.js";

import type { TextOptions } from "../types/text_options.js";
import type { TextState } from "../types/text_state.js";

export class TextController extends PresentationController<TextState, TextModel> {
  #numberOfLines: number | undefined;

  constructor(modelOrOptions?: TextModel | TextOptions) {
    super(modelOrOptions instanceof TextModel ? modelOrOptions : new TextModel(modelOrOptions));
    if (!(modelOrOptions instanceof TextModel) && modelOrOptions !== undefined) {
      this.#numberOfLines = modelOrOptions.numberOfLines;
    }
  }

  syncOptions(options: TextOptions): void {
    this.#numberOfLines = options.numberOfLines;
    this.model.syncOptions(options);
  }

  toggleExpanded(): void {
    this.model.toggleExpanded(this.#numberOfLines);
  }
}
