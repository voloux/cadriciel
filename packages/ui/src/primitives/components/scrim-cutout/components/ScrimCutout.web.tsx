import { Box } from "../../box/components/Box.web.js";

import type { ReactElement } from "react";

import type { ScrimCutoutProps } from "../types/scrim_cutout_props.js";

export function ScrimCutout(props: ScrimCutoutProps): ReactElement {
  return (
    <Box
      ref={props.ref}
      style={{ ...props.style, position: "absolute", boxShadow: `0 0 0 9999px ${props.color}` }}
      testId={props.testId}
    >
      {props.children}
    </Box>
  );
}
