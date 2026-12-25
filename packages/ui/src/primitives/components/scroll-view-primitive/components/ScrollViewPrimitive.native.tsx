import { useCallback, useContext, useMemo, useState } from "react";
import { ScrollView } from "react-native";

import {
  NativeFlowContext,
  NativeFlowResolver,
  NativeScrollStyleResolver,
  useMvcController,
} from "@voloux/ui/core";
import { ContentLayout, useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { ScrollViewPrimitiveController } from "../controllers/scroll_view_primitive_controller.js";

import type { ReactElement } from "react";
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ViewStyle,
} from "react-native";

import type { ScrollViewPrimitiveProps } from "../types/scroll_view_primitive_props.js";

export function ScrollViewPrimitive(props: ScrollViewPrimitiveProps): ReactElement {
  const {
    ref,
    horizontal,
    showScrollIndicator,
    scrollbar,
    style,
    contentStyle,
    minContentWidth,
    id,
    ariaLabel,
    testId,
    onScroll,
    children,
  } = props;

  const [, controller] = useMvcController(() => new ScrollViewPrimitiveController());

  const scrollsBothWays = minContentWidth !== undefined && horizontal !== true;
  const [frameWidth, setFrameWidth] = useState(0);
  const handleFrameLayout = useCallback((event: LayoutChangeEvent): void => {
    setFrameWidth(event.nativeEvent.layout.width);
  }, []);

  const recordScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>, axis: "horizontal" | "vertical"): void => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      const metrics = {
        offsetX: contentOffset.x,
        offsetY: contentOffset.y,
        contentWidth: contentSize.width,
        contentHeight: contentSize.height,
        viewportWidth: layoutMeasurement.width,
        viewportHeight: layoutMeasurement.height,
      };
      if (scrollsBothWays) {
        controller.recordAxisScroll(metrics, axis, onScroll);
      } else {
        controller.recordScroll(metrics, onScroll);
      }
    },
    [controller, scrollsBothWays, onScroll],
  );
  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
      recordScroll(event, "vertical");
    },
    [recordScroll],
  );
  const handleHorizontalScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
      recordScroll(event, "horizontal");
    },
    [recordScroll],
  );

  const surfaceVariables = useSurfaceVariables();
  const flow = useContext(NativeFlowContext);
  const ownStyle = useMemo(
    () =>
      NativeStyleNormalizerController.normalizeViewStyle(style, "ltr", surfaceVariables, flow)
        .viewStyle,
    [style, surfaceVariables, flow],
  );
  const nativeStyle = useMemo<ViewStyle>(() => {
    const frame: Record<string, unknown> = {
      ...NativeScrollStyleResolver.resolveGrowth(
        // A row of items that scrolls sideways is only as tall as they are, as on the web.
        NativeFlowResolver.hugsContent(flow) || (horizontal === true && flow.axis === "column"),
        ownStyle,
      ),
      ...NativeScrollStyleResolver.resolveFrame({ overflow: "auto" }, ownStyle),
    };
    // A `ScrollView` only scrolls as long as it keeps its own `overflow`.
    delete frame.overflow;
    return frame;
  }, [flow, horizontal, ownStyle]);
  const nativeContentStyle = useMemo<ViewStyle>(
    () => ({
      ...NativeScrollStyleResolver.resolveContent(
        ownStyle,
        horizontal === true ? "horizontal" : "vertical",
        NativeFlowResolver.resolve(style, flow),
      ),
      ...NativeStyleNormalizerController.normalizeViewStyle(
        contentStyle,
        flow.direction,
        surfaceVariables,
      ).viewStyle,
    }),
    [ownStyle, style, flow, horizontal, contentStyle, surfaceVariables],
  );
  const layoutStyle = useMemo(
    () =>
      ScrollViewPrimitiveController.resolveNativeLayoutStyle(
        horizontal,
        style,
        contentStyle !== undefined,
      ),
    [horizontal, style, contentStyle],
  );
  // The content is at least as long as the box that scrolls it.
  const contentLayoutStyle = useMemo(() => ({ flexGrow: 1, ...contentStyle }), [contentStyle]);

  const showIndicator = ScrollViewPrimitiveController.shouldShowNativeIndicator(
    scrollbar,
    showScrollIndicator,
  );

  const content = (
    <ContentLayout isScrollView style={layoutStyle}>
      {contentStyle === undefined ? (
        children
      ) : (
        <ContentLayout style={contentLayoutStyle}>{children}</ContentLayout>
      )}
    </ContentLayout>
  );

  return (
    <ScrollView
      accessibilityLabel={ariaLabel}
      contentContainerStyle={nativeContentStyle}
      horizontal={horizontal}
      keyboardShouldPersistTaps="handled"
      nativeID={id}
      nestedScrollEnabled
      onScroll={onScroll !== undefined ? handleScroll : undefined}
      ref={ref}
      scrollEventThrottle={16}
      showsHorizontalScrollIndicator={horizontal === true ? showIndicator : false}
      showsVerticalScrollIndicator={horizontal === true ? false : showIndicator}
      style={nativeStyle}
      testID={testId}
    >
      {scrollsBothWays ? (
        <ScrollView
          alwaysBounceHorizontal={false}
          // Without a width of their own, the rows of a table would each get a different one.
          contentContainerStyle={{
            flexDirection: "column",
            width: Math.max(frameWidth, minContentWidth),
          }}
          horizontal
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
          onLayout={handleFrameLayout}
          onScroll={onScroll !== undefined ? handleHorizontalScroll : undefined}
          scrollEventThrottle={16}
          showsHorizontalScrollIndicator={showIndicator}
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </ScrollView>
  );
}
