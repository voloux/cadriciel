import { StructuralIcon as WebStructuralIcon } from "./StructuralIcon.web.js";

import type { ReactElement } from "react";

import type { StructuralIconProps } from "../types/structural_icon_props.js";

export function StructuralIcon(props: StructuralIconProps): ReactElement {
  return <WebStructuralIcon {...props} />;
}
