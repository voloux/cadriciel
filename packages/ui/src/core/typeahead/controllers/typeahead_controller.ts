import { BaseController } from "../../mvc/index.js";
import { TypeaheadModel } from "../models/typeahead_model.js";

import type { TypeaheadOptions } from "../types/typeahead_options.js";
import type { TypeaheadState } from "../types/typeahead_state.js";

export class TypeaheadController extends BaseController<TypeaheadState, TypeaheadModel> {
  constructor(modelOrOptions: TypeaheadModel | TypeaheadOptions) {
    super(
      modelOrOptions instanceof TypeaheadModel
        ? modelOrOptions
        : new TypeaheadModel(modelOrOptions),
    );
  }

  pushChar(char: string, timestampMs: number): number {
    return this.model.pushChar(char, timestampMs);
  }

  /** Whether a character that is typed at this time is added to the ones before it. */
  isTyping(timestampMs: number): boolean {
    return this.model.isTyping(timestampMs);
  }

  getBuffer(): string {
    return this.model.getBuffer();
  }

  reset(): void {
    this.model.reset();
  }
}
