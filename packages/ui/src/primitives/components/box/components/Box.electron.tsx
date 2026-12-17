import { useMemo } from "react";

import { BoxController } from "../controllers/box_controller.js";
import { Box as WebBox } from "./Box.web.js";

import type { ReactElement } from "react";

import type { BoxProps } from "../types/box_props.js";

export function Box(props: BoxProps): ReactElement {
  const mergedStyle = useMemo(
    () => BoxController.mergeDesktopDragRegion(props.style, props.desktopDragRegion),
    [props.style, props.desktopDragRegion],
  );

  return <WebBox {...props} style={mergedStyle} />;
}
