import { PresentationController } from "@voloux/ui/core";
import { PlatformDetectorController } from "@voloux/ui/primitives";

import { KbdModel } from "../models/kbd_model.js";
import { formatKbdSequence } from "../utils/format_kbd_sequence.js";

import type { KbdOptions } from "../types/kbd_options.js";
import type { KbdSequence } from "../types/kbd_sequence.js";
import type { KbdState } from "../types/kbd_state.js";

export class KbdController extends PresentationController<KbdState, KbdModel> {
  constructor(modelOrOptions?: KbdModel | KbdOptions) {
    super(modelOrOptions instanceof KbdModel ? modelOrOptions : new KbdModel(modelOrOptions));
  }

  static subscribeToNothing(): () => void {
    return (): void => undefined;
  }

  static getClientIsApple(): boolean {
    return PlatformDetectorController.isApplePlatform();
  }

  static getServerIsApple(): boolean {
    return false;
  }

  static formatSequence(keys: readonly string[], isApple: boolean): KbdSequence {
    return formatKbdSequence(keys, isApple);
  }

  syncOptions(options: KbdOptions): void {
    this.model.syncOptions(options);
  }
}
