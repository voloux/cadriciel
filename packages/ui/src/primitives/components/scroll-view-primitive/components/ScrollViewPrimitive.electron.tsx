import { ScrollViewPrimitive as WebScrollViewPrimitive } from "./ScrollViewPrimitive.web.js";

import type { ReactElement } from "react";

import type { ScrollViewPrimitiveProps } from "../types/scroll_view_primitive_props.js";

export function ScrollViewPrimitive(props: ScrollViewPrimitiveProps): ReactElement {
  return <WebScrollViewPrimitive {...props} />;
}
