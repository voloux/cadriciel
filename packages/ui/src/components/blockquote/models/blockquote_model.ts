import { PresentationModel } from "@voloux/ui/core";

import type { BlockquoteOptions } from "../types/blockquote_options.js";
import type { BlockquoteState } from "../types/blockquote_state.js";

export class BlockquoteModel extends PresentationModel<BlockquoteState> {
  constructor(options?: BlockquoteOptions) {
    const resolved: BlockquoteOptions = options ?? {
      hasAuthor: false,
      hasCite: false,
      systemReducedMotion: false,
      configReducedMotion: "system",
      durationScale: 1,
    };
    const initialExpanded = resolved.defaultExpanded === true;
    super(BlockquoteModel.#deriveState(resolved, initialExpanded, !initialExpanded, false, false));
  }

  static #deriveState(
    options: BlockquoteOptions,
    expanded: boolean,
    clamped: boolean,
    toggleHovered: boolean,
    togglePressed: boolean,
  ): BlockquoteState {
    const tone = options.tone ?? "brand";
    const collapsedLines = options.collapsedLines ?? 3;
    const isCollapsible = options.collapsible === true;
    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;
    const collapseDelayMs = Math.max(0, Math.round(180 * options.durationScale));

    return {
      ready: true,
      tone,
      collapsedLines,
      isCollapsible,
      expanded,
      clamped,
      toggleHovered,
      togglePressed,
      reducedMotion,
      collapseDelayMs,
      hasAuthor: options.hasAuthor,
      hasCite: options.hasCite,
      expandLabel: options.expandLabel ?? "Read more",
      collapseLabel: options.collapseLabel ?? "Show less",
    };
  }

  syncOptions(options: BlockquoteOptions): void {
    this.syncStateSilent((prev) => {
      const next = BlockquoteModel.#deriveState(
        options,
        prev.expanded,
        prev.clamped,
        prev.toggleHovered,
        prev.togglePressed,
      );
      if (
        prev.ready === next.ready &&
        prev.tone === next.tone &&
        prev.collapsedLines === next.collapsedLines &&
        prev.isCollapsible === next.isCollapsible &&
        prev.reducedMotion === next.reducedMotion &&
        prev.collapseDelayMs === next.collapseDelayMs &&
        prev.hasAuthor === next.hasAuthor &&
        prev.hasCite === next.hasCite &&
        prev.expandLabel === next.expandLabel &&
        prev.collapseLabel === next.collapseLabel
      ) {
        return prev;
      }
      return next;
    });
  }

  setExpanded(expanded: boolean): void {
    this.updateState((prev) => {
      if (prev.expanded === expanded) {
        return prev;
      }
      return { ...prev, expanded };
    });
  }

  setClamped(clamped: boolean): void {
    this.updateState((prev) => {
      if (prev.clamped === clamped) {
        return prev;
      }
      return { ...prev, clamped };
    });
  }

  setToggleHovered(toggleHovered: boolean): void {
    this.updateState((prev) => {
      if (prev.toggleHovered === toggleHovered) {
        return prev;
      }
      return { ...prev, toggleHovered };
    });
  }

  setTogglePressed(togglePressed: boolean): void {
    this.updateState((prev) => {
      if (prev.togglePressed === togglePressed) {
        return prev;
      }
      return { ...prev, togglePressed };
    });
  }
}
