import { NestedEventGuard, PresentationController } from "@voloux/ui/core";

import { StickyHeaderModel } from "../models/sticky_header_model.js";

import type { StickyHeaderOptions } from "../types/sticky_header_options.js";
import type { StickyHeaderState } from "../types/sticky_header_state.js";

export class StickyHeaderController extends PresentationController<
  StickyHeaderState,
  StickyHeaderModel
> {
  static readonly SAFE_EDGES: ReadonlyArray<"top" | "left" | "right"> = ["top", "left", "right"];

  // LABEL counts: clicking one activates its control, which must not also trigger scroll-to-top.
  static readonly #INTERACTIVE_TAGS = new Set([
    "BUTTON",
    "A",
    "INPUT",
    "SELECT",
    "TEXTAREA",
    "SUMMARY",
    "LABEL",
  ]);

  static readonly #INTERACTIVE_ROLES = new Set([
    "button",
    "link",
    "checkbox",
    "radio",
    "switch",
    "menuitem",
    "menuitemcheckbox",
    "menuitemradio",
    "option",
    "tab",
    "slider",
    "spinbutton",
    "textbox",
    "searchbox",
    "combobox",
    "listbox",
    "treeitem",
  ]);

  #lastWindowScrollY = 0;

  constructor(modelOrOptions?: StickyHeaderModel | StickyHeaderOptions) {
    super(
      modelOrOptions instanceof StickyHeaderModel
        ? modelOrOptions
        : new StickyHeaderModel(modelOrOptions),
    );
  }

  static isNestedInteractiveEvent(event: unknown): boolean {
    if (typeof event !== "object" || event === null || !("target" in event)) {
      return false;
    }
    if (NestedEventGuard.isFromPanel(event)) {
      return true;
    }

    const currentTarget = "currentTarget" in event ? event.currentTarget : null;
    let node: unknown = event.target;

    while (typeof node === "object" && node !== null && node !== currentTarget) {
      const tag = StickyHeaderController.#readTagName(node);
      if (tag !== null && StickyHeaderController.#INTERACTIVE_TAGS.has(tag)) {
        return true;
      }
      const role = StickyHeaderController.#readRoleAttribute(node);
      if (role !== null && StickyHeaderController.#INTERACTIVE_ROLES.has(role)) {
        return true;
      }
      node = "parentElement" in node ? node.parentElement : null;
    }

    return false;
  }

  static #readTagName(node: object): string | null {
    if ("tagName" in node && typeof node.tagName === "string") {
      return node.tagName.toUpperCase();
    }
    return null;
  }

  static #hasGetAttribute(
    node: object,
  ): node is { readonly getAttribute: (name: string) => unknown } {
    return "getAttribute" in node && typeof node.getAttribute === "function";
  }

  static #readRoleAttribute(node: object): string | null {
    if (StickyHeaderController.#hasGetAttribute(node)) {
      const raw = node.getAttribute("role");
      if (typeof raw === "string") {
        return raw.toLowerCase();
      }
    }
    return null;
  }

  syncOptions(options: StickyHeaderOptions): void {
    this.model.syncOptions(options);
  }

  revealForFocus(): void {
    this.model.revealForFocus();
  }

  scrollToTop(reducedMotion: boolean): void {
    if (typeof globalThis.scrollTo === "function") {
      globalThis.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
    }
  }

  attachWindowScroll(
    hideOnScroll: boolean,
    hasControlledOffset: boolean,
    threshold: number,
  ): () => void {
    if (!hideOnScroll || hasControlledOffset) {
      return (): void => undefined;
    }
    if (typeof globalThis.addEventListener !== "function") {
      return (): void => undefined;
    }

    this.#lastWindowScrollY = typeof globalThis.scrollY === "number" ? globalThis.scrollY : 0;

    const handleWindowScroll = (): void => {
      const currentY = typeof globalThis.scrollY === "number" ? globalThis.scrollY : 0;
      const delta = currentY - this.#lastWindowScrollY;
      this.#lastWindowScrollY = currentY;
      if (currentY <= threshold) {
        this.model.setWindowHidden(false);
      } else if (delta >= StickyHeaderModel.HEADROOM_DELTA_PX) {
        this.model.setWindowHidden(true);
      } else if (delta <= -StickyHeaderModel.HEADROOM_DELTA_PX) {
        this.model.setWindowHidden(false);
      }
    };

    globalThis.addEventListener("scroll", handleWindowScroll, { passive: true });
    return (): void => {
      globalThis.removeEventListener("scroll", handleWindowScroll);
    };
  }
}
