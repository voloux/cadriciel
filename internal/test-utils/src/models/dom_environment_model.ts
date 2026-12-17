import { Window as HappyWindow } from "happy-dom";

import type { DomEnvironment } from "../types/dom_environment.js";
import type { ElectronTestOptions } from "../types/electron_test_options.js";

export class DomEnvironmentModel {
  static readonly DEFAULT_ELECTRON_UA =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) VolouxDesktop/1.0.0 Chrome/134.0.0.0 Electron/35.0.0 Safari/537.36";

  static readonly GLOBAL_KEYS = [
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
    "Text",
    "Range",
    "NodeFilter",
    "DOMParser",
    "Event",
    "CustomEvent",
    "InputEvent",
    "ClipboardEvent",
    "DataTransfer",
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
    "__VOLOUX_ELECTRON_BRIDGE__",
  ] as const;

  readonly url: string;
  readonly electronOptions: ElectronTestOptions | undefined;

  constructor(options?: ElectronTestOptions) {
    this.url = options?.url ?? "http://localhost:3000/";
    this.electronOptions = options;
  }

  mount(): DomEnvironment {
    const happyWindow = new HappyWindow({ url: this.url });
    const saved = new Map<string, PropertyDescriptor | undefined>();

    if (this.electronOptions !== undefined) {
      const userAgent = this.electronOptions.userAgent ?? DomEnvironmentModel.DEFAULT_ELECTRON_UA;
      const platform = this.electronOptions.platform ?? "MacIntel";
      Object.defineProperty(happyWindow.navigator, "userAgent", {
        configurable: true,
        value: userAgent,
      });
      Object.defineProperty(happyWindow.navigator, "platform", {
        configurable: true,
        value: platform,
      });
    }

    for (const key of DomEnvironmentModel.GLOBAL_KEYS) {
      saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
      let value: unknown;
      if (key === "window") {
        value = happyWindow;
      } else if (key === "IS_REACT_ACT_ENVIRONMENT") {
        value = true;
      } else if (key === "__VOLOUX_ELECTRON_BRIDGE__") {
        value = this.electronOptions?.electronBridge;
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
}
