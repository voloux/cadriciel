import { Fragment, useContext, useMemo } from "react";
import { View } from "react-native";

import { InheritedTextStyleContext, VolouxContext } from "@voloux/ui/surface";

import { VectorRendererAdapterContext } from "../context/vector-renderer-adapter-context.js";
import { normalizeNativeViewStyle } from "../utils/normalize-native-view-style.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { VectorCanvasProps } from "../types/vector-canvas-props.js";

const FALLBACK_COLOR = "#000000";

function resolvePaintColor(value: string | undefined, fallbackColor: string): string | undefined {
  if (value === "currentColor") {
    return fallbackColor;
  }
  return value;
}

export function VectorCanvas(props: VectorCanvasProps): ReactElement {
  const { width, height, paths, ariaLabel, ariaHidden, testId, style } = props;
  const volouxCtx = useContext(VolouxContext);
  const inheritedTextStyle = useContext(InheritedTextStyleContext);
  const vectorAdapter = useContext(VectorRendererAdapterContext);

  const fallbackColor =
    inheritedTextStyle?.color !== undefined && inheritedTextStyle.color !== "currentColor"
      ? inheritedTextStyle.color
      : (volouxCtx?.activeTokens.foreground ?? FALLBACK_COLOR);

  const resolvedPaths = useMemo(
    () =>
      paths.map((path) => ({
        ...path,
        fill: resolvePaintColor(path.fill, fallbackColor),
        stroke: resolvePaintColor(path.stroke, fallbackColor),
      })),
    [paths, fallbackColor],
  );

  const nativeStyle: ViewStyle = useMemo(() => {
    const base: Record<string, unknown> = { width, height };
    if (style !== undefined) {
      return { ...base, ...normalizeNativeViewStyle(style).viewStyle };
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
