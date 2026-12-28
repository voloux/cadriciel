import { BaseController } from "../../mvc/controllers/base_controller.js";
import { OverlayStackModel } from "../models/overlay_stack_model.js";

import type { OverlayStackRecord } from "../types/overlay_stack_record.js";

export class OverlayStackController extends BaseController<
  { readonly count: number },
  OverlayStackModel
> {
  constructor() {
    super(new OverlayStackModel());
  }

  static register(entry: Omit<OverlayStackRecord, "id" | "order">): symbol {
    return OverlayStackModel.register(entry);
  }

  static update(id: symbol, patch: Partial<Omit<OverlayStackRecord, "id" | "order">>): void {
    OverlayStackModel.update(id, patch);
  }

  static unregister(id: symbol): void {
    OverlayStackModel.unregister(id);
  }

  static isTopmost(id: symbol | null): boolean {
    return OverlayStackModel.isTopmost(id);
  }

  static getTopmost(): OverlayStackRecord | undefined {
    return OverlayStackModel.getTopmost();
  }

  static getTopmostDepth(): number {
    return OverlayStackModel.getTopmostDepth();
  }

  static getTopmostModalDepth(): number {
    return OverlayStackModel.getTopmostModalDepth();
  }

  static isEventInsideOverlayOrDescendants(id: symbol, eventPath: readonly unknown[]): boolean {
    return OverlayStackModel.isEventInsideOverlayOrDescendants(id, eventPath);
  }

  static isEventInsideOverlayAbove(id: symbol, eventPath: readonly unknown[]): boolean {
    return OverlayStackModel.isEventInsideOverlayAbove(id, eventPath);
  }

  static markEscapeHandled(event: object): boolean {
    return OverlayStackModel.markEscapeHandled(event);
  }

  static markOutsideHandled(event: object): boolean {
    return OverlayStackModel.markOutsideHandled(event);
  }

  static getActiveCount(): number {
    return OverlayStackModel.getActiveCount();
  }

  static clearForTests(): void {
    OverlayStackModel.clearForTests();
  }
}
