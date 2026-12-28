import { Fragment, useContext, useMemo } from "react";

import { InheritedTextStyleContext, VolouxContext, useSurfaceVariables } from "@voloux/ui/surface";

import { Box } from "../../box/components/Box.native.js";
import { VectorRendererAdapterContext } from "../context/vector_renderer_adapter_context.js";
import { VectorCanvasController } from "../controllers/vector_canvas_controller.js";
import { FillingVector } from "./FillingVector.native.js";

import type { ReactElement, ReactNode } from "react";

import type { VectorCanvasProps } from "../types/vector_canvas_props.js";

export function VectorCanvas(props: VectorCanvasProps): ReactElement {
  const { width, height, viewBox, paths, role, ariaLabel, ariaHidden, testId, style } = props;
  const volouxCtx = useContext(VolouxContext);
  const inheritedTextStyle = useContext(InheritedTextStyleContext);
  const vectorAdapter = useContext(VectorRendererAdapterContext);

  const fallbackColor = VectorCanvasController.resolveNativeFallbackColor(
    inheritedTextStyle?.color,
    volouxCtx?.activeTokens.foreground,
  );

  const surfaceVariables = useSurfaceVariables();
  const resolvedPaths = useMemo(
    () => VectorCanvasController.resolveNativePaths(paths, fallbackColor, surfaceVariables),
    [paths, fallbackColor, surfaceVariables],
  );
  const frameStyle = useMemo(() => ({ width, height, ...style }), [width, height, style]);

  // The adapter only draws. A box around the drawing has the style and the name.
  const isNamed = ariaLabel !== undefined && ariaHidden !== true;
  const isPlain = vectorAdapter !== null && style === undefined && !isNamed;
  const renderVector = (drawnWidth: number, drawnHeight: number): ReactNode =>
    vectorAdapter?.renderVector({
      width: drawnWidth,
      height: drawnHeight,
      viewBox: VectorCanvasController.resolveViewBox(width, height, viewBox),
      paths: resolvedPaths,
      ariaHidden,
      testId: isPlain ? testId : undefined,
    });

  if (isPlain) {
    return <Fragment>{renderVector(width, height)}</Fragment>;
  }
  return (
    <Box
      ariaHidden={ariaHidden}
      ariaLabel={ariaLabel}
      role={isNamed ? (role ?? "img") : undefined}
      style={frameStyle}
      testId={testId}
    >
      {typeof frameStyle.width === "number" && typeof frameStyle.height === "number" ? (
        renderVector(frameStyle.width, frameStyle.height)
      ) : (
        <FillingVector renderVector={renderVector} />
      )}
    </Box>
  );
}
