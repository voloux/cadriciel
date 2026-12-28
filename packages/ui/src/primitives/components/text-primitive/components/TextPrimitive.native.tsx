import { useContext, useMemo } from "react";
import { Text } from "react-native";

import {
  InheritedTextStyleContext,
  NativeFlowContext,
  NativeTextStyleResolver,
  NativeTextWrapper,
} from "@voloux/ui/core";
import { VolouxContext, useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { Box } from "../../box/components/Box.native.js";
import { TextPrimitiveController } from "../controllers/text_primitive_controller.js";

import type { ReactElement } from "react";
import type { TextStyle } from "react-native";

import type { TextPrimitiveProps } from "../types/text_primitive_props.js";

export function TextPrimitive(props: TextPrimitiveProps): ReactElement {
  const inheritedTextStyle = useContext(InheritedTextStyleContext);
  const flow = useContext(NativeFlowContext);
  const volouxCtx = useContext(VolouxContext);
  const surfaceVariables = useSurfaceVariables();

  const nativeStyle: TextStyle | undefined = useMemo(() => {
    const style = NativeStyleNormalizerController.normalizeTextStyle(
      props.style,
      NativeStyleNormalizerController.inheritedToRecord(inheritedTextStyle),
      surfaceVariables,
      flow,
    );
    const direction = props.dir === undefined ? undefined : { writingDirection: props.dir };
    const shrink = flow.axis === "row" && style.flex === undefined ? { flexShrink: 1 } : undefined;
    return direction === undefined && shrink === undefined
      ? style
      : { ...shrink, ...style, ...direction };
  }, [props.dir, props.style, inheritedTextStyle, surfaceVariables, flow]);

  // Text inside this text starts from the style of this text, not from that of the container.
  const hasPlainContent = typeof props.children === "string" || typeof props.children === "number";
  const contentTextStyle = useMemo(
    () =>
      NativeTextStyleResolver.inherit(inheritedTextStyle, { ...nativeStyle, whiteSpace: "normal" }),
    [inheritedTextStyle, nativeStyle],
  );

  // A `Text` ignores flex styles, so text with an icon, a gap, or a badge needs a `View`.
  if (TextPrimitiveController.isContainer(props.style)) {
    return (
      <Box
        ariaLabel={props.ariaLabel}
        dir={props.dir}
        id={props.id}
        ref={props.ref}
        role={TextPrimitiveController.resolveContainerRole(props.as, props.role)}
        style={props.style}
        testId={props.testId}
      >
        {props.numberOfLines === undefined
          ? props.children
          : NativeTextWrapper.wrap(props.children, (text, key) => (
              <TextPrimitive key={key} numberOfLines={props.numberOfLines}>
                {text}
              </TextPrimitive>
            ))}
      </Box>
    );
  }

  const numberOfLines = NativeTextStyleResolver.resolveLineLimit(
    props.numberOfLines,
    props.style?.whiteSpace ?? inheritedTextStyle?.whiteSpace,
  );

  return (
    <Text
      accessibilityLabel={props.ariaLabel}
      accessibilityRole={TextPrimitiveController.resolveNativeTextRole(props.as, props.role)}
      ellipsizeMode={numberOfLines !== undefined ? "tail" : undefined}
      maxFontSizeMultiplier={volouxCtx?.config.typography.maxFontScale}
      nativeID={props.id}
      numberOfLines={numberOfLines}
      ref={props.ref}
      selectable={props.selectable}
      style={nativeStyle}
      testID={props.testId}
    >
      {hasPlainContent ? (
        props.children
      ) : (
        <InheritedTextStyleContext value={contentTextStyle}>
          {props.children}
        </InheritedTextStyleContext>
      )}
    </Text>
  );
}
