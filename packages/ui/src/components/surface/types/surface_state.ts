import type { PresentationState } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

export interface SurfaceState extends PresentationState {
  readonly resolvedPadding: number | undefined;
  readonly resolvedRadius: number | undefined;
  readonly nonInteractiveState: SurfaceInteractionState | undefined;
}
