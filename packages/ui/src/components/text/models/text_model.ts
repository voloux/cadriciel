import { PresentationModel } from "@voloux/ui/core";

import type { TextOptions } from "../types/text_options.js";
import type { TextProps } from "../types/text_props.js";
import type { TextState } from "../types/text_state.js";

export class TextModel extends PresentationModel<TextState> {
  constructor(options?: TextOptions) {
    const resolved: TextOptions = options ?? {
      systemReducedMotion: false,
      configReducedMotion: "system",
      durationScale: 1,
    };
    super(TextModel.#deriveState(resolved, resolved.defaultExpanded === true));
  }

  static resolveDefaultTag(
    variant: NonNullable<TextProps["variant"]>,
  ): NonNullable<TextProps["as"]> {
    if (variant === "body") {
      return "p";
    }
    if (variant === "label") {
      return "label";
    }
    return "span";
  }

  static #deriveState(options: TextOptions, expanded: boolean): TextState {
    const variant = options.variant ?? "body";
    const tag = options.as ?? TextModel.resolveDefaultTag(variant);
    const canExpand =
      options.expandable === true &&
      options.numberOfLines !== undefined &&
      options.numberOfLines > 0;
    const effectiveLines = canExpand && expanded ? undefined : options.numberOfLines;
    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;

    return {
      ready: true,
      variant,
      tag,
      canExpand,
      expanded,
      effectiveLines,
      expandLabel: options.expandLabel ?? "Show more",
      collapseLabel: options.collapseLabel ?? "Show less",
      reducedMotion,
    };
  }

  syncOptions(options: TextOptions): void {
    this.syncStateSilent((prev) => {
      const next = TextModel.#deriveState(options, prev.expanded);
      if (
        prev.ready === next.ready &&
        prev.variant === next.variant &&
        prev.tag === next.tag &&
        prev.canExpand === next.canExpand &&
        prev.effectiveLines === next.effectiveLines &&
        prev.expandLabel === next.expandLabel &&
        prev.collapseLabel === next.collapseLabel &&
        prev.reducedMotion === next.reducedMotion
      ) {
        return prev;
      }
      return next;
    });
  }

  toggleExpanded(numberOfLines?: number): void {
    this.updateState((prev) => {
      const nextExpanded = !prev.expanded;
      const effectiveLines = prev.canExpand && nextExpanded ? undefined : numberOfLines;
      return { ...prev, expanded: nextExpanded, effectiveLines };
    });
  }
}
