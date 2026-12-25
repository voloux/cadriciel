import { Fragment, useCallback } from "react";

import { Box } from "../../box/components/Box.native.js";
import { FillingVector } from "../../vector-canvas/components/FillingVector.native.js";
import { VectorCanvas } from "../../vector-canvas/components/VectorCanvas.native.js";
import { buildCutoutPath } from "../utils/build_cutout_path.js";

import type { ReactElement } from "react";

import type { ScrimCutoutProps } from "../types/scrim_cutout_props.js";

export function ScrimCutout(props: ScrimCutoutProps): ReactElement {
  const { color, style } = props;
  const renderScrim = useCallback(
    (width: number, height: number) => (
      <VectorCanvas
        ariaHidden
        height={height}
        paths={[{ d: buildCutoutPath(style, width, height), fill: color, fillRule: "evenodd" }]}
        width={width}
      />
    ),
    [color, style],
  );
  return (
    <Fragment>
      <FillingVector renderVector={renderScrim} />
      <Box ref={props.ref} style={{ ...style, position: "absolute" }} testId={props.testId}>
        {props.children}
      </Box>
    </Fragment>
  );
}
