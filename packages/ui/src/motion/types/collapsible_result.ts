import type { CSSProperties } from "react";

export interface CollapsibleResult {
  readonly isMounted: boolean;
  readonly isExpanded: boolean;
  /** Whether the content is open and has stopped moving. Only until then it has to be cut off. */
  readonly isSettled: boolean;
  readonly containerStyle: CSSProperties;
  readonly innerStyle: CSSProperties;
  readonly dataAttributes: Readonly<Record<string, string | undefined>>;
}
