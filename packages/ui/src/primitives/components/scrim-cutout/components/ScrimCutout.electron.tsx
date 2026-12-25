import { ScrimCutout as WebScrimCutout } from "./ScrimCutout.web.js";

import type { ReactElement } from "react";

import type { ScrimCutoutProps } from "../types/scrim_cutout_props.js";

export function ScrimCutout(props: ScrimCutoutProps): ReactElement {
  return <WebScrimCutout {...props} />;
}
