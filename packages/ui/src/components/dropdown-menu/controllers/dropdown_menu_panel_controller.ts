import {
  BaseController,
  GesturePhysicsController,
  RovingFocusController,
  TypeaheadController,
  isBrowserShortcut,
} from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { DropdownMenuPanelModel } from "../models/dropdown_menu_panel_model.js";
import { buildFocusableMenuMap } from "../utils/build_focusable_menu_map.js";

import type { CartesianPoint } from "@voloux/ui/core";

import type { DropdownMenuItem } from "../types/dropdown_menu_item.js";
import type { DropdownMenuPanelKeyEvent } from "../types/dropdown_menu_panel_key_event.js";
import type { DropdownMenuPanelPointerEvent } from "../types/dropdown_menu_panel_pointer_event.js";
import type { DropdownMenuPanelState } from "../types/dropdown_menu_panel_state.js";
import type { DropdownMenuPanelSyncOptions } from "../types/dropdown_menu_panel_sync_options.js";
import type { DropdownMenuTypeaheadSession } from "../types/dropdown_menu_typeahead_session.js";
import type { FocusableMenuMap } from "../types/focusable_menu_map.js";

export class DropdownMenuPanelController extends BaseController<
  DropdownMenuPanelState,
  DropdownMenuPanelModel
> {
  static readonly SUBMENU_OFFSET_X = 180;
  static readonly SUBMENU_HALF_HEIGHT = 120;

  readonly #itemRefs = new Map<number, unknown>();
  #items: readonly DropdownMenuItem[] = [];
  #focusMap: FocusableMenuMap = buildFocusableMenuMap([]);
  #roving: RovingFocusController;
  #level = 0;
  #isRtl = false;
  #onCloseAll: () => void = () => undefined;
  #onCloseLevel: () => void = () => undefined;
  #onSelectItem: (item: DropdownMenuItem) => void = () => undefined;
  #menuNode: unknown = null;
  #submenuNode: unknown = null;
  #pointerOrigin: CartesianPoint | null = null;
  #prevPointer: CartesianPoint | null = null;
  #lastPointer: CartesianPoint | null = null;
  #typeaheadSession: DropdownMenuTypeaheadSession | null = null;

  constructor(items: readonly DropdownMenuItem[] = []) {
    const focusMap = buildFocusableMenuMap(items);
    const roving = new RovingFocusController({
      count: focusMap.focusableToItemIndex.length,
      orientation: "vertical",
      wrap: true,
      disabledIndices: focusMap.disabledFocusableIndices,
    });
    super(new DropdownMenuPanelModel(roving.getActiveIndex()));
    this.#items = items;
    this.#focusMap = focusMap;
    this.#roving = roving;
  }

  static resolveMenuItemRole(
    itemType: DropdownMenuItem["type"],
  ): "menuitem" | "menuitemcheckbox" | "menuitemradio" {
    return DropdownMenuPanelModel.resolveMenuItemRole(itemType);
  }

  syncOptions(options: DropdownMenuPanelSyncOptions): void {
    this.#level = options.level;
    this.#isRtl = options.isRtl;
    this.#onCloseAll = options.onCloseAll;
    this.#onCloseLevel = options.onCloseLevel;
    this.#onSelectItem = options.onSelectItem;

    if (this.#items !== options.items) {
      const activeItemId = this.getActiveItem()?.id;
      this.#items = options.items;
      this.#focusMap = buildFocusableMenuMap(options.items);
      const { focusableToItemIndex, disabledFocusableIndices } = this.#focusMap;
      const movedIndex = focusableToItemIndex.findIndex(
        (itemIndex) => options.items[itemIndex]?.id === activeItemId,
      );
      this.#roving = new RovingFocusController({
        count: focusableToItemIndex.length,
        orientation: "vertical",
        wrap: true,
        disabledIndices: disabledFocusableIndices,
        initialIndex:
          movedIndex === -1
            ? Math.min(this.getState().activeFocusableIndex, focusableToItemIndex.length - 1)
            : movedIndex,
      });
      this.model.setActiveFocusableIndex(this.#roving.getActiveIndex());
    }
  }

  /** The item that the keyboard is on. */
  getActiveItem(): DropdownMenuItem | undefined {
    const itemIndex = this.#focusMap.focusableToItemIndex[this.getState().activeFocusableIndex];
    return itemIndex === undefined ? undefined : this.#items[itemIndex];
  }

  getFocusMap(): FocusableMenuMap {
    return this.#focusMap;
  }

  setMenuNode(node: unknown): void {
    this.#menuNode = node;
  }

  setSubmenuNode(node: unknown): void {
    this.#submenuNode = node;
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

  focusItem(focusableIdx: number): void {
    const node = this.#itemRefs.get(focusableIdx);
    DomInteractionController.focusDomElement(node ?? this.#menuNode);
  }

  handlePointerMove(event: DropdownMenuPanelPointerEvent): void {
    this.#prevPointer = this.#lastPointer;
    this.#lastPointer = { x: event.clientX, y: event.clientY };
  }

  closeSubmenu(): void {
    this.model.setOpenSubmenuId(null);
    this.#pointerOrigin = null;
    this.focusItem(this.getState().activeFocusableIndex);
  }

  activateItem(item: DropdownMenuItem): void {
    if (item.disabled === true) {
      return;
    }
    const hasSubmenu = item.children !== undefined && item.children.length > 0;
    if (hasSubmenu) {
      this.model.setOpenSubmenuId(item.id);
      return;
    }
    this.#onSelectItem(item);
  }

  handleItemHover(item: DropdownMenuItem, focusableIdx: number): void {
    if (item.disabled === true) {
      return;
    }

    const openSubmenuId = this.getState().openSubmenuId;
    if (
      openSubmenuId !== null &&
      openSubmenuId !== item.id &&
      this.#pointerOrigin !== null &&
      this.#lastPointer !== null
    ) {
      const origin = this.#pointerOrigin;
      const liveRect = DropdownMenuPanelController.#readBoundingRect(this.#submenuNode);
      if (liveRect !== null) {
        const movingToward =
          this.#prevPointer === null ||
          GesturePhysicsController.isPointerMovingTowardRect(
            this.#prevPointer,
            this.#lastPointer,
            liveRect,
          );
        if (
          movingToward &&
          GesturePhysicsController.isPointInSafeHoverCorridor(this.#lastPointer, origin, liveRect)
        ) {
          return;
        }
      } else {
        const submenuOffsetX = this.#isRtl
          ? -DropdownMenuPanelController.SUBMENU_OFFSET_X
          : DropdownMenuPanelController.SUBMENU_OFFSET_X;
        const vertexB: CartesianPoint = {
          x: origin.x + submenuOffsetX,
          y: origin.y - DropdownMenuPanelController.SUBMENU_HALF_HEIGHT,
        };
        const vertexC: CartesianPoint = {
          x: origin.x + submenuOffsetX,
          y: origin.y + DropdownMenuPanelController.SUBMENU_HALF_HEIGHT,
        };
        if (
          GesturePhysicsController.isPointInSafeTriangle(
            this.#lastPointer,
            origin,
            vertexB,
            vertexC,
          )
        ) {
          return;
        }
      }
    }

    const nextIdx = this.#roving.setActiveIndex(focusableIdx);
    this.model.setActiveFocusableIndex(nextIdx);
    this.focusItem(nextIdx);

    const hasSubmenu = item.children !== undefined && item.children.length > 0;
    if (hasSubmenu) {
      this.model.setOpenSubmenuId(item.id);
      this.#pointerOrigin = this.#lastPointer;
    } else {
      this.model.setOpenSubmenuId(null);
      this.#pointerOrigin = null;
    }
  }

  handleKeyDown(event: DropdownMenuPanelKeyEvent): void {
    if (isBrowserShortcut(event)) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.#onCloseAll();
      return;
    }

    if (event.key === "Tab") {
      event.stopPropagation();
      this.#onCloseAll();
      return;
    }

    const closeSubmenuKey = this.#isRtl ? "ArrowRight" : "ArrowLeft";
    const openSubmenuKey = this.#isRtl ? "ArrowLeft" : "ArrowRight";

    if (event.key === closeSubmenuKey && this.#level > 0) {
      event.preventDefault();
      event.stopPropagation();
      this.#onCloseLevel();
      return;
    }

    if (
      event.key === "ArrowDown" ||
      event.key === "ArrowUp" ||
      event.key === "Home" ||
      event.key === "End" ||
      event.key === "PageUp" ||
      event.key === "PageDown"
    ) {
      event.preventDefault();
      event.stopPropagation();
      const nextIndex = this.#roving.move(event.key);
      this.model.setActiveFocusableIndex(nextIndex);
      this.focusItem(nextIndex);
      return;
    }

    const activeFocusableIndex = this.getState().activeFocusableIndex;
    const activeItem = this.getActiveItem();

    if (event.key === openSubmenuKey) {
      if (
        activeItem !== undefined &&
        activeItem.disabled !== true &&
        activeItem.children !== undefined &&
        activeItem.children.length > 0
      ) {
        event.preventDefault();
        event.stopPropagation();
        this.model.setOpenSubmenuId(activeItem.id);
      }
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      if (activeItem !== undefined) {
        this.activateItem(activeItem);
      }
      return;
    }

    if (event.key.length === 1) {
      event.stopPropagation();
      let session = this.#typeaheadSession;
      if (
        session === null ||
        session.labels !== this.#focusMap.labels ||
        session.lastMatchIndex !== activeFocusableIndex
      ) {
        session = {
          controller: new TypeaheadController({
            items: this.#focusMap.labels,
            activeIndex: activeFocusableIndex,
          }),
          labels: this.#focusMap.labels,
          lastMatchIndex: activeFocusableIndex,
        };
        this.#typeaheadSession = session;
      }
      const matched = session.controller.pushChar(event.key, Date.now());
      if (matched >= 0) {
        const nextIdx = this.#roving.setActiveIndex(matched);
        session.lastMatchIndex = nextIdx;
        this.model.setActiveFocusableIndex(nextIdx);
        this.focusItem(nextIdx);
      }
    }
  }

  static #readBoundingRect(
    node: unknown,
  ): {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  } | null {
    if (typeof node !== "object" || node === null) {
      return null;
    }
    const getRectFn: unknown = Reflect.get(node, "getBoundingClientRect");
    if (typeof getRectFn !== "function") {
      return null;
    }
    const rect: unknown = Reflect.apply(getRectFn, node, []);
    if (typeof rect !== "object" || rect === null) {
      return null;
    }
    const left: unknown = Reflect.get(rect, "left");
    const top: unknown = Reflect.get(rect, "top");
    const width: unknown = Reflect.get(rect, "width");
    const height: unknown = Reflect.get(rect, "height");
    if (
      typeof left === "number" &&
      typeof top === "number" &&
      typeof width === "number" &&
      typeof height === "number" &&
      (width > 0 || height > 0)
    ) {
      return { x: left, y: top, width, height };
    }
    return null;
  }

  handleItemKeyDown(event: DropdownMenuPanelKeyEvent): void {
    if (event.key === "Enter" || event.key === " ") {
      event.stopPropagation();
      return;
    }
    this.handleKeyDown(event);
  }
}
