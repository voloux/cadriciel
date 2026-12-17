import { Icon as WebIcon } from "./Icon.web.js";

import type { ReactElement } from "react";

import type { IconProps } from "../types/icon_props.js";

export function Icon(props: IconProps): ReactElement {
  return <WebIcon {...props} />;
}
