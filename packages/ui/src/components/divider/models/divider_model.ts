import { PresentationModel } from "@voloux/ui/core";

import type { DividerOptions } from "../types/divider_options.js";
import type { DividerState } from "../types/divider_state.js";

export class DividerModel extends PresentationModel<DividerState> {
  constructor(options?: DividerOptions) {
    super(
      DividerModel.resolveState(
        options ?? {
          hasLabel: false,
          systemReducedMotion: false,
          configReducedMotion: "system",
          durationScale: 1,
        },
      ),
    );
  }

  static resolveState(options: DividerOptions): DividerState {
    const orientation = options.orientation ?? "horizontal";
    const variant = options.variant ?? "hairline";
    const isDecorative = options.decorative ?? !options.hasLabel;
    const animated = options.animated === true;
    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;
    // A separator's children are presentational, so a visible text label only reaches
    // assistive technology as the separator's name.
    const labelledName = options.ariaLabel ?? options.labelText;

    return {
      ready: true,
      orientation,
      variant,
      hasLabel: options.hasLabel,
      isDecorative,
      animated,
      reducedMotion,
      labelledName,
    };
  }

  syncOptions(options: DividerOptions): void {
    const next = DividerModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.ready === next.ready &&
        prev.orientation === next.orientation &&
        prev.variant === next.variant &&
        prev.hasLabel === next.hasLabel &&
        prev.isDecorative === next.isDecorative &&
        prev.animated === next.animated &&
        prev.reducedMotion === next.reducedMotion &&
        prev.labelledName === next.labelledName
      ) {
        return prev;
      }
      return next;
    });
  }
}
