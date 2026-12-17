import { TextInputPrimitive as WebTextInputPrimitive } from "./TextInputPrimitive.web.js";

import type { ReactElement } from "react";

import type { TextInputPrimitiveProps } from "../types/text_input_primitive_props.js";

export function TextInputPrimitive(props: TextInputPrimitiveProps): ReactElement {
  return <WebTextInputPrimitive {...props} />;
}
