import { act } from "react";

export function dispatchPointer(
  element: Element,
  type:
    | "click"
    | "pointerdown"
    | "pointerup"
    | "pointerenter"
    | "pointerleave"
    | "pointerover"
    | "pointerout"
    | "mouseenter"
    | "mouseleave"
    | "contextmenu",
): void {
  act(() => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true });
    element.dispatchEvent(event);
  });
}
