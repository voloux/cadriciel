import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { QrCodeState } from "./qr_code_state.js";

export interface QrCodeStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly state: Readonly<QrCodeState>;
  readonly style?: PrimitiveStyle | undefined;
}
