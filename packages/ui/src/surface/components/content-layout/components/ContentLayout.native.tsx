import { useContext, useMemo } from "react";
import { ScrollView, Text } from "react-native";

import {
  InheritedTextStyleContext,
  NativeFlowContext,
  NativeFlowResolver,
  NativeGridController,
  NativeScrollStyleResolver,
  NativeStyleNormalizer,
  NativeTextStyleResolver,
  NativeTextWrapper,
} from "@voloux/ui/core";

import { VolouxContext } from "../../../context/voloux_context.js";
import { useSurfaceVariables } from "../../../hooks/use-surface-variables/index.js";
import { NativeGrid } from "./NativeGrid.native.js";

import type { ReactElement } from "react";

import type { ContentLayoutProps } from "../types/content_layout_props.js";

/**
 * Gives the content of a native container what a browser takes from the container's style: it
 * inherits the text style, loose text goes into a `Text`, without which React Native crashes, grids
 * get their columns, and content that is allowed to scroll goes into a `ScrollView`.
 */
export function ContentLayout(props: ContentLayoutProps): ReactElement {
  const { style } = props;
  const parentTextStyle = useContext(InheritedTextStyleContext);
  const context = useContext(VolouxContext);
  const surfaceVariables = useSurfaceVariables();

  const textStyle = useMemo(() => {
    if (style === undefined) {
      return parentTextStyle;
    }
    const own = NativeTextStyleResolver.extract(style, "ltr", surfaceVariables);
    if ("whiteSpace" in style) {
      own.whiteSpace = style.whiteSpace;
    }
    return Object.keys(own).length > 0
      ? NativeTextStyleResolver.inherit(parentTextStyle, own)
      : parentTextStyle;
  }, [parentTextStyle, style, surfaceVariables]);

  const flow = NativeFlowResolver.resolve(style, useContext(NativeFlowContext));
  const scrollAxis =
    props.isScrollView === true ? undefined : NativeScrollStyleResolver.resolveAxis(style ?? {});
  const scrollContentStyle = useMemo(
    () =>
      style === undefined || scrollAxis === undefined
        ? undefined
        : NativeScrollStyleResolver.resolveContent(
            NativeStyleNormalizer.normalize(style, "ltr", surfaceVariables).viewStyle,
            scrollAxis,
            flow,
          ),
    [style, scrollAxis, surfaceVariables, flow],
  );
  const plan = NativeGridController.plan(style, surfaceVariables);
  const content = NativeTextWrapper.wrap(props.children, (text, key) => (
    <Text
      key={key}
      maxFontSizeMultiplier={context?.config.typography.maxFontScale}
      numberOfLines={NativeTextStyleResolver.resolveLineLimit(undefined, textStyle?.whiteSpace)}
      style={{
        ...NativeTextStyleResolver.resolve(textStyle),
        ...(flow.axis === "row" ? { flexShrink: 1 } : {}),
      }}
    >
      {text}
    </Text>
  ));

  const showsIndicator = NativeScrollStyleResolver.showsIndicator(style ?? {});
  const layout =
    plan === undefined ? (
      content
    ) : (
      <NativeGrid fills={!flow.hugsHeight} plan={plan}>
        {content}
      </NativeGrid>
    );

  return (
    <InheritedTextStyleContext value={textStyle}>
      <NativeFlowContext value={flow}>
        {scrollAxis === undefined ? (
          layout
        ) : (
          <ScrollView
            alwaysBounceHorizontal={false}
            alwaysBounceVertical={false}
            contentContainerStyle={scrollContentStyle}
            horizontal={scrollAxis === "horizontal"}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            showsHorizontalScrollIndicator={showsIndicator}
            showsVerticalScrollIndicator={showsIndicator}
          >
            {layout}
          </ScrollView>
        )}
      </NativeFlowContext>
    </InheritedTextStyleContext>
  );
}
