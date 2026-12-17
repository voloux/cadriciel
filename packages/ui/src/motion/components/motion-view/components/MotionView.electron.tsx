import { MotionView as WebMotionView } from "./MotionView.web.js";

import type { ReactElement } from "react";

import type { MotionViewProps } from "../types/motion_view_props.js";

export function MotionView(props: MotionViewProps): ReactElement {
  return <WebMotionView {...props} />;
}
