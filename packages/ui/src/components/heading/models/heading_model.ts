import { PresentationModel } from "@voloux/ui/core";

import type { HeadingOptions } from "../types/heading_options.js";
import type { HeadingState } from "../types/heading_state.js";

export class HeadingModel extends PresentationModel<HeadingState> {
  constructor(options?: HeadingOptions) {
    super(
      HeadingModel.#deriveState(
        options ?? { systemReducedMotion: false, configReducedMotion: "system", durationScale: 1 },
        false,
        false,
      ),
    );
  }

  static resolveHeadingTag(level: 1 | 2 | 3 | 4 | 5 | 6): "h1" | "h2" | "h3" | "h4" | "h5" | "h6" {
    switch (level) {
      case 1: {
        return "h1";
      }
      case 2: {
        return "h2";
      }
      case 3: {
        return "h3";
      }
      case 4: {
        return "h4";
      }
      case 5: {
        return "h5";
      }
      case 6: {
        return "h6";
      }
    }
  }

  static #deriveState(
    options: HeadingOptions,
    headingHovered: boolean,
    anchorFocused: boolean,
  ): HeadingState {
    const level = options.level ?? 2;
    const tag = HeadingModel.resolveHeadingTag(level);
    const resolvedId = options.anchorId ?? options.id;
    const hasAnchor = options.anchorId !== undefined && options.anchorId.length > 0;
    const targetHref = hasAnchor ? (options.anchorHref ?? `#${options.anchorId ?? ""}`) : undefined;
    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;

    return {
      ready: true,
      level,
      tag,
      resolvedId,
      hasAnchor,
      targetHref,
      copyLabel: options.copyAnchorLabel ?? "Copy section link",
      copiedLabel: options.copiedAnchorLabel ?? "Copied",
      headingHovered,
      anchorFocused,
      reducedMotion,
    };
  }

  syncOptions(options: HeadingOptions): void {
    this.syncStateSilent((prev) => {
      const next = HeadingModel.#deriveState(options, prev.headingHovered, prev.anchorFocused);
      if (
        prev.ready === next.ready &&
        prev.level === next.level &&
        prev.tag === next.tag &&
        prev.resolvedId === next.resolvedId &&
        prev.hasAnchor === next.hasAnchor &&
        prev.targetHref === next.targetHref &&
        prev.copyLabel === next.copyLabel &&
        prev.copiedLabel === next.copiedLabel &&
        prev.reducedMotion === next.reducedMotion
      ) {
        return prev;
      }
      return next;
    });
  }

  setHeadingHovered(headingHovered: boolean): void {
    this.updateState((prev) => {
      if (prev.headingHovered === headingHovered) {
        return prev;
      }
      return { ...prev, headingHovered };
    });
  }

  setAnchorFocused(anchorFocused: boolean): void {
    this.updateState((prev) => {
      if (prev.anchorFocused === anchorFocused) {
        return prev;
      }
      return { ...prev, anchorFocused };
    });
  }
}
