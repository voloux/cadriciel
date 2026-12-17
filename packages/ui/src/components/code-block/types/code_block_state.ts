import type { PresentationState } from "@voloux/ui/core";

import type { CodeLineRange } from "./code_line_range.js";

export interface CodeBlockState extends PresentationState {
  readonly wrapped: boolean;
  readonly wordWrapProp?: boolean | undefined;
  readonly expanded: boolean;
  readonly wrapHovered: boolean;
  readonly wrapFocused: boolean;
  readonly copyHovered: boolean;
  readonly copyFocused: boolean;
  readonly expandHovered: boolean;
  readonly expandFocused: boolean;
  readonly hoveredLineKey: string | null;
  readonly selectedRange: CodeLineRange | null;
  readonly rovingLine: number | null;
  readonly reducedMotion: boolean;
  readonly showLineNumbers: boolean;
  readonly showWrapToggle: boolean;
  readonly copyable: boolean;
  readonly copyLabel: string;
  readonly copiedLabel: string;
  readonly hasDiffMarkers: boolean;
  readonly showHeader: boolean;
}
