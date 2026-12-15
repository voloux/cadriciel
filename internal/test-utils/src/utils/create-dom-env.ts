import { Window as HappyWindow } from "happy-dom";

import type { DomEnvironment } from "../types/dom-environment.js";

const GLOBAL_KEYS = [
  "window",
  "document",
  "navigator",
  "HTMLElement",
  "HTMLButtonElement",
  "HTMLInputElement",
  "HTMLTextAreaElement",
  "SVGElement",
  "Node",
  "Element",
  "Event",
  "CustomEvent",
  "MouseEvent",
  "PointerEvent",
  "KeyboardEvent",
  "FocusEvent",
  "ResizeObserver",
  "IntersectionObserver",
  "MutationObserver",
  "getComputedStyle",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "matchMedia",
  "IS_REACT_ACT_ENVIRONMENT",
] as const;

export function createDomEnv(): DomEnvironment {
  const happyWindow = new HappyWindow({ url: "http://localhost:3000/" });
  const saved = new Map<string, PropertyDescriptor | undefined>();

  for (const key of GLOBAL_KEYS) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    let value: unknown;
    if (key === "window") {
      value = happyWindow;
    } else if (key === "IS_REACT_ACT_ENVIRONMENT") {
      value = true;
    } else {
      value = Reflect.get(happyWindow, key);
    }

    if (value !== undefined) {
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
  }

  return {
    document: globalThis.document,
    window: globalThis.window,
    dispose: (): void => {
      void happyWindow.happyDOM.close();
      for (const [key, descriptor] of saved) {
        if (descriptor === undefined) {
          Reflect.deleteProperty(globalThis, key);
        } else {
          Object.defineProperty(globalThis, key, descriptor);
        }
      }
    },
  };
}
