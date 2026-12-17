import {
  BaseController,
  createOpenChangeDetails,
  DisclosureController,
  isComposingKeyEvent,
  RovingFocusController,
} from "@voloux/ui/core";
import { PlatformDetectorController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { CommandPaletteModel } from "../models/command_palette_model.js";

import type { OpenChangeDetails, OpenChangeReason } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";

import type { CommandPaletteItem } from "../types/command_palette_item.js";
import type { CommandPaletteKeyEvent } from "../types/command_palette_key_event.js";
import type { CommandPaletteModelOptions } from "../types/command_palette_model_options.js";
import type { CommandPaletteState } from "../types/command_palette_state.js";
import type { OrderedCommandItem } from "../types/ordered_command_item.js";

export class CommandPaletteController extends BaseController<
  CommandPaletteState,
  CommandPaletteModel
> {
  static readonly #disclosureId = "command-palette";
  static readonly #modifierGlyphs = new Set(["⌘", "⌃", "⌥", "⇧"]);
  readonly #disclosure: DisclosureController;
  #pointerDownInsidePanel = false;

  constructor(modelOrOptions: CommandPaletteModel | CommandPaletteModelOptions) {
    const model =
      modelOrOptions instanceof CommandPaletteModel
        ? modelOrOptions
        : new CommandPaletteModel(modelOrOptions);
    super(model);
    this.#disclosure = new DisclosureController({
      mode: "single",
      collapsible: true,
      initialOpenIds: model.getState().open ? [CommandPaletteController.#disclosureId] : [],
    });
  }

  static subscribePlatformNoop(): () => void {
    return (): void => undefined;
  }

  static getServerApplePlatformSnapshot(): boolean {
    return false;
  }

  static parseShortcutKeys(shortcut: string, isAppleOverride?: boolean): readonly string[] {
    const trimmed = shortcut.trim();
    if (trimmed.length === 0) {
      return [];
    }
    const isApple = isAppleOverride ?? PlatformDetectorController.isApplePlatform();
    const normalizeToken = (token: string): string => {
      if (token.toLowerCase() === "mod") {
        return isApple ? "⌘" : "Ctrl";
      }
      return token;
    };
    if (trimmed.includes("+")) {
      return trimmed
        .split("+")
        .map((part) => normalizeToken(part.trim()))
        .filter((part) => part.length > 0);
    }
    const keys: string[] = [];
    let index = 0;
    while (index < trimmed.length) {
      const ch = trimmed[index];
      if (ch !== undefined && CommandPaletteController.#modifierGlyphs.has(ch)) {
        keys.push(ch);
        index += 1;
      } else {
        break;
      }
    }
    if (keys.length > 0) {
      const rest = trimmed.slice(index).trim();
      if (rest.length > 0) {
        keys.push(rest);
      }
      return keys;
    }
    return [normalizeToken(trimmed)];
  }

  static scrollNodeIntoView(node: unknown): void {
    if (typeof node === "object" && node !== null && "scrollIntoView" in node) {
      const candidate = node.scrollIntoView;
      if (typeof candidate === "function") {
        candidate.call(node, { block: "nearest" });
      }
    }
  }

  static #collectDisabledIndices(items: readonly OrderedCommandItem[]): readonly number[] {
    const indices: number[] = [];
    for (let i = 0; i < items.length; i += 1) {
      if (items[i]?.item.disabled === true) {
        indices.push(i);
      }
    }
    return indices;
  }

  static #findBoundaryEnabledIndex(items: readonly OrderedCommandItem[], fromEnd: boolean): number {
    if (items.length === 0) {
      return -1;
    }
    if (!fromEnd) {
      for (let i = 0; i < items.length; i += 1) {
        if (items[i]?.item.disabled !== true) {
          return i;
        }
      }
      return 0;
    }
    for (let i = items.length - 1; i >= 0; i -= 1) {
      if (items[i]?.item.disabled !== true) {
        return i;
      }
    }
    return items.length - 1;
  }

  static #findPagedEnabledIndex(
    items: readonly OrderedCommandItem[],
    startIndex: number,
    step: number,
  ): number {
    if (items.length === 0) {
      return -1;
    }
    const target = Math.max(0, Math.min(items.length - 1, startIndex + step));
    const dir: 1 | -1 = step >= 0 ? 1 : -1;
    for (let i = target; i >= 0 && i < items.length; i += dir) {
      if (items[i]?.item.disabled !== true) {
        return i;
      }
    }
    return CommandPaletteController.#findBoundaryEnabledIndex(items, step >= 0);
  }

  isDisclosureOpen(): boolean {
    return this.#disclosure.isOpen(CommandPaletteController.#disclosureId);
  }

  syncOptions(options: CommandPaletteModelOptions): void {
    if (options.open) {
      this.#disclosure.open(CommandPaletteController.#disclosureId);
    } else {
      this.#disclosure.close(CommandPaletteController.#disclosureId);
    }
    this.model.syncOptions(options);
  }

  close(callbacks?: {
    readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    readonly reason?: OpenChangeReason | undefined;
  }): void {
    const details = createOpenChangeDetails(callbacks?.reason ?? "close-button");
    callbacks?.onOpenChange?.(false, details);
    if (details.isCanceled) {
      return;
    }
    callbacks?.onHaptic?.("impactLight");
    this.#disclosure.close(CommandPaletteController.#disclosureId);
    this.model.resetSession();
  }

  popPage(context: {
    readonly inputNode: unknown;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    context.onHaptic?.("impactLight");
    this.model.popPage();
    DomInteractionController.focusDomElement(context.inputNode);
  }

  activateItem(
    item: CommandPaletteItem,
    context: {
      readonly inputNode: unknown;
      readonly onSelect?: ((item: CommandPaletteItem) => void) | undefined;
      readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (item.disabled === true) {
      return;
    }
    if (item.children !== undefined && item.children.length > 0) {
      context.onHaptic?.("selection");
      this.model.pushPage(item);
      DomInteractionController.focusDomElement(context.inputNode);
      return;
    }
    context.onHaptic?.("selection");
    context.onSelect?.(item);
    this.close({
      onOpenChange: context.onOpenChange,
      onHaptic: context.onHaptic,
      reason: "item-press",
    });
  }

  changeQuery(nextText: string): void {
    this.model.setQuery(nextText);
  }

  clearSearch(inputNode: unknown): void {
    this.model.setQuery("");
    DomInteractionController.focusDomElement(inputNode);
  }

  setActiveIndex(index: number): void {
    this.model.setActiveIndex(index);
  }

  setCloseHovered(hovered: boolean): void {
    this.model.setCloseHovered(hovered);
  }

  handleKeyDown(
    event: CommandPaletteKeyEvent,
    context: {
      readonly inputNode: unknown;
      readonly onSelect?: ((item: CommandPaletteItem) => void) | undefined;
      readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (isComposingKeyEvent(event)) {
      return;
    }
    const state = this.model.getState();
    const { filteredItems, clampedActiveIndex } = state;

    if (
      event.key === "ArrowDown" ||
      event.key === "ArrowUp" ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      event.preventDefault();
      if (filteredItems.length > 0) {
        const roving = new RovingFocusController({
          count: filteredItems.length,
          orientation: "vertical",
          wrap: true,
          initialIndex: Math.max(0, clampedActiveIndex),
          disabledIndices: CommandPaletteController.#collectDisabledIndices(filteredItems),
        });
        const nextIndex = roving.move(event.key);
        if (nextIndex >= 0) {
          this.model.setActiveIndex(nextIndex);
        }
        context.onHaptic?.("selection");
      }
      return;
    }

    if (event.key === "PageDown") {
      event.preventDefault();
      if (filteredItems.length > 0) {
        this.model.setActiveIndex(
          CommandPaletteController.#findPagedEnabledIndex(filteredItems, state.activeIndex, 5),
        );
        context.onHaptic?.("selection");
      }
      return;
    }

    if (event.key === "PageUp") {
      event.preventDefault();
      if (filteredItems.length > 0) {
        this.model.setActiveIndex(
          CommandPaletteController.#findPagedEnabledIndex(filteredItems, state.activeIndex, -5),
        );
        context.onHaptic?.("selection");
      }
      return;
    }

    if (event.key === "Enter") {
      if (clampedActiveIndex >= 0) {
        const entry = filteredItems[clampedActiveIndex];
        if (entry !== undefined) {
          event.preventDefault();
          this.activateItem(entry.item, context);
        }
      }
      return;
    }

    if (event.key === "Backspace" && state.query.length === 0 && state.pageStack.length > 0) {
      event.preventDefault();
      this.popPage({ inputNode: context.inputNode, onHaptic: context.onHaptic });
    }
  }

  markScrimPointerDown(): void {
    this.#pointerDownInsidePanel = false;
  }

  markPanelPointerDown(): void {
    this.#pointerDownInsidePanel = true;
  }

  handlePanelClick(): void {
    this.#pointerDownInsidePanel = false;
  }

  handleScrimClick(callbacks?: {
    readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    if (this.#pointerDownInsidePanel) {
      this.#pointerDownInsidePanel = false;
      return;
    }
    this.close({ ...callbacks, reason: "backdrop-press" });
  }

  protected override onUnmount(): void {
    this.#pointerDownInsidePanel = false;
  }
}
