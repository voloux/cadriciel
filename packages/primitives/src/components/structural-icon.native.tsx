import { Fragment, useContext, useMemo } from "react";
import { View } from "react-native";

import { InheritedTextStyleContext, VolouxContext } from "@voloux/surface";

import { structuralIconPaths } from "../constants/structural-icon-paths.js";
import { IconAdapterContext } from "../context/icon-adapter-context.js";
import { IconDefaultsContext } from "../context/icon-defaults-context.js";
import { VectorRendererAdapterContext } from "../context/vector-renderer-adapter-context.js";
import { normalizeNativeViewStyle } from "../utils/normalize-native-view-style.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { StructuralIconProps } from "../types/structural-icon-props.js";

const DEFAULT_SIZE = 16;
const DEFAULT_STROKE_WIDTH = 2;
const MIN_OPTICAL_STROKE = 1;
const MAX_OPTICAL_STROKE = 3;
const FALLBACK_COLOR = "#000000";

function resolveStrokeWidth(
  propStrokeWidth: number | undefined,
  defaultStrokeWidth: number | undefined,
  opticalWeightMatch: boolean | undefined,
  size: number,
): number {
  if (propStrokeWidth !== undefined) {
    return propStrokeWidth;
  }
  const baseStroke = defaultStrokeWidth ?? DEFAULT_STROKE_WIDTH;
  if (opticalWeightMatch === true && size > 0) {
    const scaled = Math.round(baseStroke * Math.sqrt(DEFAULT_SIZE / size) * 100) / 100;
    return Math.max(MIN_OPTICAL_STROKE, Math.min(MAX_OPTICAL_STROKE, scaled));
  }
  return baseStroke;
}

function resolveNativeColor(
  propColor: string | undefined,
  inheritedColor: string | undefined,
  tokenForeground: string | undefined,
): string {
  if (propColor !== undefined && propColor !== "currentColor") {
    return propColor;
  }
  if (inheritedColor !== undefined && inheritedColor !== "currentColor") {
    return inheritedColor;
  }
  return tokenForeground ?? FALLBACK_COLOR;
}

export function StructuralIcon(props: StructuralIconProps): ReactElement {
  const adapter = useContext(IconAdapterContext);
  const explicitDefaults = useContext(IconDefaultsContext);
  const volouxCtx = useContext(VolouxContext);
  const inheritedTextStyle = useContext(InheritedTextStyleContext);
  const vectorAdapter = useContext(VectorRendererAdapterContext);

  const defaults = explicitDefaults ?? (volouxCtx !== null ? volouxCtx.config.icons : null);
  const size = props.size ?? defaults?.defaultSize ?? DEFAULT_SIZE;
  const color = resolveNativeColor(
    props.color,
    inheritedTextStyle?.color,
    volouxCtx?.activeTokens.foreground,
  );
  const strokeWidth = resolveStrokeWidth(
    props.strokeWidth,
    defaults?.strokeWidth,
    defaults?.opticalWeightMatch,
    size,
  );
  const strokeLinecap = defaults?.lineCap ?? "round";
  const strokeLinejoin = strokeLinecap === "square" ? "miter" : "round";

  const nativeStyle: ViewStyle = useMemo(() => {
    const base: Record<string, unknown> = { width: size, height: size };
    if (props.style !== undefined) {
      return { ...base, ...normalizeNativeViewStyle(props.style).viewStyle };
    }
    return base;
  }, [size, props.style]);

  if (adapter !== null) {
    return (
      <Fragment>
        {adapter.renderIcon({
          name: props.name,
          size,
          color,
          strokeWidth,
          ariaLabel: props.ariaLabel,
          testId: props.testId,
        })}
      </Fragment>
    );
  }

  const isDecorative = props.ariaLabel === undefined;

  if (vectorAdapter !== null) {
    return (
      <Fragment>
        {vectorAdapter.renderVector({
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          paths: [
            {
              d: structuralIconPaths[props.name],
              fill: "none",
              stroke: color,
              strokeWidth,
              strokeLinecap,
              strokeLinejoin,
            },
          ],
          ariaLabel: props.ariaLabel,
          ariaHidden: isDecorative,
          testId: props.testId,
          style: props.style,
        })}
      </Fragment>
    );
  }

  return (
    <View
      accessibilityElementsHidden={isDecorative}
      accessibilityLabel={props.ariaLabel}
      accessibilityRole={isDecorative ? undefined : "image"}
      importantForAccessibility={isDecorative ? "no-hide-descendants" : "yes"}
      style={nativeStyle}
      testID={props.testId}
    />
  );
}
