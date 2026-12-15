import { useMemo } from "react";
import { Platform, SafeAreaView, StatusBar, View } from "react-native";

import { normalizeNativeViewStyle } from "../utils/normalize-native-view-style.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { SafeAreaPrimitiveProps } from "../types/safe-area-primitive-props.js";

export function SafeAreaPrimitive(props: SafeAreaPrimitiveProps): ReactElement {
  const { edges, style, testId, children } = props;

  const includeTop = edges === undefined || edges.includes("top");
  const useSafeAreaView =
    edges === undefined ||
    (edges.includes("top") &&
      edges.includes("right") &&
      edges.includes("bottom") &&
      edges.includes("left"));

  const nativeStyle: ViewStyle | undefined = useMemo(() => {
    const base = style !== undefined ? { ...normalizeNativeViewStyle(style).viewStyle } : {};
    const statusBarHeight =
      Platform.OS === "android" && includeTop ? (StatusBar.currentHeight ?? 0) : 0;

    if (statusBarHeight > 0) {
      const existingTop = typeof base.paddingTop === "number" ? base.paddingTop : 0;
      base.paddingTop = existingTop + statusBarHeight;
    }

    return Object.keys(base).length > 0 ? base : undefined;
  }, [style, includeTop]);

  if (useSafeAreaView) {
    return (
      <SafeAreaView style={nativeStyle} testID={testId}>
        {children}
      </SafeAreaView>
    );
  }

  return (
    <View style={nativeStyle} testID={testId}>
      {children}
    </View>
  );
}
