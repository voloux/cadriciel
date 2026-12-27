import { useCallback, useContext, useMemo, useState } from "react";
import { ScrollView } from "react-native";

import {
  NativeFlowContext,
  NativeFlowResolver,
  NativeScrollStyleResolver,
  useMvcController,
  useNativeScrollArea,
} from "@voloux/ui/core";
import { ContentLayout, useSurfaceVariables, VolouxContext } from "@voloux/ui/surface";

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

  const themeScrollbar = useContext(VolouxContext)?.config.layout.scrollbar;
  const [, controller] = useMvcController(() => new ScrollViewPrimitiveController());

  const isWide = minContentWidth !== undefined;
  const scrollsBothWays = isWide && horizontal !== true;
  // The parts of wide content share its width, all others stand next to each other in a row.
  const isRow = horizontal === true && !isWide;
  const area = useNativeScrollArea(horizontal === true ? "horizontal" : "vertical");
  const innerArea = useNativeScrollArea("horizontal");
  const { onScroll: trackScroll } = area.handlers;
  const { onLayout: trackInnerLayout, onScroll: trackInnerScroll } = innerArea.handlers;
  const [frameWidth, setFrameWidth] = useState(0);
  const handleFrameLayout = useCallback(
    (event: LayoutChangeEvent): void => {
      trackInnerLayout(event);
      setFrameWidth(event.nativeEvent.layout.width);
    },
    [trackInnerLayout],
  );

  const recordScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>, axis: "horizontal" | "vertical"): void => {
      if (onScroll === undefined) {
        return;
      }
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
      trackScroll(event);
      recordScroll(event, "vertical");
    },
    [recordScroll, trackScroll],
  );
  const handleHorizontalScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
      trackInnerScroll(event);
      recordScroll(event, "horizontal");
    },
    [recordScroll, trackInnerScroll],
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
        isRow,
        style,
        contentStyle !== undefined,
      ),
    [isRow, style, contentStyle],
  );
  // The content is at least as long as the box that scrolls it.
  const contentLayoutStyle = useMemo(() => ({ flexGrow: 1, ...contentStyle }), [contentStyle]);

  const showIndicator = ScrollViewPrimitiveController.shouldShowNativeIndicator(
    ScrollViewPrimitiveController.resolveScrollbar(showScrollIndicator, scrollbar, themeScrollbar),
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

  const wideContent = isWide ? (
    <ScrollView
      alwaysBounceHorizontal={false}
      // Without a width of their own, the rows of a table would each get a different one.
      contentContainerStyle={{
        ...(scrollsBothWays ? undefined : nativeContentStyle),
        flexDirection: "column",
        width: Math.max(frameWidth, minContentWidth),
      }}
      horizontal
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
      scrollEnabled={innerArea.scrollEnabled}
      scrollEventThrottle={16}
      showsHorizontalScrollIndicator={showIndicator}
      {...innerArea.handlers}
      {...(scrollsBothWays
        ? undefined
        : { accessibilityLabel: ariaLabel, nativeID: id, ref, style: nativeStyle, testID: testId })}
      onLayout={handleFrameLayout}
      onScroll={handleHorizontalScroll}
    >
      {content}
    </ScrollView>
  ) : null;

  if (wideContent !== null && !scrollsBothWays) {
    return wideContent;
  }

  return (
    <ScrollView
      accessibilityLabel={ariaLabel}
      contentContainerStyle={nativeContentStyle}
      horizontal={horizontal}
      keyboardShouldPersistTaps="handled"
      nativeID={id}
      nestedScrollEnabled
      ref={ref}
      scrollEnabled={area.scrollEnabled}
      scrollEventThrottle={16}
      showsHorizontalScrollIndicator={horizontal === true ? showIndicator : false}
      showsVerticalScrollIndicator={horizontal === true ? false : showIndicator}
      style={nativeStyle}
      testID={testId}
      {...area.handlers}
      onScroll={handleScroll}
    >
      {wideContent ?? content}
    </ScrollView>
  );
}
