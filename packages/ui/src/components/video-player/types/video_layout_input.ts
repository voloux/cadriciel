import type { CompiledTokenSet } from "@voloux/ui/tokens";

export interface VideoLayoutInput {
  readonly tokens: Pick<CompiledTokenSet, "spacing" | "typography">;
  readonly width: number;
  readonly durationSec: number;
}
