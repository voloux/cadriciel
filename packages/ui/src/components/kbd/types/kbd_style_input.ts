import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { KbdProps } from "./kbd_props.js";

export interface KbdStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly size: NonNullable<KbdProps["size"]>;
  readonly pressed: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
