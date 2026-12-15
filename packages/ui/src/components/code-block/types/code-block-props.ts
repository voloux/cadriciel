import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface CodeBlockProps {
  readonly code: string;
  readonly language?: string | undefined;
  readonly title?: string | undefined;
  readonly showLineNumbers?: boolean | undefined;
  readonly highlightLines?: readonly number[] | undefined;
  readonly addedLines?: readonly number[] | undefined;
  readonly removedLines?: readonly number[] | undefined;
  readonly wordWrap?: boolean | undefined;
  readonly showWrapToggle?: boolean | undefined;
  readonly maxLines?: number | undefined;
  readonly defaultExpanded?: boolean | undefined;
  readonly copyable?: boolean | undefined;
  readonly copyLabel?: string | undefined;
  readonly copiedLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
