import type { CSSProperties } from "react";

export interface CollapsibleResult {
  readonly isMounted: boolean;
  readonly isExpanded: boolean;
  readonly containerStyle: CSSProperties;
  readonly innerStyle: CSSProperties;
  readonly dataAttributes: Readonly<Record<string, string | undefined>>;
}
