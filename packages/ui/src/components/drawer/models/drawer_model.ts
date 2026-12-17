import { DisclosureModel } from "@voloux/ui/core";

import type { DrawerPhysicalSide } from "../types/drawer_physical_side.js";

export class DrawerModel extends DisclosureModel {
  static readonly DRAWER_ID = "drawer";

  constructor(initialOpen = false) {
    super({
      mode: "single",
      collapsible: true,
      initialOpenIds: initialOpen ? [DrawerModel.DRAWER_ID] : [],
    });
  }

  static resolveSlideAnimation(physicalSide: DrawerPhysicalSide, exiting: boolean): string {
    if (exiting) {
      return `vx-drawer-out-${physicalSide} var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards`;
    }
    return `vx-drawer-in-${physicalSide} var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)`;
  }

  static shouldInvertResizeDelta(physicalSide: DrawerPhysicalSide, isRtlConfig: boolean): boolean {
    if (physicalSide === "left") {
      return isRtlConfig;
    }
    if (physicalSide === "right") {
      return !isRtlConfig;
    }
    return physicalSide === "bottom";
  }

  static resolveDismissSignedDirection(
    physicalSide: DrawerPhysicalSide,
    isRtlConfig: boolean,
  ): 1 | -1 {
    const isHorizontal = physicalSide === "left" || physicalSide === "right";
    const swipeDirSign = isHorizontal && isRtlConfig ? -1 : 1;
    const dismissPhysicalSign = physicalSide === "left" || physicalSide === "top" ? -1 : 1;
    return dismissPhysicalSign * swipeDirSign > 0 ? 1 : -1;
  }

  isDrawerOpen(): boolean {
    return this.isOpen(DrawerModel.DRAWER_ID);
  }

  syncOpen(open: boolean): void {
    this.syncStateSilent((prev) => {
      const currentlyOpen = prev.openIds.includes(DrawerModel.DRAWER_ID);
      if (currentlyOpen === open) {
        return prev;
      }
      return { ...prev, openIds: open ? [DrawerModel.DRAWER_ID] : [] };
    });
  }
}
