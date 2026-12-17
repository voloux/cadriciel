import { useContext, useMemo } from "react";
import { Text } from "react-native";

import { InheritedTextStyleContext, VolouxContext } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { TextPrimitiveController } from "../controllers/text_primitive_controller.js";

import type { ReactElement } from "react";
import type { AccessibilityRole, TextStyle } from "react-native";

import type { TextPrimitiveProps } from "../types/text_primitive_props.js";

export function TextPrimitive(props: TextPrimitiveProps): ReactElement {
  const inheritedTextStyle = useContext(InheritedTextStyleContext);
  const volouxCtx = useContext(VolouxContext);

  const nativeStyle: TextStyle | undefined = useMemo(() => {
    if (props.style === undefined && inheritedTextStyle === null) {
      return undefined;
    }
    return NativeStyleNormalizerController.normalizeTextStyle(
      props.style,
      NativeStyleNormalizerController.inheritedToRecord(inheritedTextStyle),
    );
  }, [props.style, inheritedTextStyle]);

  const accessibilityRole: AccessibilityRole = TextPrimitiveController.resolveNativeTextRole(
    props.as,
    props.role,
  );

  return (
    <Text
      accessibilityLabel={props.ariaLabel}
      accessibilityRole={accessibilityRole}
      ellipsizeMode={props.numberOfLines !== undefined ? "tail" : undefined}
      maxFontSizeMultiplier={volouxCtx?.config.typography.maxFontScale}
      nativeID={props.id}
      numberOfLines={props.numberOfLines}
      ref={props.ref}
      selectable={props.selectable}
      style={nativeStyle}
      testID={props.testId}
    >
      {props.children}
    </Text>
  );
}
