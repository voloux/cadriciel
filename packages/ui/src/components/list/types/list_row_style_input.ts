import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export interface ListRowStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly schemeTokens: SchemeTokenSet;
  readonly size: number | undefined;
  readonly isFixedSize: boolean;
  readonly isHorizontal: boolean;
  readonly hasDivider: boolean;
  readonly isSelectable: boolean;
  readonly isSelected: boolean;
  readonly isHovered: boolean;
}
