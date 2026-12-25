import { Fragment, useContext, useMemo } from "react";
import { View } from "react-native";

import {
  CssVariableResolver,
  InheritedTextStyleContext,
  VolouxContext,
  useSurfaceVariables,
} from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { VectorRendererAdapterContext } from "../../vector-canvas/context/vector_renderer_adapter_context.js";
import { bootstrapIconPaths } from "../constants/bootstrap_icon_paths.js";
import { IconAdapterContext } from "../context/icon_adapter_context.js";
import { IconDefaultsContext } from "../context/icon_defaults_context.js";
import { IconController } from "../controllers/icon_controller.js";

import type { ReactNode } from "react";
import type { ViewStyle } from "react-native";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { IconProps } from "../types/icon_props.js";

export function Icon(props: IconProps): ReactNode {
  const adapter = useContext(IconAdapterContext);
  const explicitDefaults = useContext(IconDefaultsContext);
  const volouxCtx = useContext(VolouxContext);
  const inheritedTextStyle = useContext(InheritedTextStyleContext);
  const vectorAdapter = useContext(VectorRendererAdapterContext);

  const fallbackSize =
    explicitDefaults?.defaultSize ??
    volouxCtx?.config.icons.defaultSize ??
    IconController.DEFAULT_SIZE;
  const size = IconController.resolveSize(props.size, fallbackSize);

  let toneColor: string | undefined;
  if (props.tone !== undefined && volouxCtx !== null) {
    toneColor =
      props.tone === "neutral"
        ? volouxCtx.activeTokens.foregroundMuted
        : volouxCtx.activeTokens.ramps[props.tone].step11;
  }

  const requestedColor = CssVariableResolver.resolve(props.color, useSurfaceVariables());
  const color = IconController.resolveNativeColor(
    typeof requestedColor === "string" ? requestedColor : undefined,
    toneColor,
    explicitDefaults?.color,
    inheritedTextStyle?.color,
    volouxCtx?.activeTokens.foreground,
  );

  const isRtl = volouxCtx !== null ? volouxCtx.direction === "rtl" : false;
  const shouldMirrorInRtl =
    props.mirrorInRtl ??
    (volouxCtx?.config.icons.autoMirrorDirectionalIcons === true &&
    props.rotate === undefined &&
    props.flip === undefined
      ? IconController.isDirectionalIcon(props.name)
      : false);

  const mergedPrimitiveStyle = useMemo<PrimitiveStyle | undefined>(() => {
    const transform = IconController.buildTransformString(
      props.rotate,
      props.flip,
      shouldMirrorInRtl,
      isRtl,
      props.style?.transform,
    );
    if (props.style === undefined && transform === undefined) {
      return undefined;
    }
    return { ...props.style, transform };
  }, [props.style, props.rotate, props.flip, shouldMirrorInRtl, isRtl]);

  const nativeStyle: ViewStyle = useMemo(() => {
    const base: Record<string, unknown> = { width: size, height: size };
    if (mergedPrimitiveStyle !== undefined) {
      return {
        ...base,
        ...NativeStyleNormalizerController.normalizeViewStyle(mergedPrimitiveStyle).viewStyle,
      };
    }
    return base;
  }, [size, mergedPrimitiveStyle]);

  const vectorPaths = useMemo(
    () => IconController.toVectorPaths(bootstrapIconPaths[props.name], color),
    [props.name, color],
  );

  if (adapter !== null) {
    const adaptedIcon = adapter.renderIcon({
      name: props.name,
      size,
      color,
      ...IconController.resolveStroke({
        defaults: explicitDefaults,
        icons: volouxCtx?.config.icons,
        size,
        anchorSize: fallbackSize,
      }),
      ariaLabel: props.ariaLabel,
      testId: props.testId,
    });
    return mergedPrimitiveStyle === undefined ? (
      adaptedIcon
    ) : (
      <View style={nativeStyle}>{adaptedIcon}</View>
    );
  }

  const isDecorative = props.ariaLabel === undefined;

  if (vectorAdapter !== null) {
    return (
      <Fragment>
        {vectorAdapter.renderVector({
          width: size,
          height: size,
          viewBox: "0 0 16 16",
          paths: vectorPaths,
          ariaLabel: props.ariaLabel,
          ariaHidden: isDecorative,
          testId: props.testId,
          style: mergedPrimitiveStyle,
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
