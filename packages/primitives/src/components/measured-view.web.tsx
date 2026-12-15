import { useCallback, useEffect, useRef } from "react";

import type { CSSProperties, ReactElement } from "react";

import type { MeasuredViewProps } from "../types/measured-view-props.js";

export function MeasuredView(props: MeasuredViewProps): ReactElement {
  const { ref, style, id, testId, onMeasure, children } = props;
  const nodeRef = useRef<HTMLDivElement | null>(null);

  const assignRef = useCallback(
    (node: HTMLDivElement | null): void => {
      nodeRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  useEffect(() => {
    const node = nodeRef.current;
    if (node === null || onMeasure === undefined) {
      return undefined;
    }

    const report = (): void => {
      const rect = node.getBoundingClientRect();
      onMeasure({ x: rect.x, y: rect.y, width: rect.width, height: rect.height });
    };

    report();

    let rafId: number | null = null;
    const scheduleMeasure = (): void => {
      if (rafId !== null) {
        return;
      }
      if (typeof requestAnimationFrame === "undefined") {
        report();
        return;
      }
      rafId = requestAnimationFrame(() => {
        rafId = null;
        report();
      });
    };

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            scheduleMeasure();
          })
        : null;
    observer?.observe(node);

    const hasWindow = typeof window !== "undefined";
    if (hasWindow) {
      window.addEventListener("scroll", scheduleMeasure, true);
      window.addEventListener("resize", scheduleMeasure);
    }

    return () => {
      if (rafId !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(rafId);
      }
      observer?.disconnect();
      if (hasWindow) {
        window.removeEventListener("scroll", scheduleMeasure, true);
        window.removeEventListener("resize", scheduleMeasure);
      }
    };
  }, [onMeasure]);

  const cssStyle: CSSProperties | undefined = style;

  return (
    <div data-testid={testId} id={id} ref={assignRef} style={cssStyle}>
      {children}
    </div>
  );
}
