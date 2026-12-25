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
  const parentFlow = NativeFlowResolver.redirect(useContext(NativeFlowContext), props.dir);
  const flow = NativeFlowResolver.resolve(style, parentFlow);
  const direction = flow.direction ?? "ltr";

  const textStyle = useMemo(() => {
    if (style === undefined) {
      return parentTextStyle;
    }
    const own = NativeTextStyleResolver.extract(style, direction, surfaceVariables);
    if ("whiteSpace" in style) {
      own.whiteSpace = style.whiteSpace;
    }
    return Object.keys(own).length > 0
      ? NativeTextStyleResolver.inherit(parentTextStyle, own)
      : parentTextStyle;
  }, [direction, parentTextStyle, style, surfaceVariables]);

  const scrollAxis =
    props.isScrollView === true ? undefined : NativeScrollStyleResolver.resolveAxis(style ?? {});
  const scrollContentStyle = useMemo(
    () =>
      style === undefined || scrollAxis === undefined
        ? undefined
        : NativeScrollStyleResolver.resolveContent(
            NativeStyleNormalizer.normalize(style, direction, surfaceVariables).viewStyle,
            scrollAxis,
            flow,
          ),
    [style, scrollAxis, surfaceVariables, flow, direction],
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
            style={NativeScrollStyleResolver.resolveGrowth(flow.hugsHeight)}
          >
            {layout}
          </ScrollView>
        )}
      </NativeFlowContext>
    </InheritedTextStyleContext>
  );
}
