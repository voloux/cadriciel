import { createOpenChangeDetails, DisclosureController } from "@voloux/ui/core";

import { AlertDialogModel } from "../models/alert_dialog_model.js";

import type { OpenChangeDetails } from "@voloux/ui/core";

import type { AlertDialogSyncOptions } from "../types/alert_dialog_sync_options.js";

export class AlertDialogController extends DisclosureController {
  readonly #dialogModel: AlertDialogModel;
  #pointerDownInsidePanel = false;
  #onConfirm: (() => void) | undefined;
  #onCancel: (() => void) | undefined;
  #onOpenChange: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;

  constructor(modelOrOpen?: AlertDialogModel | boolean) {
    const model =
      modelOrOpen instanceof AlertDialogModel
        ? modelOrOpen
        : new AlertDialogModel(modelOrOpen === true);
    super(model);
    this.#dialogModel = model;
  }

  syncOptions(options: AlertDialogSyncOptions): void {
    this.#onConfirm = options.onConfirm;
    this.#onCancel = options.onCancel;
    this.#onOpenChange = options.onOpenChange;
    this.#dialogModel.syncOpen(options.open);
  }

  isDialogOpen(): boolean {
    return this.#dialogModel.isDialogOpen();
  }

  isPointerDownInsidePanel(): boolean {
    return this.#pointerDownInsidePanel;
  }

  handleBackdropPointerDown(): void {
    this.#pointerDownInsidePanel = false;
  }

  handlePanelPointerDown(): void {
    this.#pointerDownInsidePanel = true;
  }

  requestCancel(): void {
    this.#onCancel?.();
    const details = createOpenChangeDetails("close-button");
    this.#onOpenChange?.(false, details);
    if (!details.isCanceled) {
      this.close(AlertDialogModel.DIALOG_ID);
    }
  }

  requestConfirm(onHaptic?: () => void): void {
    onHaptic?.();
    this.#onConfirm?.();
    const details = createOpenChangeDetails("item-press");
    this.#onOpenChange?.(false, details);
    if (!details.isCanceled) {
      this.close(AlertDialogModel.DIALOG_ID);
    }
  }
}
