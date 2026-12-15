export interface RovingFocusController {
  readonly getActiveIndex: () => number;
  readonly setActiveIndex: (index: number) => number;
  readonly move: (
    key:
      | "ArrowRight"
      | "ArrowLeft"
      | "ArrowDown"
      | "ArrowUp"
      | "Home"
      | "End"
      | "PageUp"
      | "PageDown",
  ) => number;
  readonly setDisabledIndices: (indices: readonly number[]) => void;
  readonly setCount: (count: number) => void;
}
