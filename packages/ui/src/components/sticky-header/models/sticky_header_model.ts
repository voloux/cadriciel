import { PresentationModel } from "@voloux/ui/core";

import type { SurfaceEmphasis, SurfaceTier } from "@voloux/ui/surface";

import type { StickyHeaderOptions } from "../types/sticky_header_options.js";
import type { StickyHeaderState } from "../types/sticky_header_state.js";

export class StickyHeaderModel extends PresentationModel<StickyHeaderState> {
  static readonly DEFAULT_SCROLL_THRESHOLD = 8;
  static readonly MIN_SCROLL_RAMP_PX = 32;
  static readonly HEADROOM_DELTA_PX = 6;

  constructor(options?: StickyHeaderOptions) {
    super(
      options !== undefined
        ? StickyHeaderModel.resolveInitialState(options)
        : {
            ready: true,
            threshold: StickyHeaderModel.DEFAULT_SCROLL_THRESHOLD,
            hideOnScroll: false,
            hasControlledOffset: false,
            scrollProgress: 0,
            isPinned: false,
            controlledLastOffset: 0,
            controlledHidden: false,
            windowHidden: false,
            isHidden: false,
            resolvedTier: "canvas",
            resolvedEmphasis: "ghost",
            reducedMotion: false,
            resolvedPadding: 12,
            useSafeArea: false,
          },
    );
  }

  static resolveScrollProgress(
    scrolled: boolean | undefined,
    scrollOffset: number | undefined,
    threshold: number,
  ): number {
    if (scrolled === true) {
      return 1;
    }
    if (scrollOffset === undefined || scrollOffset <= threshold) {
      return 0;
    }
    const rampDistance = Math.max(StickyHeaderModel.MIN_SCROLL_RAMP_PX, threshold * 4);
    return Math.min(1, Math.max(0, (scrollOffset - threshold) / rampDistance));
  }

  static resolvePadding(
    padding: number | string | undefined,
    spacing: Record<string, number>,
  ): number {
    if (typeof padding === "number") {
      return padding;
    }
    if (padding !== undefined) {
      const tokenVal = spacing[padding];
      if (tokenVal !== undefined) {
        return tokenVal;
      }
    }
    return spacing["3"] ?? 12;
  }

  static resolveInitialState(options: StickyHeaderOptions): StickyHeaderState {
    return StickyHeaderModel.#deriveState(options, options.scrollOffset ?? 0, false, false);
  }

  static #deriveState(
    options: StickyHeaderOptions,
    controlledLastOffset: number,
    controlledHidden: boolean,
    windowHidden: boolean,
  ): StickyHeaderState {
    const threshold = options.threshold ?? StickyHeaderModel.DEFAULT_SCROLL_THRESHOLD;
    const hideOnScroll = options.hideOnScroll === true;
    const hasControlledOffset = options.scrollOffset !== undefined;
    const scrollProgress = StickyHeaderModel.resolveScrollProgress(
      options.scrolled,
      options.scrollOffset,
      threshold,
    );
    const isPinned = scrollProgress > 0;
    const isHidden = hideOnScroll && (hasControlledOffset ? controlledHidden : windowHidden);

    const defaultPinnedEmphasis: SurfaceEmphasis =
      options.configMaterial === "liquid-glass" || options.configMaterial === "frosted"
        ? "glass"
        : "soft";

    const resolvedTier: SurfaceTier = isPinned ? (options.pinnedTier ?? "floating") : "canvas";
    const resolvedEmphasis: SurfaceEmphasis = isPinned
      ? (options.pinnedEmphasis ?? defaultPinnedEmphasis)
      : "ghost";

    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;

    const resolvedPadding = StickyHeaderModel.resolvePadding(options.padding, options.spacing);
    const useSafeArea = options.safeArea ?? options.configSafeArea === "auto";

    return {
      ready: true,
      threshold,
      hideOnScroll,
      hasControlledOffset,
      scrollProgress,
      isPinned,
      controlledLastOffset,
      controlledHidden,
      windowHidden,
      isHidden,
      resolvedTier,
      resolvedEmphasis,
      reducedMotion,
      resolvedPadding,
      useSafeArea,
    };
  }

  syncOptions(options: StickyHeaderOptions): void {
    this.syncStateSilent((prev) => {
      const threshold = options.threshold ?? StickyHeaderModel.DEFAULT_SCROLL_THRESHOLD;
      const hideOnScroll = options.hideOnScroll === true;
      let nextControlledLastOffset = prev.controlledLastOffset;
      let nextControlledHidden = prev.controlledHidden;

      if (
        hideOnScroll &&
        options.scrollOffset !== undefined &&
        options.scrollOffset !== prev.controlledLastOffset
      ) {
        const delta = options.scrollOffset - prev.controlledLastOffset;
        if (options.scrollOffset <= threshold) {
          nextControlledHidden = false;
        } else if (delta >= StickyHeaderModel.HEADROOM_DELTA_PX) {
          nextControlledHidden = true;
        } else if (delta <= -StickyHeaderModel.HEADROOM_DELTA_PX) {
          nextControlledHidden = false;
        }
        nextControlledLastOffset = options.scrollOffset;
      }

      const next = StickyHeaderModel.#deriveState(
        options,
        nextControlledLastOffset,
        nextControlledHidden,
        prev.windowHidden,
      );

      if (
        prev.ready === next.ready &&
        prev.threshold === next.threshold &&
        prev.hideOnScroll === next.hideOnScroll &&
        prev.hasControlledOffset === next.hasControlledOffset &&
        prev.scrollProgress === next.scrollProgress &&
        prev.isPinned === next.isPinned &&
        prev.controlledLastOffset === next.controlledLastOffset &&
        prev.controlledHidden === next.controlledHidden &&
        prev.windowHidden === next.windowHidden &&
        prev.isHidden === next.isHidden &&
        prev.resolvedTier === next.resolvedTier &&
        prev.resolvedEmphasis === next.resolvedEmphasis &&
        prev.reducedMotion === next.reducedMotion &&
        prev.resolvedPadding === next.resolvedPadding &&
        prev.useSafeArea === next.useSafeArea
      ) {
        return prev;
      }
      return next;
    });
  }

  setWindowHidden(hidden: boolean): void {
    this.updateState((prev) => {
      const nextIsHidden =
        prev.hideOnScroll && (prev.hasControlledOffset ? prev.controlledHidden : hidden);
      if (prev.windowHidden === hidden && prev.isHidden === nextIsHidden) {
        return prev;
      }
      return { ...prev, windowHidden: hidden, isHidden: nextIsHidden };
    });
  }

  revealForFocus(): void {
    this.updateState((prev) => {
      if (!prev.windowHidden && !prev.controlledHidden && !prev.isHidden) {
        return prev;
      }
      return { ...prev, windowHidden: false, controlledHidden: false, isHidden: false };
    });
  }
}
