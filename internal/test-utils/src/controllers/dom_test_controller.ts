import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

import { DomEnvironmentModel } from "../models/dom_environment_model.js";

import type { ReactElement } from "react";

import type { DomEnvironment } from "../types/dom_environment.js";
import type { ElectronTestOptions } from "../types/electron_test_options.js";
import type { KeyDispatchOptions } from "../types/key_dispatch_options.js";
import type { PointerEventKind } from "../types/pointer_event_kind.js";
import type { RenderedWebTree } from "../types/rendered_web_tree.js";

export class DomTestController {
  static createDomEnv(): DomEnvironment {
    return new DomTestController().createDomEnv();
  }

  static createElectronDomEnv(options: ElectronTestOptions = {}): DomEnvironment {
    return new DomTestController().createElectronDomEnv(options);
  }

  static renderWeb(element: ReactElement): RenderedWebTree {
    return new DomTestController().renderWeb(element);
  }

  static renderElectron(element: ReactElement, options: ElectronTestOptions = {}): RenderedWebTree {
    return new DomTestController().renderElectron(element, options);
  }

  static renderSsr(element: ReactElement): string {
    return new DomTestController().renderSsr(element);
  }

  static dispatchKey(element: Element, key: string, options: KeyDispatchOptions = {}): void {
    new DomTestController().dispatchKey(element, key, options);
  }

  static dispatchPointer(element: Element, type: PointerEventKind): void {
    new DomTestController().dispatchPointer(element, type);
  }

  createDomEnv(): DomEnvironment {
    return new DomEnvironmentModel().mount();
  }

  createElectronDomEnv(options: ElectronTestOptions = {}): DomEnvironment {
    return new DomEnvironmentModel({
      url: options.url ?? "file:///Applications/Voloux.app/Contents/Resources/index.html",
      userAgent: options.userAgent,
      platform: options.platform,
      electronBridge: options.electronBridge,
    }).mount();
  }

  renderWeb(element: ReactElement): RenderedWebTree {
    return this.#renderInEnv(this.createDomEnv(), element);
  }

  renderElectron(element: ReactElement, options: ElectronTestOptions = {}): RenderedWebTree {
    return this.#renderInEnv(this.createElectronDomEnv(options), element);
  }

  renderSsr(element: ReactElement): string {
    return renderToStaticMarkup(element);
  }

  dispatchKey(element: Element, key: string, options: KeyDispatchOptions = {}): void {
    act(() => {
      const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        shiftKey: options.shiftKey === true,
        metaKey: options.metaKey === true,
        ctrlKey: options.ctrlKey === true,
        altKey: options.altKey === true,
      });
      element.dispatchEvent(event);
    });
  }

  dispatchPointer(element: Element, type: PointerEventKind): void {
    act(() => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true });
      element.dispatchEvent(event);
    });
  }

  #renderInEnv(env: DomEnvironment, element: ReactElement): RenderedWebTree {
    const container = env.document.createElement("div");
    env.document.body.append(container);
    const root = createRoot(container);

    act(() => {
      root.render(element);
    });

    return {
      container,
      html: (): string => container.innerHTML,
      query: (selector: string): HTMLElement | null => container.querySelector(selector),
      queryAll: (selector: string): HTMLElement[] => [
        ...container.querySelectorAll<HTMLElement>(selector),
      ],
      getByTestId: (testId: string): HTMLElement => {
        const found = container.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
        if (found === null) {
          throw new Error(
            `Element with data-testid="${testId}" not found.\nHTML: ${container.innerHTML}`,
          );
        }
        return found;
      },
      getByRole: (role: string): HTMLElement => {
        const found = container.querySelector<HTMLElement>(`[role="${role}"]`);
        if (found === null) {
          throw new Error(`Element with role="${role}" not found.\nHTML: ${container.innerHTML}`);
        }
        return found;
      },
      rerender: (nextElement: ReactElement): void => {
        act(() => {
          root.render(nextElement);
        });
      },
      unmount: (): void => {
        act(() => {
          root.unmount();
        });
        container.remove();
        env.dispose();
      },
    };
  }
}
