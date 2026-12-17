import { TextPrimitive as WebTextPrimitive } from "./TextPrimitive.web.js";

import type { ReactElement } from "react";

import type { TextPrimitiveProps } from "../types/text_primitive_props.js";

export function TextPrimitive(props: TextPrimitiveProps): ReactElement {
  return <WebTextPrimitive {...props} />;
}
