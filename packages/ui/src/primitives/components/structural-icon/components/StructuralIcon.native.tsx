import { Fragment, useContext, useMemo } from "react";
import { View } from "react-native";

import {
  CssVariableResolver,
  InheritedTextStyleContext,
  VolouxContext,
  useSurfaceVariables,
} from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { IconAdapterContext } from "../../icon/context/icon_adapter_context.js";
import { IconDefaultsContext } from "../../icon/context/icon_defaults_context.js";
import { VectorRendererAdapterContext } from "../../vector-canvas/context/vector_renderer_adapter_context.js";
import { structuralIconPaths } from "../constants/structural_icon_paths.js";
import { StructuralIconController } from "../controllers/structural_icon_controller.js";

import type { ReactNode } from "react";
import type { ViewStyle } from "react-native";

import type { StructuralIconProps } from "../types/structural_icon_props.js";

export function StructuralIcon(props: StructuralIconProps): ReactNode {
  const adapter = useContext(IconAdapterContext);
  const explicitDefaults = useContext(IconDefaultsContext);
  const volouxCtx = useContext(VolouxContext);
  const inheritedTextStyle = useContext(InheritedTextStyleContext);
  const vectorAdapter = useContext(VectorRendererAdapterContext);

  const presetIcons = volouxCtx !== null ? volouxCtx.config.icons : null;
  const resolvedDefaultSize =
    explicitDefaults?.defaultSize ??
    presetIcons?.defaultSize ??
    StructuralIconController.DEFAULT_SIZE;
  const resolvedDefaultStrokeWidth = explicitDefaults?.strokeWidth ?? presetIcons?.strokeWidth;
  const resolvedOpticalWeightMatch =
    explicitDefaults?.opticalWeightMatch ?? presetIcons?.opticalWeightMatch;
  const size = props.size ?? resolvedDefaultSize;
  const requestedColor = CssVariableResolver.resolve(props.color, useSurfaceVariables());
  const color = StructuralIconController.resolveNativeColor(
    typeof requestedColor === "string" ? requestedColor : undefined,
    inheritedTextStyle?.color,
    volouxCtx?.activeTokens.foreground,
  );
  const strokeWidth = StructuralIconController.resolveStrokeWidth(
    props.strokeWidth,
    resolvedDefaultStrokeWidth,
    resolvedOpticalWeightMatch,
    size,
    resolvedDefaultSize,
  );
  const strokeLinecap =
    props.lineCap ?? explicitDefaults?.lineCap ?? presetIcons?.lineCap ?? "round";
  const strokeLinejoin = StructuralIconController.resolveLineJoin(strokeLinecap);

  const nativeStyle: ViewStyle = useMemo(() => {
    const base: Record<string, unknown> = { width: size, height: size };
    if (props.style !== undefined) {
      return {
        ...base,
        ...NativeStyleNormalizerController.normalizeViewStyle(props.style).viewStyle,
      };
    }
    return base;
  }, [size, props.style]);

  if (adapter !== null) {
    const adaptedIcon = adapter.renderIcon({
      name: props.name,
      size,
      color,
      strokeWidth,
      lineCap: strokeLinecap,
      ariaLabel: props.ariaLabel,
      testId: props.testId,
    });
    return props.style === undefined ? adaptedIcon : <View style={nativeStyle}>{adaptedIcon}</View>;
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
