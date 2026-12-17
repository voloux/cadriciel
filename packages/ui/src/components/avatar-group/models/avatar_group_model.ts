import { PresentationModel } from "@voloux/ui/core";

import type { AvatarGroupOptions } from "../types/avatar_group_options.js";
import type { AvatarGroupState } from "../types/avatar_group_state.js";

export class AvatarGroupModel extends PresentationModel<AvatarGroupState> {
  constructor(options?: AvatarGroupOptions) {
    const resolved: AvatarGroupOptions = options ?? {
      itemCount: 0,
      max: 4,
      size: "md",
      shape: "circle",
      reducedMotion: false,
      rtl: false,
    };
    super(AvatarGroupModel.#deriveState(resolved, { popoverOpen: false, hoveredIndex: null }));
  }

  static #deriveState(
    options: AvatarGroupOptions,
    interactive: { readonly popoverOpen: boolean; readonly hoveredIndex: number | null },
  ): AvatarGroupState {
    const safeMax = Math.max(1, Math.floor(options.max));
    const visibleCount = Math.min(options.itemCount, safeMax);
    const overflowCount = Math.max(0, options.itemCount - visibleCount);

    return {
      ready: true,
      popoverOpen: overflowCount > 0 ? interactive.popoverOpen : false,
      hoveredIndex: interactive.hoveredIndex,
      safeMax,
      visibleCount,
      overflowCount,
      size: options.size,
      resolvedShape: options.shape,
      reducedMotion: options.reducedMotion,
      inlineSign: options.rtl ? -1 : 1,
    };
  }

  syncOptions(options: AvatarGroupOptions): void {
    this.syncStateSilent((prev) => {
      const next = AvatarGroupModel.#deriveState(options, {
        popoverOpen: prev.popoverOpen,
        hoveredIndex: prev.hoveredIndex,
      });
      if (
        prev.ready === next.ready &&
        prev.popoverOpen === next.popoverOpen &&
        prev.safeMax === next.safeMax &&
        prev.visibleCount === next.visibleCount &&
        prev.overflowCount === next.overflowCount &&
        prev.size === next.size &&
        prev.resolvedShape === next.resolvedShape &&
        prev.reducedMotion === next.reducedMotion &&
        prev.inlineSign === next.inlineSign
      ) {
        return prev;
      }
      return next;
    });
  }

  setPopoverOpen(popoverOpen: boolean): void {
    this.updateState((prev) =>
      prev.popoverOpen === popoverOpen ? prev : { ...prev, popoverOpen },
    );
  }

  togglePopover(): void {
    this.updateState((prev) => ({ ...prev, popoverOpen: !prev.popoverOpen }));
  }

  setHoveredIndex(hoveredIndex: number | null): void {
    this.updateState((prev) =>
      prev.hoveredIndex === hoveredIndex ? prev : { ...prev, hoveredIndex },
    );
  }

  clearHoveredIndexIf(index: number): void {
    this.updateState((prev) =>
      prev.hoveredIndex === index ? { ...prev, hoveredIndex: null } : prev,
    );
  }
}
