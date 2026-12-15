import { useCallback, useContext, useMemo } from "react";

import { VolouxContext } from "@voloux/ui/surface";

import type { CSSProperties, ReactElement, UIEvent } from "react";

import type { ScrollViewPrimitiveProps } from "../types/scroll-view-primitive-props.js";

export function ScrollViewPrimitive(props: ScrollViewPrimitiveProps): ReactElement {
  const {
    ref,
    horizontal,
    showScrollIndicator,
    scrollbar,
    style,
    contentStyle,
    id,
    role,
    ariaLabel,
    tabIndex,
    testId,
    onScroll,
    children,
  } = props;

  const volouxCtx = useContext(VolouxContext);
  const resolvedScrollbar =
    showScrollIndicator === false ? "hidden" : (scrollbar ?? volouxCtx?.config.layout.scrollbar);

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
      onScroll({
        offsetX: el.scrollLeft,
        offsetY: el.scrollTop,
        contentWidth: el.scrollWidth,
        contentHeight: el.scrollHeight,
        viewportWidth: el.clientWidth,
        viewportHeight: el.clientHeight,
      });
    },
    [onScroll],
  );

  const containerStyle: CSSProperties = useMemo(() => {
    let scrollbarWidth: CSSProperties["scrollbarWidth"];
    if (resolvedScrollbar === "hidden") {
      scrollbarWidth = "none";
    } else if (resolvedScrollbar === "overlay-thin") {
      scrollbarWidth = "thin";
    }

    const base: CSSProperties = {
      overflowX: horizontal === true ? "auto" : "hidden",
      overflowY: horizontal === true ? "hidden" : "auto",
      scrollbarWidth,
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [horizontal, resolvedScrollbar, style]);

  const isScrollable =
    containerStyle.overflowX === "auto" ||
    containerStyle.overflowX === "scroll" ||
    containerStyle.overflowY === "auto" ||
    containerStyle.overflowY === "scroll" ||
    containerStyle.overflow === "auto" ||
    containerStyle.overflow === "scroll";

  const resolvedTabIndex = tabIndex ?? (isScrollable ? 0 : undefined);
  const innerStyle: CSSProperties | undefined = contentStyle;

  return (
    <div
      aria-label={ariaLabel}
      data-testid={testId}
      data-vx-scrollbar={resolvedScrollbar}
      id={id}
      onScroll={onScroll !== undefined ? handleScroll : undefined}
      ref={assignRef}
      role={role}
      style={containerStyle}
      tabIndex={resolvedTabIndex}
    >
      {innerStyle !== undefined ? <div style={innerStyle}>{children}</div> : children}
    </div>
  );
}
