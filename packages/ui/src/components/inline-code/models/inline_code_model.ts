import { PresentationModel } from "@voloux/ui/core";

import type { InlineCodeOptions } from "../types/inline_code_options.js";
import type { InlineCodeState } from "../types/inline_code_state.js";

export class InlineCodeModel extends PresentationModel<InlineCodeState> {
  constructor(options?: InlineCodeOptions) {
    super(
      InlineCodeModel.#deriveState(
        options ?? { systemReducedMotion: false, configReducedMotion: "system" },
        false,
        false,
      ),
    );
  }

  static #deriveState(
    options: InlineCodeOptions,
    hovered: boolean,
    pressed: boolean,
  ): InlineCodeState {
    const tone = options.tone ?? "neutral";
    const size = options.size ?? "sm";
    const copyable = options.copyable === true;
    const resolvedCopyValue = options.copyValue ?? options.childrenText ?? "";
    const copiedLabel = options.copiedLabel ?? "Copied";
    const reducedMotion = options.configReducedMotion === "instant" || options.systemReducedMotion;

    return {
      ready: true,
      tone,
      size,
      copyable,
      resolvedCopyValue,
      copiedLabel,
      hovered,
      pressed,
      reducedMotion,
    };
  }

  syncOptions(options: InlineCodeOptions): void {
    this.syncStateSilent((prev) => {
      const next = InlineCodeModel.#deriveState(options, prev.hovered, prev.pressed);
      if (
        prev.ready === next.ready &&
        prev.tone === next.tone &&
        prev.size === next.size &&
        prev.copyable === next.copyable &&
        prev.resolvedCopyValue === next.resolvedCopyValue &&
        prev.copiedLabel === next.copiedLabel &&
        prev.reducedMotion === next.reducedMotion
      ) {
        return prev;
      }
      return next;
    });
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => {
      if (prev.hovered === hovered) {
        return prev;
      }
      return { ...prev, hovered };
    });
  }

  setPressed(pressed: boolean): void {
    this.updateState((prev) => {
      if (prev.pressed === pressed) {
        return prev;
      }
      return { ...prev, pressed };
    });
  }
}
