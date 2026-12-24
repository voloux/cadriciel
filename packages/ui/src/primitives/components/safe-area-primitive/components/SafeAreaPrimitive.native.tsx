import { useContext, useMemo } from "react";
import { Platform, SafeAreaView, StatusBar, View } from "react-native";

import { NativeFlowContext } from "@voloux/ui/core";
import { ContentLayout, useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { SafeAreaPrimitiveController } from "../controllers/safe_area_primitive_controller.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { SafeAreaPrimitiveProps } from "../types/safe_area_primitive_props.js";

export function SafeAreaPrimitive(props: SafeAreaPrimitiveProps): ReactElement {
  const { edges, style, testId, children } = props;

  const includeTop = SafeAreaPrimitiveController.includesTopEdge(edges);
  const useSafeAreaView = SafeAreaPrimitiveController.shouldUseNativeSafeAreaView(edges);

  const surfaceVariables = useSurfaceVariables();
  const flow = useContext(NativeFlowContext);
  const nativeStyle: ViewStyle | undefined = useMemo(() => {
    const base =
      style !== undefined
        ? {
            ...NativeStyleNormalizerController.normalizeViewStyle(
              style,
              "ltr",
              surfaceVariables,
              flow,
            ).viewStyle,
          }
        : {};
    const statusBarHeight =
      Platform.OS === "android" && includeTop ? (StatusBar.currentHeight ?? 0) : 0;

    if (statusBarHeight > 0) {
      const ownTop = base.paddingTop ?? base.paddingVertical ?? base.padding;
      const existingTop = typeof ownTop === "number" ? ownTop : 0;
      base.paddingTop = existingTop + statusBarHeight;
    }

    return Object.keys(base).length > 0 ? base : undefined;
  }, [style, includeTop, surfaceVariables, flow]);

  const content = <ContentLayout style={style}>{children}</ContentLayout>;

  if (useSafeAreaView) {
    return (
      <SafeAreaView style={nativeStyle} testID={testId}>
        {content}
      </SafeAreaView>
    );
  }

  return (
    <View style={nativeStyle} testID={testId}>
      {content}
    </View>
  );
}
