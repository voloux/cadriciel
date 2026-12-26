import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";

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

  const imageRef = useRef<HTMLImageElement | null>(null);
  const latestRef = useRef({ onError, onLoad, src });
  const settledSrcRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    latestRef.current = { onError, onLoad, src };
  }, [onError, onLoad, src]);

  const settle = useCallback((isLoaded: boolean): void => {
    const image = imageRef.current;
    const latest = latestRef.current;
    if (image === null || settledSrcRef.current === latest.src) {
      return;
    }
    settledSrcRef.current = latest.src;
    if (isLoaded) {
      latest.onLoad?.(
        MediaPrimitiveController.readNaturalSize({
          width: image.naturalWidth,
          height: image.naturalHeight,
        }),
      );
    } else {
      latest.onError?.();
    }
  }, []);

  // A picture in a page from the server can arrive, or fail, before React listens to its events.
  useEffect(() => {
    if (imageRef.current !== null) {
      void MediaPrimitiveController.reportEarlyResult(imageRef.current, settle);
    }
  }, [settle]);

  return (
    <img
      alt={decorative === true ? "" : alt}
      aria-hidden={decorative === true ? true : undefined}
      data-testid={testId}
      loading={loading}
      onError={() => {
        settle(false);
      }}
      onLoad={() => {
        settle(true);
      }}
      ref={imageRef}
      src={src}
      style={computedStyle}
    />
  );
}
