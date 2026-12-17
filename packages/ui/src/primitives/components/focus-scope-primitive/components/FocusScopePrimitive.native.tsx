import { useEffect, useMemo } from "react";
import { BackHandler, View } from "react-native";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { FocusScopePrimitiveProps } from "../types/focus_scope_primitive_props.js";

export function FocusScopePrimitive(props: FocusScopePrimitiveProps): ReactElement {
  const { trapped, style, testId, onEscapeKeyDown, children } = props;

  useEffect(() => {
    if (onEscapeKeyDown === undefined) {
      return undefined;
    }

    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onEscapeKeyDown();
      return true;
    });

    return (): void => {
      subscription.remove();
    };
  }, [onEscapeKeyDown]);

  const nativeStyle: ViewStyle | undefined = useMemo(
    () =>
      style !== undefined
        ? NativeStyleNormalizerController.normalizeViewStyle(style).viewStyle
        : undefined,
    [style],
  );

  return (
    <View accessibilityViewIsModal={trapped === true} style={nativeStyle} testID={testId}>
      {children}
    </View>
  );
}
