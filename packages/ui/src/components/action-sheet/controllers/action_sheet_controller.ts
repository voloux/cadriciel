import { DisclosureController, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { ActionSheetModel } from "../models/action_sheet_model.js";

import type { OpenChangeReason } from "@voloux/ui/core";

import type { ActionSheetAction } from "../types/action_sheet_action.js";
import type { ActionSheetKeyEvent } from "../types/action_sheet_key_event.js";
import type { ActionSheetSyncOptions } from "../types/action_sheet_sync_options.js";

export class ActionSheetController extends DisclosureController {
  static readonly CANCEL_ROW_ID = ActionSheetModel.CANCEL_ROW_ID;

  readonly #sheetModel: ActionSheetModel;
  readonly #rowRefs = new Map<string, unknown>();
  #pointerDownInsidePanel = false;
  #closeOnBackdropPress = true;
  #onCancel: (() => void) | undefined;
  #onOpenChange: ((open: boolean, reason: OpenChangeReason) => void) | undefined;

  constructor(modelOrOpen?: ActionSheetModel | boolean) {
    const model =
      modelOrOpen instanceof ActionSheetModel
        ? modelOrOpen
        : new ActionSheetModel(modelOrOpen === true);
    super(model);
    this.#sheetModel = model;
  }

  static partitionActions(actions: readonly ActionSheetAction[]): {
    readonly standardActions: readonly ActionSheetAction[];
    readonly destructiveActions: readonly ActionSheetAction[];
    readonly focusableRowIds: readonly string[];
  } {
    return ActionSheetModel.partitionActions(actions);
  }

  syncOptions(options: ActionSheetSyncOptions): void {
    this.#closeOnBackdropPress = options.closeOnBackdropPress;
    this.#onCancel = options.onCancel;
    this.#onOpenChange = options.onOpenChange;
    this.#sheetModel.syncOpen(options.open);
  }

  isSheetOpen(): boolean {
    return this.#sheetModel.isSheetOpen();
  }

  registerRowRef(rowId: string, node: unknown): void {
    if (node === null) {
      this.#rowRefs.delete(rowId);
    } else {
      this.#rowRefs.set(rowId, node);
    }
  }

  handleBackdropPointerDown(): void {
    this.#pointerDownInsidePanel = false;
  }

  handleBackdropClick(onTactile?: () => void): void {
    if (this.#pointerDownInsidePanel) {
      this.#pointerDownInsidePanel = false;
      return;
    }
    if (this.#closeOnBackdropPress) {
      this.requestDismiss(onTactile, "outside-press");
    }
  }

  handleDialogPointerDown(): void {
    this.#pointerDownInsidePanel = true;
  }

  handleDialogClick(): void {
    this.#pointerDownInsidePanel = false;
  }

  requestDismiss(onTactile?: () => void, reason: OpenChangeReason = "close-button"): void {
    onTactile?.();
    this.#onCancel?.();
    this.close(ActionSheetModel.SHEET_ID);
    this.#onOpenChange?.(false, reason);
  }

  triggerAction(
    action: ActionSheetAction,
    onTactile?: (tone: "selection" | "warningError") => void,
  ): void {
    if (action.disabled === true) {
      return;
    }
    onTactile?.(action.tone === "destructive" ? "warningError" : "selection");
    action.onPress?.();
    this.close(ActionSheetModel.SHEET_ID);
    this.#onOpenChange?.(false, "item-press");
  }

  handleDialogKeyDown(
    event: ActionSheetKeyEvent,
    focusableRowIds: readonly string[],
    currentFocusedId: string | null,
    onFocusRow: (rowId: string) => void,
    onTactile?: () => void,
  ): void {
    const targetId = ActionSheetModel.resolveNextFocusRowId(
      focusableRowIds,
      currentFocusedId,
      event.key,
    );
    if (targetId === null || isBrowserShortcut(event)) {
      return;
    }
    event.preventDefault();
    onFocusRow(targetId);
    DomInteractionController.focusDomElement(this.#rowRefs.get(targetId));
    onTactile?.();
  }
}
