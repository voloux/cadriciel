import { VisuallyHidden as WebVisuallyHidden } from "./VisuallyHidden.web.js";

import type { ReactElement } from "react";

import type { VisuallyHiddenProps } from "../types/visually_hidden_props.js";

export function VisuallyHidden(props: VisuallyHiddenProps): ReactElement {
  return <WebVisuallyHidden {...props} />;
}
