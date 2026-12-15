import { useMemo } from "react";

import type { CSSProperties, ReactElement } from "react";

import type { MediaPrimitiveProps } from "../types/media-primitive-props.js";

export function MediaPrimitive(props: MediaPrimitiveProps): ReactElement {
  const {
    src,
    alt,
    width,
    height,
    objectFit,
    loading,
    decorative,
    testId,
    style,
    onLoad,
    onError,
  } = props;

  const computedStyle: CSSProperties = useMemo(() => {
    const base: CSSProperties = {};
    if (width !== undefined) {
      base.width = width;
    }
    if (height !== undefined) {
      base.height = height;
    }
    if (objectFit !== undefined) {
      base.objectFit = objectFit;
    }
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [width, height, objectFit, style]);

  return (
    <img
      alt={decorative === true ? "" : alt}
      aria-hidden={decorative === true ? true : undefined}
      data-testid={testId}
      loading={loading}
      onError={onError}
      onLoad={onLoad}
      src={src}
      style={computedStyle}
    />
  );
}
