import { act } from "react";
import { createRoot } from "react-dom/client";

import { createDomEnv } from "./create-dom-env.js";

import type { ReactElement } from "react";

import type { RenderedWebTree } from "../types/rendered-web-tree.js";

export function renderWeb(element: ReactElement): RenderedWebTree {
  const env = createDomEnv();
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
