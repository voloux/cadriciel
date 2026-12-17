import type { PresentationState } from "@voloux/ui/core";

export interface EmptyStateState extends PresentationState {
  readonly compact: boolean;
  readonly iconContainerSize: number;
  readonly iconSize: number;
  readonly hasActions: boolean;
}
