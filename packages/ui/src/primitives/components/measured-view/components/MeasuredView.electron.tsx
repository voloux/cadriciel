import { MeasuredView as WebMeasuredView } from "./MeasuredView.web.js";

import type { ReactElement } from "react";

import type { MeasuredViewProps } from "../types/measured_view_props.js";

export function MeasuredView(props: MeasuredViewProps): ReactElement {
  return <WebMeasuredView {...props} />;
}
