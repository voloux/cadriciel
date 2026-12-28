import {
  BrowserNodeGuard,
  InputModalityController,
  InputModalityModel,
  NestedEventGuard,
} from "@voloux/ui/core";

import { DomInteractionController } from "./dom_interaction_controller.js";

/**
 * Decides when a hint about a control, such as a tooltip, may show and when it has done its job. It
 * must never lie over a menu or another panel that the control has opened.
 */
export class HintController {
  static readonly #OPENS_PANEL = '[aria-haspopup]:not([aria-haspopup="false"]), [role="combobox"]';

  /** Keys that neither write into a text box nor open its list. */
  static readonly #PASSIVE_KEYS: ReadonlySet<unknown> = new Set([
    "Alt",
    "Control",
    "Escape",
    "Meta",
    "Shift",
    "Tab",
  ]);

  /** The hints that are on the screen, the newest one last. */
  static readonly #shown = new Set<object>();

  /** Whether a control inside of the element has opened its panel, such as a menu. */
  static hasOpenPanel(element: unknown): boolean {
    return (
      BrowserNodeGuard.isElement(element) &&
      [...element.querySelectorAll('[aria-expanded="true"]')].some((control) =>
        control.matches(HintController.#OPENS_PANEL),
      )
    );
  }

  /** For `onPointerEnter` of the element around the control. */
  static mayShowOnHover(event: object): boolean {
    return (
      !HintController.hasOpenPanel(Reflect.get(event, "currentTarget")) &&
      !NestedEventGuard.isFromPanel(event)
    );
  }

  /** For `onFocus`: a press leaves the focus behind as well, but that is no reason for a hint. */
  static mayShowOnFocus(event: object): boolean {
    return (
      !NestedEventGuard.isFromPanel(event) &&
      InputModalityController.shouldShowFocusVisible(Reflect.get(event, "target"))
    );
  }

  /** Whether a press or a key belongs to a control that opens a panel, such as a menu. */
  static opensPanel(event: object): boolean {
    const target: unknown = Reflect.get(event, "target");
    return (
      BrowserNodeGuard.isElement(target) && target.closest(HintController.#OPENS_PANEL) !== null
    );
  }

  /**
   * For `onPointerDown` and `onKeyDown`: whether the control is used now, so that people no longer
   * need the hint. A finger has to rest on the control to read it, and a text box needs its hint
   * while people write.
   */
  static isUsed(event: object): boolean {
    if (
      NestedEventGuard.isFromPanel(event) ||
      Reflect.get(event, "pointerType") === "touch" ||
      Reflect.get(event, "button") === 2
    ) {
      return false;
    }
    const key: unknown = Reflect.get(event, "key");
    const opensPanel = HintController.opensPanel(event);
    if (InputModalityModel.isTextInputLike(Reflect.get(event, "target"))) {
      return opensPanel && !HintController.#PASSIVE_KEYS.has(key);
    }
    return (
      typeof key !== "string" ||
      key === "Enter" ||
      key === " " ||
      (opensPanel && (key === "ArrowDown" || key === "ArrowUp"))
    );
  }

  /**
   * Lets Escape close a hint that is shown before anything around it, such as a dialog. Keys that
   * are pressed inside of the hint stay there, and a panel that is open in it closes before it.
   * Returns a function that ends it.
   */
  static watchEscape(readPanel: () => unknown, onEscape: () => void): () => void {
    const hostDocument = DomInteractionController.getHostDocument();
    const hint = {};
    const handleKeyDown = (event: KeyboardEvent): void => {
      const panel = readPanel();
      const isInside =
        BrowserNodeGuard.isNode(panel) &&
        BrowserNodeGuard.isNode(event.target) &&
        panel.contains(event.target);
      const isNewest = [...HintController.#shown].at(-1) === hint;
      if (
        event.key !== "Escape" ||
        event.isComposing ||
        isInside ||
        !isNewest ||
        HintController.hasOpenPanel(panel)
      ) {
        return;
      }
      // An app may keep the hint open. The next Escape is for what is around it then.
      HintController.#shown.delete(hint);
      event.stopPropagation();
      onEscape();
    };

    HintController.#shown.add(hint);
    hostDocument?.addEventListener("keydown", handleKeyDown, { capture: true });
    return (): void => {
      HintController.#shown.delete(hint);
      hostDocument?.removeEventListener("keydown", handleKeyDown, { capture: true });
    };
  }
}
