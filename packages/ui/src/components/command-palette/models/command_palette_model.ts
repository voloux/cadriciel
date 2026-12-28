import { BaseModel } from "@voloux/ui/core";

import { orderCommandItems } from "../utils/order_command_items.js";

import type { CommandPaletteItem } from "../types/command_palette_item.js";
import type { CommandPaletteModelOptions } from "../types/command_palette_model_options.js";
import type { CommandPaletteState } from "../types/command_palette_state.js";

export class CommandPaletteModel extends BaseModel<CommandPaletteState> {
  #items: readonly CommandPaletteItem[];
  #recentIds: readonly string[] | undefined;

  constructor(options: CommandPaletteModelOptions) {
    const filteredItems = orderCommandItems(options.items, "", options.recentIds);
    const clampedActiveIndex = filteredItems.length > 0 ? 0 : -1;
    super({
      open: options.open,
      query: "",
      pageStack: [],
      activeIndex: 0,
      clampedActiveIndex,
      closeHovered: false,
      pageDirection: "none",
      filteredItems,
      activeParent: undefined,
      activeItemId:
        clampedActiveIndex >= 0 ? filteredItems[clampedActiveIndex]?.item.id : undefined,
      recentSet: new Set(options.recentIds ?? []),
    });
    this.#items = options.items;
    this.#recentIds = options.recentIds;
  }

  syncOptions(options: CommandPaletteModelOptions): void {
    const prev = this.getState();
    const openChanged = prev.open !== options.open;
    const itemsChanged = this.#items !== options.items;
    const recentChanged = this.#recentIds !== options.recentIds;

    if (!openChanged && !itemsChanged && !recentChanged) {
      return;
    }

    this.#items = options.items;
    this.#recentIds = options.recentIds;

    const resetForOpen = openChanged && options.open;
    const query = resetForOpen ? "" : prev.query;
    const pageStack = resetForOpen ? [] : prev.pageStack;
    const activeIndex = resetForOpen ? 0 : prev.activeIndex;
    const pageDirection = resetForOpen ? "none" : prev.pageDirection;
    const activeParent = pageStack.at(-1);
    const currentSourceItems = activeParent?.children ?? options.items;
    const filteredItems = orderCommandItems(
      currentSourceItems,
      query,
      pageStack.length === 0 ? options.recentIds : undefined,
    );
    const clampedActiveIndex =
      filteredItems.length > 0 ? Math.min(activeIndex, filteredItems.length - 1) : -1;
    const recentSet = recentChanged ? new Set(options.recentIds ?? []) : prev.recentSet;

    this.syncStateSilent((current) => ({
      ...current,
      open: options.open,
      query,
      pageStack,
      activeIndex,
      clampedActiveIndex,
      pageDirection,
      filteredItems,
      activeParent,
      activeItemId:
        clampedActiveIndex >= 0 ? filteredItems[clampedActiveIndex]?.item.id : undefined,
      recentSet,
      closeHovered: !resetForOpen && current.closeHovered,
    }));
  }

  setQuery(query: string): void {
    this.#commitDerived({ query, activeIndex: 0 });
  }

  setActiveIndex(activeIndex: number): void {
    const prev = this.getState();
    const clampedActiveIndex =
      prev.filteredItems.length > 0 ? Math.min(activeIndex, prev.filteredItems.length - 1) : -1;
    const activeItemId =
      clampedActiveIndex >= 0 ? prev.filteredItems[clampedActiveIndex]?.item.id : undefined;
    this.updateState((current) =>
      current.activeIndex === activeIndex &&
      current.clampedActiveIndex === clampedActiveIndex &&
      current.activeItemId === activeItemId
        ? current
        : { ...current, activeIndex, clampedActiveIndex, activeItemId },
    );
  }

  pushPage(item: CommandPaletteItem): void {
    const nextStack = [...this.getState().pageStack, item];
    this.#commitDerived({ pageStack: nextStack, query: "", activeIndex: 0, pageDirection: "push" });
  }

  popPage(): void {
    const prevStack = this.getState().pageStack;
    if (prevStack.length === 0) {
      return;
    }
    const nextStack = prevStack.slice(0, -1);
    this.#commitDerived({ pageStack: nextStack, activeIndex: 0, pageDirection: "pop" });
  }

  resetSession(): void {
    this.#commitDerived({ query: "", pageStack: [], activeIndex: 0, pageDirection: "none" });
  }

  setCloseHovered(closeHovered: boolean): void {
    this.updateState((prev) =>
      prev.closeHovered === closeHovered ? prev : { ...prev, closeHovered },
    );
  }

  #commitDerived(
    patch: Partial<
      Pick<CommandPaletteState, "query" | "pageStack" | "activeIndex" | "pageDirection">
    >,
  ): void {
    this.updateState((prev) => {
      const query = patch.query ?? prev.query;
      const pageStack = patch.pageStack ?? prev.pageStack;
      const activeIndex = patch.activeIndex ?? prev.activeIndex;
      const pageDirection = patch.pageDirection ?? prev.pageDirection;
      const activeParent = pageStack.at(-1);
      const currentSourceItems = activeParent?.children ?? this.#items;
      const filteredItems = orderCommandItems(
        currentSourceItems,
        query,
        pageStack.length === 0 ? this.#recentIds : undefined,
      );
      const clampedActiveIndex =
        filteredItems.length > 0 ? Math.min(activeIndex, filteredItems.length - 1) : -1;
      return {
        ...prev,
        query,
        pageStack,
        activeIndex,
        clampedActiveIndex,
        pageDirection,
        filteredItems,
        activeParent,
        activeItemId:
          clampedActiveIndex >= 0 ? filteredItems[clampedActiveIndex]?.item.id : undefined,
      };
    });
  }
}
