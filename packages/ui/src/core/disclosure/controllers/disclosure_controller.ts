import { BaseController } from "../../mvc/index.js";
import { DisclosureModel } from "../models/disclosure_model.js";

import type { DisclosureOptions } from "../types/disclosure_options.js";
import type { DisclosureState } from "../types/disclosure_state.js";

export class DisclosureController extends BaseController<DisclosureState, DisclosureModel> {
  constructor(modelOrOptions?: DisclosureModel | DisclosureOptions) {
    super(
      modelOrOptions instanceof DisclosureModel
        ? modelOrOptions
        : new DisclosureModel(modelOrOptions),
    );
  }

  getOpenIds(): readonly string[] {
    return this.model.getOpenIds();
  }

  isOpen(id: string): boolean {
    return this.model.isOpen(id);
  }

  open(id: string): readonly string[] {
    return this.model.open(id);
  }

  close(id: string): readonly string[] {
    return this.model.close(id);
  }

  toggle(id: string): readonly string[] {
    return this.model.toggle(id);
  }

  closeAll(): readonly string[] {
    return this.model.closeAll();
  }

  getDepth(id: string): number {
    return this.model.getDepth(id);
  }

  getRecessionScale(id: string): number {
    return this.model.getRecessionScale(id);
  }
}
