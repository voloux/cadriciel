import { Fragment, useContext, useMemo } from "react";
import { View } from "react-native";

import { InheritedTextStyleContext, VolouxContext, useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { VectorRendererAdapterContext } from "../context/vector_renderer_adapter_context.js";
import { VectorCanvasController } from "../controllers/vector_canvas_controller.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { VectorCanvasProps } from "../types/vector_canvas_props.js";

export function VectorCanvas(props: VectorCanvasProps): ReactElement {
  const { width, height, paths, ariaLabel, ariaHidden, testId, style } = props;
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

  const nativeStyle: ViewStyle = useMemo(() => {
    const base: Record<string, unknown> = { width, height };
    if (style !== undefined) {
      return { ...base, ...NativeStyleNormalizerController.normalizeViewStyle(style).viewStyle };
    }
    return base;
  }, [width, height, style]);

  if (vectorAdapter !== null) {
    return <Fragment>{vectorAdapter.renderVector({ ...props, paths: resolvedPaths })}</Fragment>;
  }

  return (
    <View
      accessibilityElementsHidden={ariaHidden}
      accessibilityLabel={ariaLabel}
      accessibilityRole={ariaLabel !== undefined ? "image" : undefined}
      importantForAccessibility={ariaHidden === true ? "no-hide-descendants" : undefined}
      style={nativeStyle}
      testID={testId}
    />
  );
}
