import { useCallback, useContext, useMemo } from "react";

import { NativeScrollStyleResolver, useMvcController } from "@voloux/ui/core";
import { VolouxContext } from "@voloux/ui/surface";

import { ScrollViewPrimitiveController } from "../controllers/scroll_view_primitive_controller.js";

import type { CSSProperties, ReactElement, UIEvent } from "react";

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
    role,
    ariaLabel,
    tabIndex,
    testId,
    onScroll,
    children,
  } = props;

  const volouxCtx = useContext(VolouxContext);
  const [, controller] = useMvcController(() => new ScrollViewPrimitiveController());

  const resolvedScrollbar = ScrollViewPrimitiveController.resolveScrollbar(
    showScrollIndicator,
    scrollbar,
    volouxCtx?.config.layout.scrollbar,
  );

  const assignRef = useCallback(
    (node: HTMLDivElement | null): void => {
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const handleScroll = useCallback(
    (event: UIEvent<HTMLDivElement>): void => {
      if (onScroll === undefined) {
        return;
      }
      const el = event.currentTarget;
      controller.recordScroll(
        {
          offsetX: el.scrollLeft,
          offsetY: el.scrollTop,
          contentWidth: el.scrollWidth,
          contentHeight: el.scrollHeight,
          viewportWidth: el.clientWidth,
          viewportHeight: el.clientHeight,
        },
        onScroll,
      );
    },
    [controller, onScroll],
  );

  const containerStyle = useMemo(
    () =>
      ScrollViewPrimitiveController.resolveWebContainerStyle(horizontal, resolvedScrollbar, style),
    [horizontal, resolvedScrollbar, style],
  );

  const isScrollable = ScrollViewPrimitiveController.isContainerScrollable(containerStyle);
  const resolvedTabIndex = tabIndex ?? (isScrollable ? 0 : undefined);
  const cssContainerStyle: CSSProperties = containerStyle;
  const innerStyle: CSSProperties | undefined =
    minContentWidth === undefined ? contentStyle : { minWidth: minContentWidth, ...contentStyle };

  return (
    <div
      aria-label={ariaLabel}
      data-testid={testId}
      data-vx-focus-ring={resolvedTabIndex !== undefined ? "inside" : undefined}
      data-vx-scroll-column={
        NativeScrollStyleResolver.isScrollingColumn(containerStyle) ? "true" : undefined
      }
      data-vx-scrollbar={resolvedScrollbar}
      id={id}
      onScroll={onScroll !== undefined ? handleScroll : undefined}
      ref={assignRef}
      role={role}
      style={cssContainerStyle}
      tabIndex={resolvedTabIndex}
    >
      {innerStyle !== undefined ? <div style={innerStyle}>{children}</div> : children}
    </div>
  );
}
