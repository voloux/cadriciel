import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { CheckboxGroupOption } from "./checkbox_group_option.js";

export interface CheckboxCardItemProps {
  readonly option: CheckboxGroupOption;
  readonly isChecked: boolean;
  readonly isItemDisabled: boolean;
  readonly itemTestId: string | undefined;
  readonly tone: SemanticTone;
  readonly unselectedEmphasis: SurfaceEmphasis;
  readonly padding: number;
  readonly radius: number;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onToggle: (value: string) => void;
}
