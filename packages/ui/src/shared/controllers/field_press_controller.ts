import { BrowserNodeGuard, NestedEventGuard } from "@voloux/ui/core";

/**
 * Makes everything in the frame of a text field a part of the field. A press on its icon, on a text
 * such as `https://`, or on free room puts the cursor where the text is closest. Otherwise only the
 * line of text itself could be pressed, and a press beside it would take the focus away.
 */
export class FieldPressController {
  static readonly #FIELDS = [
    'input:not([type="file"], [type="hidden"])',
    "textarea",
    // The parts of a date.
    '[role="spinbutton"][tabindex="0"]',
  ].join(", ");

  /** Pass it as the `ref` of the frame. Presses on React Native are left as they are. */
  static observe(frame: unknown): void {
    if (BrowserNodeGuard.isHtmlElement(frame)) {
      // A card or a row around the field is not meant either.
      for (const [name, value] of Object.entries(NestedEventGuard.PRESS_AREA)) {
        frame.setAttribute(name, value);
      }
      frame.addEventListener("mousedown", FieldPressController.#handlePress);
      frame.addEventListener("click", FieldPressController.#handleClick);
    }
  }

  /** Areas that can be dragged, such as the code of a currency, keep a press until it has ended. */
  static #handleClick(event: MouseEvent): void {
    const { currentTarget: frame } = event;
    if (
      BrowserNodeGuard.isHtmlElement(frame) &&
      !frame.contains(frame.ownerDocument.activeElement)
    ) {
      FieldPressController.#handlePress(event);
    }
  }

  static #handlePress(event: MouseEvent): void {
    const { button, currentTarget: frame, defaultPrevented } = event;
    if (
      button !== 0 ||
      defaultPrevented ||
      !BrowserNodeGuard.isHtmlElement(frame) ||
      NestedEventGuard.isFromFocusableControl(event)
    ) {
      return;
    }
    const field = FieldPressController.#findClosestField(frame, event);
    if (field === undefined || field.matches(":disabled")) {
      return;
    }
    // The browser would move the focus to the page.
    event.preventDefault();
    if (!("setSelectionRange" in field)) {
      field.focus();
      return;
    }
    const { value } = field;
    FieldPressController.#placeCursor(field, event);
    field.focus();
    // A number drops its separators as soon as it is edited, and its digits move.
    queueMicrotask(() => {
      if (field.value !== value) {
        FieldPressController.#placeCursor(field, event);
      }
    });
  }

  static #findClosestField(
    frame: HTMLElement,
    { clientX, clientY }: MouseEvent,
  ): HTMLElement | HTMLInputElement | HTMLTextAreaElement | undefined {
    let closest: HTMLElement | undefined;
    let shortest = Number.POSITIVE_INFINITY;
    for (const field of frame.querySelectorAll<HTMLElement>(FieldPressController.#FIELDS)) {
      const { bottom, left, right, top } = field.getBoundingClientRect();
      const distance = Math.hypot(
        Math.max(left - clientX, 0, clientX - right),
        Math.max(top - clientY, 0, clientY - bottom),
      );
      if (distance < shortest) {
        closest = field;
        shortest = distance;
      }
    }
    return closest;
  }

  /** Safari selects the whole text of a field that gets the focus without a cursor. */
  static #placeCursor(
    field: HTMLInputElement | HTMLTextAreaElement,
    { clientX, clientY, shiftKey }: MouseEvent,
  ): void {
    // Browsers do not tell where the cursor is in fields such as those for a mail address.
    if (shiftKey || field.selectionStart === null) {
      return;
    }
    const { bottom, left, right, top } = field.getBoundingClientRect();
    const hasLines = "rows" in field;
    const position =
      FieldPressController.#readPosition(
        field,
        Math.min(Math.max(clientX, left + 1), right - 1),
        hasLines ? Math.min(Math.max(clientY, top + 1), bottom - 1) : (top + bottom) / 2,
      ) ?? (hasLines ? null : field.value.length);
    if (position !== null) {
      field.setSelectionRange(position, position);
    }
  }

  static #readPosition(
    field: HTMLInputElement | HTMLTextAreaElement,
    x: number,
    y: number,
  ): number | null {
    const { ownerDocument, value } = field;
    // Safari counts from the last line break. The cursor stays where it was then.
    if (
      !("caretPositionFromPoint" in ownerDocument) ||
      (value.includes("\n") && FieldPressController.#isSafari())
    ) {
      return null;
    }
    const position = ownerDocument.caretPositionFromPoint(x, y);
    return position?.offsetNode === field ? position.offset : null;
  }

  static #isSafari(): boolean {
    return globalThis.CSS.supports("font", "-apple-system-body");
  }
}
