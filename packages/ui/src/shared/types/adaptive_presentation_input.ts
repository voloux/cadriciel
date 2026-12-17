import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { RuntimePlatformKind } from "@voloux/ui/core";

export interface AdaptivePresentationInput {
  readonly adaptivePresentation: ResolvedVolouxConfig["layout"]["adaptivePresentation"];
  readonly isBelowSmallBreakpoint: boolean;
  readonly platformKind?: RuntimePlatformKind | undefined;
}
