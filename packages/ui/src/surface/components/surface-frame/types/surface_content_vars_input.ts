import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

export interface SurfaceContentVarsInput {
  /** The surface's own fill, as written to its style. */
  readonly fill: string | undefined;
  /** Opaque color the content sees: `fill` flattened onto whatever is behind the surface. */
  readonly backdrop: string;
  readonly activeTokens: SchemeTokenSet;
  /** Tokens derived from the surface's fill, or `null` when the page tokens stay readable on it. */
  readonly contentTokens: SchemeTokenSet | null;
  readonly contrast: ResolvedVolouxConfig["color"]["contrast"];
}
