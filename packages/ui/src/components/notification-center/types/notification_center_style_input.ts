import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export interface NotificationCenterStyleInput {
  readonly config: ResolvedVolouxConfig;
  readonly tokens: CompiledTokenSet;
  readonly scheme: "light" | "dark";
  readonly unreadCount: number;
  readonly refreshing: boolean;
  readonly pullDistance: number;
  readonly reducedMotion: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
