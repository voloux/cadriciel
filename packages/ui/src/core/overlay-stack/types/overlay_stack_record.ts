export interface OverlayStackRecord {
  readonly id: symbol;
  readonly parentId: symbol | null;
  readonly depth: number;
  readonly order: number;
  readonly isModal: boolean;
  readonly outsidePressMode: "pass-through" | "consume";
  readonly containsNode?: ((node: unknown) => boolean) | undefined;
  readonly onEscape?: ((event: unknown) => void) | undefined;
  readonly onOutsidePress?: ((event: unknown) => void) | undefined;
}
