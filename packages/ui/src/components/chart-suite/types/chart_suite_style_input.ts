import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ChartSuiteState } from "./chart_suite_state.js";

export interface ChartSuiteStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: Readonly<ChartSuiteState>;
  readonly explicitWidth?: number | undefined;
  readonly isTooltipVisible: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
