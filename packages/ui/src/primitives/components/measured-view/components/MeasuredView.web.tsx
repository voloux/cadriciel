import { useCallback, useLayoutEffect, useMemo, useRef } from "react";

import { useMvcController, WebStyleNormalizer } from "@voloux/ui/core";

import { MeasuredViewController } from "../controllers/measured_view_controller.js";

import type { CSSProperties, ReactElement } from "react";

import type { MeasuredViewProps } from "../types/measured_view_props.js";

export function MeasuredView(props: MeasuredViewProps): ReactElement {
  const { ref, style, id, testId, measureKey, onMeasure, children } = props;
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const onMeasureRef = useRef(onMeasure);
  const measuredKeyRef = useRef(measureKey);
  const hasOnMeasure = onMeasure !== undefined;
  const [, controller] = useMvcController(() => new MeasuredViewController());

  useLayoutEffect(() => {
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

  // Before the browser paints, so that a popup never shows in one place first and then jumps.
  useLayoutEffect(() => {
    const node = nodeRef.current;
    if (node === null || !hasOnMeasure) {
      return undefined;
    }
    return MeasuredViewController.watch(node, (rect) => {
      controller.recordMeasurement(rect, onMeasureRef.current);
    });
  }, [controller, hasOnMeasure]);

  useLayoutEffect(() => {
    const node = nodeRef.current;
    if (node !== null && measuredKeyRef.current !== measureKey) {
      measuredKeyRef.current = measureKey;
      controller.recordMeasurement(
        MeasuredViewController.readRect(node),
        onMeasureRef.current,
        true,
      );
    }
  }, [controller, measureKey]);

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
