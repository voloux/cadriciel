import { PresentationModel } from "@voloux/ui/core";

import { clampSplitRatio } from "../utils/clamp_split_ratio.js";

import type { SplitPaneOptions } from "../types/split_pane_options.js";
import type { SplitPaneState } from "../types/split_pane_state.js";

export class SplitPaneModel extends PresentationModel<SplitPaneState> {
  static readonly FALLBACK_CONTAINER_SPAN = 1000;

  constructor(options?: SplitPaneOptions) {
    const resolvedOptions: SplitPaneOptions = options ?? {
      resizingEnabled: true,
      doubleClickWindowMs: 300,
      systemReducedMotion: false,
      configReducedMotion: "system",
      durationScale: 1,
    };
    const minRatio = resolvedOptions.minRatio ?? 0.15;
    const maxRatio = resolvedOptions.maxRatio ?? 0.85;
    const defaultRatio = clampSplitRatio(resolvedOptions.initialRatio ?? 0.5, minRatio, maxRatio);

    super(
      SplitPaneModel.#deriveState(
        resolvedOptions,
        defaultRatio,
        false,
        false,
        SplitPaneModel.FALLBACK_CONTAINER_SPAN,
      ),
    );
  }

  static #deriveState(
    options: SplitPaneOptions,
    internalRatio: number,
    focused: boolean,
    hovered: boolean,
    containerSpan: number,
  ): SplitPaneState {
    const orientation = options.orientation ?? "horizontal";
    const isHorizontal = orientation === "horizontal";
    const minRatio = options.minRatio ?? 0.15;
    const maxRatio = options.maxRatio ?? 0.85;
    const step = options.step ?? 0.05;
    const collapsible = options.collapsible === true;
    const defaultRatio = clampSplitRatio(options.initialRatio ?? 0.5, minRatio, maxRatio);
    const currentRatio = options.ratio ?? internalRatio;
    const effectiveSpan =
      containerSpan > 0 ? containerSpan : SplitPaneModel.FALLBACK_CONTAINER_SPAN;
    // With resizing switched off the handle is a plain divider unless Enter can still collapse.
    const handleInteractive = options.resizingEnabled || collapsible;
    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;

    return {
      ready: true,
      orientation,
      isHorizontal,
      minRatio,
      maxRatio,
      step,
      collapsible,
      defaultRatio,
      internalRatio,
      currentRatio,
      focused,
      hovered,
      containerSpan,
      effectiveSpan,
      resizingEnabled: options.resizingEnabled,
      handleInteractive,
      doubleClickWindowMs: options.doubleClickWindowMs,
      reducedMotion,
    };
  }

  /** Limits that change later move the divider. A collapsed pane stays collapsed. */
  static #limitRatio(prev: Readonly<SplitPaneState>, options: SplitPaneOptions): number {
    const minRatio = options.minRatio ?? 0.15;
    const maxRatio = options.maxRatio ?? 0.85;
    const collapsible = options.collapsible === true;
    const isUnchanged =
      prev.minRatio === minRatio && prev.maxRatio === maxRatio && prev.collapsible === collapsible;
    return isUnchanged || (collapsible && prev.internalRatio === 0)
      ? prev.internalRatio
      : clampSplitRatio(prev.internalRatio, minRatio, maxRatio);
  }

  syncOptions(options: SplitPaneOptions): void {
    this.syncStateSilent((prev) => {
      const next = SplitPaneModel.#deriveState(
        options,
        SplitPaneModel.#limitRatio(prev, options),
        prev.focused,
        prev.hovered,
        prev.containerSpan,
      );
      if (
        prev.ready === next.ready &&
        prev.orientation === next.orientation &&
        prev.isHorizontal === next.isHorizontal &&
        prev.minRatio === next.minRatio &&
        prev.maxRatio === next.maxRatio &&
        prev.step === next.step &&
        prev.collapsible === next.collapsible &&
        prev.defaultRatio === next.defaultRatio &&
        prev.internalRatio === next.internalRatio &&
        prev.currentRatio === next.currentRatio &&
        prev.focused === next.focused &&
        prev.hovered === next.hovered &&
        prev.containerSpan === next.containerSpan &&
        prev.effectiveSpan === next.effectiveSpan &&
        prev.resizingEnabled === next.resizingEnabled &&
        prev.handleInteractive === next.handleInteractive &&
        prev.doubleClickWindowMs === next.doubleClickWindowMs &&
        prev.reducedMotion === next.reducedMotion
      ) {
        return prev;
      }
      return next;
    });
  }

  setInternalRatio(nextRatio: number, isControlled: boolean): void {
    if (isControlled) {
      return;
    }
    this.updateState((prev) => {
      if (prev.internalRatio === nextRatio && prev.currentRatio === nextRatio) {
        return prev;
      }
      return { ...prev, internalRatio: nextRatio, currentRatio: nextRatio };
    });
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => {
      if (prev.focused === focused) {
        return prev;
      }
      return { ...prev, focused };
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

  setContainerSpan(span: number): void {
    if (span <= 0) {
      return;
    }
    this.updateState((prev) => {
      if (prev.containerSpan === span && prev.effectiveSpan === span) {
        return prev;
      }
      return { ...prev, containerSpan: span, effectiveSpan: span };
    });
  }
}
