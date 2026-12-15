export interface TreeController {
  readonly getVisibleNodes: () => ReadonlyArray<{
    readonly id: string;
    readonly depth: number;
    readonly hasChildren: boolean;
    readonly expanded: boolean;
  }>;
  readonly getActiveId: () => string | null;
  readonly expand: (id: string) => void;
  readonly collapse: (id: string) => void;
  readonly toggle: (id: string) => void;
  readonly moveFocus: (
    key: "ArrowDown" | "ArrowUp" | "ArrowRight" | "ArrowLeft" | "Home" | "End",
  ) => string | null;
}
