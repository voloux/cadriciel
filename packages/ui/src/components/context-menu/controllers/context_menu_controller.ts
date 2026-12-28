import {
  BaseController,
  createOpenChangeDetails,
  ElectronBridgeController,
  NestedEventGuard,
  NodeBoundsReader,
  RovingFocusController,
  isBrowserShortcut,
} from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { ContextMenuModel } from "../models/context_menu_model.js";

import type { OpenChangeDetails, OpenChangeReason } from "@voloux/ui/core";

import type { ContextMenuActionMeta } from "../types/context_menu_action_meta.js";
import type { ContextMenuItem } from "../types/context_menu_item.js";
import type { ContextMenuKeyEvent } from "../types/context_menu_key_event.js";
import type { ContextMenuPointerEvent } from "../types/context_menu_pointer_event.js";
import type { ContextMenuState } from "../types/context_menu_state.js";
import type { ContextMenuSyncOptions } from "../types/context_menu_sync_options.js";

export class ContextMenuController extends BaseController<ContextMenuState, ContextMenuModel> {
  /** The presses that a menu has taken, so that a menu around its area leaves them alone. */
  static readonly #takenPresses = new WeakSet<object>();

  /** A finger that opens the menu rests on its corner. It has to go this far to choose an item. */
  static readonly #SLIDE_PX = 16;

  readonly #bridge: ElectronBridgeController;
  readonly #itemRefs = new Map<number, unknown>();
  #items: readonly ContextMenuItem[] = [];
  #actionMeta: ContextMenuActionMeta = ContextMenuModel.buildActionMeta([]);
  #roving: RovingFocusController;
  #isControlled = false;
  #disabled = false;
  #useNativeMenu = false;
  #onOpenChange: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  #onSelect: ((itemId: string) => void) | undefined;
  /** What the press on the area has done so far: it may open the menu and then choose an item. */
  #press: "dragged" | "none" | "opened" | "started" = "none";
  #restoreFocusNode: unknown = null;
  #menuNode: unknown = null;

  constructor(modelOrOpen?: ContextMenuModel | boolean) {
    const model =
      modelOrOpen instanceof ContextMenuModel
        ? modelOrOpen
        : new ContextMenuModel(modelOrOpen === true);
    super(model);
    this.#bridge = new ElectronBridgeController();
    this.#roving = new RovingFocusController({
      count: 0,
      orientation: "vertical",
      wrap: true,
      disabledIndices: [],
    });
  }

  static buildActionMeta(items: readonly ContextMenuItem[]): ContextMenuActionMeta {
    return ContextMenuModel.buildActionMeta(items);
  }

  /** The open menu has no other menu behind the right button, so that of the browser stays away. */
  static keepBrowserMenuClosed(
    event: Pick<ContextMenuPointerEvent, "preventDefault" | "stopPropagation">,
  ): void {
    event.preventDefault();
    event.stopPropagation();
  }

  syncOptions(options: ContextMenuSyncOptions): void {
    this.#isControlled = options.controlledOpen !== undefined;
    this.#disabled = options.disabled;
    this.#useNativeMenu = options.useNativeMenu;
    this.#onOpenChange = options.onOpenChange;
    this.#onSelect = options.onSelect;
    this.#bridge.syncAdapter(options.electronAdapter);
    this.model.syncControlledOpen(options.controlledOpen);

    if (this.#items !== options.items) {
      const activeItemId = this.getActiveItem()?.id;
      this.#items = options.items;
      this.#actionMeta = ContextMenuModel.buildActionMeta(options.items);
      const { focusableToItem, disabledIndices } = this.#actionMeta;
      const movedIndex = focusableToItem.findIndex(
        (itemIndex) => options.items[itemIndex]?.id === activeItemId,
      );
      this.#roving = new RovingFocusController({
        count: focusableToItem.length,
        orientation: "vertical",
        wrap: true,
        disabledIndices,
        initialIndex:
          movedIndex === -1
            ? Math.min(this.getState().activeFocusableIndex, focusableToItem.length - 1)
            : movedIndex,
      });
      this.model.setActiveFocusableIndex(this.#roving.getActiveIndex());
    }
  }

  /** The item that the keyboard is on. */
  getActiveItem(): ContextMenuItem | undefined {
    return this.#findItem(this.getState().activeFocusableIndex);
  }

  getActionMeta(): ContextMenuActionMeta {
    return this.#actionMeta;
  }

  setMenuNode(node: unknown): void {
    this.#menuNode = node;
  }

  registerItemRef(focusableIdx: number, node: unknown): void {
    if (focusableIdx < 0) {
      return;
    }
    if (node === null) {
      this.#itemRefs.delete(focusableIdx);
    } else {
      this.#itemRefs.set(focusableIdx, node);
    }
  }

  /** Call when the menu opens, before focus moves into it. */
  rememberFocus(triggerNode: unknown): void {
    this.#restoreFocusNode = DomInteractionController.resolveReturnFocus(triggerNode);
  }

  focusActiveItem(): void {
    const idx = this.getState().activeFocusableIndex;
    DomInteractionController.focusDomElement(this.#itemRefs.get(idx) ?? this.#menuNode);
  }

  setOpenState(nextOpen: boolean, reason: OpenChangeReason = "programmatic"): void {
    const details = createOpenChangeDetails(reason);
    this.#onOpenChange?.(nextOpen, details);
    if (details.isCanceled) {
      return;
    }
    if (!this.#isControlled) {
      this.model.setOpen(nextOpen);
    }
  }

  closeMenu(reason: OpenChangeReason = "outside-press"): void {
    this.setOpenState(false, reason);
  }

  closeMenuAndRestoreFocus(reason: OpenChangeReason = "escape-key"): void {
    this.closeMenu(reason);
    DomInteractionController.restoreFocus(this.#restoreFocusNode);
  }

  canUseNativeMenu(): boolean {
    if (!this.#useNativeMenu) {
      return false;
    }
    return this.#bridge.getAdapter()?.contextMenu?.showNativeMenu !== undefined;
  }

  async openNativeMenu(x: number, y: number, onSelectTactile?: () => void): Promise<string | null> {
    const nativeItems = ContextMenuModel.toElectronMenuItems(this.#items);
    const selectedId = await this.#bridge.showNativeContextMenu(nativeItems, { x, y });
    if (selectedId === null) {
      return null;
    }
    const matched = this.#items.find(
      (item) =>
        item.id === selectedId && item.disabled !== true && (item.type ?? "action") === "action",
    );
    if (matched !== undefined) {
      onSelectTactile?.();
      matched.onSelect?.();
      this.#onSelect?.(matched.id);
    }
    return selectedId;
  }

  openAt(
    x: number,
    y: number,
    fromLongPress: boolean,
    onOpenTactile?: () => void,
    onSelectTactile?: () => void,
  ): void {
    // Browsers may send `contextmenu` for the long press that has just opened the menu.
    if (this.#disabled || this.#press === "opened" || this.#press === "dragged") {
      return;
    }
    if (!fromLongPress && this.canUseNativeMenu()) {
      void this.openNativeMenu(x, y, onSelectTactile);
      return;
    }
    if (this.#press === "started") {
      this.#press = "opened";
    }
    this.model.setAnchorPoint(x, y);
    if (!fromLongPress) {
      onOpenTactile?.();
    }
    this.model.setActiveFocusableIndex(this.#roving.move("Home"));
    this.setOpenState(true, "trigger-press");
  }

  handleContextMenu(
    event: ContextMenuPointerEvent,
    onOpenTactile?: () => void,
    onSelectTactile?: () => void,
  ): void {
    if (this.#disabled || NestedEventGuard.isFromPanel(event)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.openAt(event.clientX, event.clientY, false, onOpenTactile, onSelectTactile);
  }

  selectItem(item: ContextMenuItem, onSelectTactile?: () => void): void {
    if (item.disabled === true) {
      return;
    }
    this.#press = "none";
    onSelectTactile?.();
    item.onSelect?.();
    this.#onSelect?.(item.id);
    this.setOpenState(false, "item-press");
    DomInteractionController.restoreFocus(this.#restoreFocusNode);
  }

  /** Returns whether the press belongs to this menu, and not to one inside of its area. */
  handlePressStart(event?: object): boolean {
    const nativeEvent: unknown =
      event === undefined ? undefined : Reflect.get(event, "nativeEvent");
    const press = typeof nativeEvent === "object" && nativeEvent !== null ? nativeEvent : event;
    const isOwn =
      !this.#disabled && (press === undefined || !ContextMenuController.#takenPresses.has(press));
    if (isOwn && press !== undefined) {
      ContextMenuController.#takenPresses.add(press);
    }
    this.#press = isOwn ? "started" : "none";
    return isOwn;
  }

  handlePressDrag(): void {
    if (this.#press === "opened") {
      this.#press = "dragged";
    }
  }

  handlePressEnd(): void {
    this.#press = "none";
  }

  /** Highlights the item under the finger that has opened the menu and is still down. */
  handleSlide(event: ContextMenuPointerEvent, panelNode: unknown): void {
    const index = this.#findSlideTarget(event, panelNode);
    if (index !== -1) {
      this.model.setActiveFocusableIndex(this.#roving.setActiveIndex(index));
    }
  }

  /** Chooses the item on which that finger is lifted. Beside the items, the menu stays open. */
  handleSlideEnd(
    event: ContextMenuPointerEvent,
    panelNode: unknown,
    onSelectTactile?: () => void,
  ): void {
    const item = this.#findItem(this.#findSlideTarget(event, panelNode));
    if (item !== undefined) {
      this.selectItem(item, onSelectTactile);
    }
  }

  #findItem(focusableIndex: number): ContextMenuItem | undefined {
    const itemIndex = this.#actionMeta.focusableToItem[focusableIndex];
    return itemIndex === undefined ? undefined : this.#items[itemIndex];
  }

  /** All events of a finger go to the element that it was put on, so the items hear nothing. */
  #findSlideTarget(event: ContextMenuPointerEvent, panelNode: unknown): number {
    const { anchorX, anchorY, open } = this.getState();
    if (
      !open ||
      event.pointerType !== "touch" ||
      (this.#press !== "opened" && this.#press !== "dragged") ||
      Math.hypot(event.clientX - anchorX, event.clientY - anchorY) <
        ContextMenuController.#SLIDE_PX ||
      // Items that are scrolled out of the panel lie below or above it.
      !ContextMenuController.#isInside(event, panelNode)
    ) {
      return -1;
    }
    for (const [index, node] of this.#itemRefs) {
      if (ContextMenuController.#isInside(event, node)) {
        return this.#findItem(index)?.disabled === true ? -1 : index;
      }
    }
    return -1;
  }

  static #isInside({ clientX, clientY }: ContextMenuPointerEvent, node: unknown): boolean {
    const bounds = NodeBoundsReader.read(node);
    return (
      bounds !== null &&
      clientX >= bounds.left &&
      clientX <= bounds.right &&
      clientY >= bounds.top &&
      clientY <= bounds.bottom
    );
  }

  handleItemHoverIn(focusableIdx: number, isItemDisabled: boolean): void {
    if (focusableIdx >= 0 && !isItemDisabled) {
      this.model.setActiveFocusableIndex(this.#roving.setActiveIndex(focusableIdx));
    }
  }

  /**
   * Chooses the item that the press which opened the menu ends on, as menus of the system do. The
   * menu appears at the pointer, so only a drag to an item counts. Any other press clicks its
   * item.
   */
  handleItemPointerUp(item: ContextMenuItem, onSelectTactile?: () => void): void {
    if (this.#press === "dragged") {
      this.selectItem(item, onSelectTactile);
    }
  }

  handleKeyDown(event: ContextMenuKeyEvent, onSelectTactile?: () => void): void {
    if (isBrowserShortcut(event)) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.closeMenuAndRestoreFocus();
      return;
    }

    if (event.key === "Tab") {
      event.stopPropagation();
      this.closeMenuAndRestoreFocus();
      return;
    }

    if (
      event.key === "ArrowDown" ||
      event.key === "ArrowUp" ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      event.preventDefault();
      event.stopPropagation();
      this.model.setActiveFocusableIndex(this.#roving.move(event.key));
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      const target = this.getActiveItem();
      if (target !== undefined) {
        this.selectItem(target, onSelectTactile);
      }
    }
  }

  handleItemKeyDown(event: ContextMenuKeyEvent, onSelectTactile?: () => void): void {
    if (event.key === "Enter" || event.key === " ") {
      event.stopPropagation();
      return;
    }
    this.handleKeyDown(event, onSelectTactile);
  }
}
