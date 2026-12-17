import { createOpenChangeDetails, DisclosureController } from "@voloux/ui/core";

import { DrawerModel } from "../models/drawer_model.js";

import type { OpenChangeDetails, OpenChangeReason } from "@voloux/ui/core";

import type { DrawerPhysicalSide } from "../types/drawer_physical_side.js";
import type { DrawerSyncOptions } from "../types/drawer_sync_options.js";

export class DrawerController extends DisclosureController {
  readonly #drawerModel: DrawerModel;
  #pointerDownInsidePanel = false;
  #lastResizeClickMs = 0;
  #closeOnBackdrop = true;
  #closeOnEscape = true;
  #doubleTapWindowMs = 300;
  #onOpenChange: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;

  constructor(modelOrOpen?: DrawerModel | boolean) {
    const model =
      modelOrOpen instanceof DrawerModel ? modelOrOpen : new DrawerModel(modelOrOpen === true);
    super(model);
    this.#drawerModel = model;
  }

  static resolveSlideAnimation(physicalSide: DrawerPhysicalSide, exiting: boolean): string {
    return DrawerModel.resolveSlideAnimation(physicalSide, exiting);
  }

  static shouldInvertResizeDelta(physicalSide: DrawerPhysicalSide, isRtlConfig: boolean): boolean {
    return DrawerModel.shouldInvertResizeDelta(physicalSide, isRtlConfig);
  }

  static resolveDismissSignedDirection(
    physicalSide: DrawerPhysicalSide,
    isRtlConfig: boolean,
  ): 1 | -1 {
    return DrawerModel.resolveDismissSignedDirection(physicalSide, isRtlConfig);
  }

  syncOptions(options: DrawerSyncOptions): void {
    this.#closeOnBackdrop = options.closeOnBackdrop;
    this.#closeOnEscape = options.closeOnEscape;
    this.#doubleTapWindowMs = options.doubleTapWindowMs;
    this.#onOpenChange = options.onOpenChange;
    this.#drawerModel.syncOpen(options.open);
  }

  isDrawerOpen(): boolean {
    return this.#drawerModel.isDrawerOpen();
  }

  requestClose(onTactile?: () => void, reason: OpenChangeReason = "close-button"): void {
    const details = createOpenChangeDetails(reason);
    this.#onOpenChange?.(false, details);
    if (details.isCanceled) {
      return;
    }
    onTactile?.();
    this.close(DrawerModel.DRAWER_ID);
  }

  handleBackdropPointerDown(): void {
    this.#pointerDownInsidePanel = false;
  }

  handleBackdropClick(onTactile?: () => void): void {
    if (this.#pointerDownInsidePanel) {
      this.#pointerDownInsidePanel = false;
      return;
    }
    if (this.#closeOnBackdrop) {
      this.requestClose(onTactile, "backdrop-press");
    }
  }

  handleEscape(onTactile?: () => void): void {
    if (this.#closeOnEscape) {
      this.requestClose(onTactile, "escape-key");
    }
  }

  handlePanelPointerDown(): void {
    this.#pointerDownInsidePanel = true;
  }

  handlePanelClick(): void {
    this.#pointerDownInsidePanel = false;
  }

  handleResizeClick(now: number, onDoubleClick: () => void): void {
    if (now - this.#lastResizeClickMs <= Math.max(300, this.#doubleTapWindowMs)) {
      this.#lastResizeClickMs = 0;
      onDoubleClick();
      return;
    }
    this.#lastResizeClickMs = now;
  }
}
