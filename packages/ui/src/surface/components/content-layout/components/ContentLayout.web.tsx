import type { ReactNode } from "react";

import type { ContentLayoutProps } from "../types/content_layout_props.js";

/** Browsers lay out grids and loose text by themselves, so this returns the content unchanged. */
export function ContentLayout(props: ContentLayoutProps): ReactNode {
  return props.children;
}
