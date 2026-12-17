import type { ReactElement } from "react";

export interface RenderedWebTree {
  readonly container: HTMLElement;
  readonly html: () => string;
  readonly query: (selector: string) => HTMLElement | null;
  readonly queryAll: (selector: string) => HTMLElement[];
  readonly getByTestId: (testId: string) => HTMLElement;
  readonly getByRole: (role: string) => HTMLElement;
  readonly rerender: (nextElement: ReactElement) => void;
  readonly unmount: () => void;
}
