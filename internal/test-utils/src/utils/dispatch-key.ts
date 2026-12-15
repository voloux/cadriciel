import { act } from "react";

export function dispatchKey(
  element: Element,
  key: string,
  options: {
    readonly shiftKey?: boolean | undefined;
    readonly metaKey?: boolean | undefined;
    readonly ctrlKey?: boolean | undefined;
  } = {},
): void {
  act(() => {
    const event = new KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
      shiftKey: options.shiftKey === true,
      metaKey: options.metaKey === true,
      ctrlKey: options.ctrlKey === true,
    });
    element.dispatchEvent(event);
  });
}
