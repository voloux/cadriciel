import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { DurationPreset } from "./duration_preset.js";

export interface DurationPickerProps {
  readonly totalSeconds?: number | undefined;
  readonly defaultTotalSeconds?: number | undefined;
  readonly minSeconds?: number | undefined;
  readonly maxSeconds?: number | undefined;
  readonly presets?: readonly DurationPreset[] | undefined;
  readonly showSeconds?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onChange?: ((totalSeconds: number) => void) | undefined;
}
