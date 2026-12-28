import { DomInteractionController } from "./dom_interaction_controller.js";
import { PagePositionController } from "./page_position_controller.js";

export class BodyScrollLockController {
  static #activeLocks = 0;
  static #previousOverflow: string | null = null;
  static #previousPaddingInlineEnd: string | null = null;
  static #previousOverscrollBehavior: string | null = null;
  static #touchMoveDisposer: (() => void) | null = null;
  static #releasePosition: (() => void) | null = null;

  static acquire(): () => void {
    const hostDocument = DomInteractionController.getHostDocument();
    if (hostDocument === undefined) {
      return (): void => undefined;
    }

    if (BodyScrollLockController.#activeLocks === 0) {
      const bodyStyle = hostDocument.body.style;
      BodyScrollLockController.#previousOverflow = bodyStyle.overflow;
      BodyScrollLockController.#previousPaddingInlineEnd = bodyStyle.paddingInlineEnd;
      BodyScrollLockController.#previousOverscrollBehavior = bodyStyle.overscrollBehavior;

      const scrollbarWidth = BodyScrollLockController.#measureScrollbarWidth(hostDocument);
      if (scrollbarWidth > 0) {
        const computedPad = BodyScrollLockController.#readComputedPaddingInlineEnd(hostDocument);
        bodyStyle.paddingInlineEnd = `${String(computedPad + scrollbarWidth)}px`;
      }
      bodyStyle.overflow = "hidden";
      bodyStyle.overscrollBehavior = "none";

      // Prevent iOS Safari elastic background scroll while allowing scroll inside active overlays.
      const handleTouchMove = (event: TouchEvent): void => {
        if (event.touches.length > 1) {
          return;
        }
        const path = DomInteractionController.getEventPath(event);
        for (const node of path) {
          if (BodyScrollLockController.#isScrollableOverlayDescendant(node)) {
            return;
          }
        }
        if (event.cancelable) {
          event.preventDefault();
        }
      };
      hostDocument.addEventListener("touchmove", handleTouchMove, { passive: false });
      BodyScrollLockController.#touchMoveDisposer = (): void => {
        hostDocument.removeEventListener("touchmove", handleTouchMove);
      };
      BodyScrollLockController.#releasePosition = PagePositionController.hold(hostDocument);
    }
    BodyScrollLockController.#activeLocks += 1;

    let released = false;
    return (): void => {
      if (released) {
        return;
      }
      released = true;
      BodyScrollLockController.#activeLocks = Math.max(
        0,
        BodyScrollLockController.#activeLocks - 1,
      );
      if (BodyScrollLockController.#activeLocks === 0) {
        const bodyStyle = hostDocument.body.style;
        bodyStyle.overflow = BodyScrollLockController.#previousOverflow ?? "";
        bodyStyle.paddingInlineEnd = BodyScrollLockController.#previousPaddingInlineEnd ?? "";
        bodyStyle.overscrollBehavior = BodyScrollLockController.#previousOverscrollBehavior ?? "";
        BodyScrollLockController.#previousOverflow = null;
        BodyScrollLockController.#previousPaddingInlineEnd = null;
        BodyScrollLockController.#previousOverscrollBehavior = null;
        BodyScrollLockController.#touchMoveDisposer?.();
        BodyScrollLockController.#touchMoveDisposer = null;
        BodyScrollLockController.#releasePosition?.();
        BodyScrollLockController.#releasePosition = null;
      }
    };
  }

  static getActiveLockCount(): number {
    return BodyScrollLockController.#activeLocks;
  }

  static #measureScrollbarWidth(hostDocument: Document): number {
    const view = hostDocument.defaultView;
    if (view === null) {
      return 0;
    }
    const innerWidth = view.innerWidth;
    const clientWidth = hostDocument.documentElement.clientWidth;
    if (innerWidth <= 0 || clientWidth <= 0) {
      return 0;
    }
    return Math.max(0, innerWidth - clientWidth);
  }

  static #readComputedPaddingInlineEnd(hostDocument: Document): number {
    const view = hostDocument.defaultView;
    if (view === null || typeof view.getComputedStyle !== "function") {
      return 0;
    }
    const computed = view.getComputedStyle(hostDocument.body);
    const parsed = Number.parseFloat(computed.paddingInlineEnd);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  static #isScrollableOverlayDescendant(node: unknown): boolean {
    if (typeof node !== "object" || node === null) {
      return false;
    }
    const getAttr: unknown = Reflect.get(node, "getAttribute");
    if (typeof getAttr === "function") {
      const scopeAttr: unknown = Reflect.apply(getAttr, node, ["data-vx-focus-scope"]);
      if (scopeAttr !== null && scopeAttr !== undefined) {
        return true;
      }
    }
    const scrollHeight: unknown = Reflect.get(node, "scrollHeight");
    const clientHeight: unknown = Reflect.get(node, "clientHeight");
    if (
      typeof scrollHeight === "number" &&
      typeof clientHeight === "number" &&
      scrollHeight > clientHeight + 1
    ) {
      const ownerDoc: unknown = Reflect.get(node, "ownerDocument");
      if (
        typeof ownerDoc === "object" &&
        ownerDoc !== null &&
        Reflect.get(ownerDoc, "body") !== node &&
        Reflect.get(ownerDoc, "documentElement") !== node
      ) {
        return true;
      }
    }
    return false;
  }

  acquire(): () => void {
    return BodyScrollLockController.acquire();
  }
}
