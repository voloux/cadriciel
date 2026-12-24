import { useCallback, useEffect, useMemo, useRef } from "react";

import { useMvcController, WebStyleNormalizer } from "@voloux/ui/core";

import { MeasuredViewController } from "../controllers/measured_view_controller.js";

import type { CSSProperties, ReactElement } from "react";

import type { MeasuredViewProps } from "../types/measured_view_props.js";

export function MeasuredView(props: MeasuredViewProps): ReactElement {
  const { ref, style, id, testId, measureKey, onMeasure, children } = props;
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const onMeasureRef = useRef(onMeasure);
  const hasOnMeasure = onMeasure !== undefined;
  const [, controller] = useMvcController(() => new MeasuredViewController());

  useEffect(() => {
    onMeasureRef.current = onMeasure;
  }, [onMeasure]);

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
    if (node === null || !hasOnMeasure) {
      return undefined;
    }

    const report = (): void => {
      const rect = node.getBoundingClientRect();
      controller.recordMeasurement(
        { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        onMeasureRef.current,
      );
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

    return (): void => {
      if (rafId !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(rafId);
      }
      observer?.disconnect();
      if (hasWindow) {
        window.removeEventListener("scroll", scheduleMeasure, true);
        window.removeEventListener("resize", scheduleMeasure);
      }
    };
  }, [controller, hasOnMeasure]);

  useEffect(() => {
    const node = nodeRef.current;
    if (node === null || !hasOnMeasure || measureKey === undefined) {
      return;
    }
    const rect = node.getBoundingClientRect();
    controller.recordMeasurement(
      { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      onMeasureRef.current,
    );
  }, [controller, hasOnMeasure, measureKey]);

  const cssStyle = useMemo<CSSProperties | undefined>(
    () => (style === undefined ? undefined : WebStyleNormalizer.normalize(style)),
    [style],
  );

  return (
    <div data-testid={testId} id={id} ref={assignRef} style={cssStyle}>
      {children}
    </div>
  );
}
