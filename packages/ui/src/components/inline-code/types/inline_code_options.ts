import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { InlineCodeProps } from "./inline_code_props.js";

export interface InlineCodeOptions {
  readonly tone?: SemanticTone | undefined;
  readonly size?: InlineCodeProps["size"];
  readonly copyable?: boolean | undefined;
  readonly copyValue?: string | undefined;
  readonly childrenText?: string | undefined;
  readonly copiedLabel?: string | undefined;
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
}
