import { BaseController } from "../../mvc/controllers/base_controller.js";
import { ShortcutRegistryModel } from "../models/shortcut_registry_model.js";

import type { ShortcutKeyEvent } from "../types/shortcut_key_event.js";
import type { ShortcutOptions } from "../types/shortcut_options.js";

export class ShortcutRegistryController extends BaseController<
  { readonly count: number },
  ShortcutRegistryModel
> {
  constructor() {
    super(new ShortcutRegistryModel());
  }

  static setChordTimeoutMs(timeoutMs: number): void {
    ShortcutRegistryModel.setChordTimeoutMs(timeoutMs);
  }

  static register(options: ShortcutOptions): symbol {
    return ShortcutRegistryModel.register(options);
  }

  static unregister(id: symbol): void {
    ShortcutRegistryModel.unregister(id);
  }

  static dispatchKeyEvent(
    event: ShortcutKeyEvent,
    isApplePlatform: boolean,
    nowMs?: number,
  ): boolean {
    return ShortcutRegistryModel.dispatchKeyEvent(event, isApplePlatform, nowMs);
  }

  static isEditableTarget(target: unknown): boolean {
    return ShortcutRegistryModel.isEditableTarget(target);
  }

  static clearForTests(): void {
    ShortcutRegistryModel.clearForTests();
  }
}
