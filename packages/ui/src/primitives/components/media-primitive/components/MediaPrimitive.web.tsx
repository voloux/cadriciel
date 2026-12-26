import { useMemo } from "react";

import { MediaPrimitiveController } from "../controllers/media_primitive_controller.js";

import type { CSSProperties, ReactElement } from "react";

import type { MediaPrimitiveProps } from "../types/media_primitive_props.js";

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

  const computedStyle: CSSProperties = useMemo(
    () => MediaPrimitiveController.resolveWebStyle(width, height, objectFit, style),
    [width, height, objectFit, style],
  );

  return (
    <img
      alt={decorative === true ? "" : alt}
      aria-hidden={decorative === true ? true : undefined}
      data-testid={testId}
      loading={loading}
      onError={onError}
      onLoad={(event) => {
        onLoad?.(
          MediaPrimitiveController.readNaturalSize({
            width: event.currentTarget.naturalWidth,
            height: event.currentTarget.naturalHeight,
          }),
        );
      }}
      src={src}
      style={computedStyle}
    />
  );
}
