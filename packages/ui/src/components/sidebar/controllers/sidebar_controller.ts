import { BaseController } from "@voloux/ui/core";

import { SidebarModel } from "../models/sidebar_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { SidebarModelOptions } from "../types/sidebar_model_options.js";
import type { SidebarState } from "../types/sidebar_state.js";

export class SidebarController extends BaseController<SidebarState, SidebarModel> {
  #lastResizeClickMs = 0;

  constructor(modelOrOptions: SidebarModel | SidebarModelOptions) {
    super(
      modelOrOptions instanceof SidebarModel ? modelOrOptions : new SidebarModel(modelOrOptions),
    );
  }

  syncOptions(options: SidebarModelOptions): void {
    this.model.syncOptions(options);
  }

  toggleGroup(groupKey: string, onHaptic?: (event: HapticEvent) => void): void {
    onHaptic?.("selection");
    this.model.toggleGroup(groupKey);
  }

  setCollapsed(
    nextCollapsed: boolean,
    callbacks?: {
      readonly onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (this.model.setCollapsed(nextCollapsed)) {
      callbacks?.onHaptic?.("selection");
      callbacks?.onCollapsedChange?.(nextCollapsed);
    }
  }

  toggleCollapsed(callbacks?: {
    readonly onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    this.setCollapsed(!this.model.getState().collapsed, callbacks);
  }

  selectItem(
    itemId: string,
    disabled: boolean | undefined,
    callbacks?: {
      readonly onSelect?: ((id: string) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (disabled === true) {
      return;
    }
    callbacks?.onHaptic?.("selection");
    callbacks?.onSelect?.(itemId);
  }

  handleResizeChange(
    nextWidth: number,
    context: {
      readonly collapseThreshold: number;
      readonly onWidthChange?: ((width: number) => void) | undefined;
    },
  ): void {
    const { customWidth } = this.getState();
    this.model.setCustomWidth(nextWidth);
    if (nextWidth > context.collapseThreshold && nextWidth !== customWidth) {
      context.onWidthChange?.(nextWidth);
    }
  }

  handleResizeEnd(
    finalWidth: number,
    context: {
      readonly collapseThreshold: number;
      readonly minWidth: number;
      readonly onWidthChange?: ((width: number) => void) | undefined;
      readonly onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (finalWidth <= context.collapseThreshold) {
      this.model.setCustomWidth(null);
      this.setCollapsed(true, {
        onCollapsedChange: context.onCollapsedChange,
        onHaptic: context.onHaptic,
      });
      context.onHaptic?.("snap");
      return;
    }
    if (finalWidth < context.minWidth) {
      this.model.setCustomWidth(context.minWidth);
      context.onWidthChange?.(context.minWidth);
      context.onHaptic?.("snap");
    }
  }

  handleResizeClick(doubleTapWindowMs: number, onDoubleClick: () => void): void {
    const now = Date.now();
    if (now - this.#lastResizeClickMs <= Math.max(300, doubleTapWindowMs)) {
      this.#lastResizeClickMs = 0;
      onDoubleClick();
      return;
    }
    this.#lastResizeClickMs = now;
  }

  handleSwipeCommit(
    dir: -1 | 1,
    callbacks?: {
      readonly onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const isCollapsed = this.model.getState().collapsed;
    if (dir === -1 && !isCollapsed) {
      this.setCollapsed(true, callbacks);
    } else if (dir === 1 && isCollapsed) {
      this.setCollapsed(false, callbacks);
    }
  }

  protected override onUnmount(): void {
    this.#lastResizeClickMs = 0;
  }
}
