import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MeasuredView,
  MediaPrimitive,
  PressablePrimitive,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { formatColorWithAlpha, parseColorToOklch } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { usePinchPanZoom } from "../../../hooks/use-pinch-pan-zoom.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { clampCropZoom } from "../utils/clamp-crop-zoom.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ImageCropValue } from "../types/image-crop-value.js";
import type { ImageCropperProps } from "../types/image-cropper-props.js";

const DEFAULT_MIN_ZOOM = 1;
const DEFAULT_MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;
const STRAIGHTEN_STEP = 5;
const MIN_STRAIGHTEN = -45;
const MAX_STRAIGHTEN = 45;
const CROP_INSET = 12;
const MIN_CROP_DIM = 64;
const KEYBOARD_PAN_STEP = 12;
const KEYBOARD_RESIZE_STEP = 8;
const FALLBACK_STAGE_WIDTH = 280;

type CropCorner = "nw" | "ne" | "sw" | "se";

const DEFAULT_CROP_INSETS = {
  top: CROP_INSET,
  right: CROP_INSET,
  bottom: CROP_INSET,
  left: CROP_INSET,
} as const;

const CROP_CORNERS: ReadonlyArray<{
  readonly corner: CropCorner;
  readonly label: string;
  readonly cursor: "nwse-resize" | "nesw-resize";
}> = [
  { corner: "nw", label: "Resize crop top-left corner", cursor: "nwse-resize" },
  { corner: "ne", label: "Resize crop top-right corner", cursor: "nesw-resize" },
  { corner: "sw", label: "Resize crop bottom-left corner", cursor: "nesw-resize" },
  { corner: "se", label: "Resize crop bottom-right corner", cursor: "nwse-resize" },
];

interface StageSize {
  readonly width: number;
  readonly height: number;
}

interface CropInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

interface CornerResizeEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly stopPropagation?: (() => void) | undefined;
  readonly currentTarget?: unknown;
}

interface CropperKeyEvent {
  readonly key: string;
  readonly shiftKey?: boolean | undefined;
  readonly ctrlKey?: boolean | undefined;
  readonly metaKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation?: (() => void) | undefined;
}

interface CropperFocusEvent {
  readonly target?: unknown;
  readonly currentTarget?: unknown;
}

interface CornerResizeSession {
  readonly corner: CropCorner;
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly startInsets: CropInsets;
  atBoundary: boolean;
}

export function ImageCropper(props: ImageCropperProps): ReactElement {
  const {
    src,
    alt,
    aspectRatio = 1,
    circularMask = false,
    zoom: controlledZoom,
    rotation: controlledRotation,
    straightenAngle: controlledStraighten,
    minZoom = DEFAULT_MIN_ZOOM,
    maxZoom = DEFAULT_MAX_ZOOM,
    onCropChange,
    ariaLabel,
    id,
    testId,
    style,
    ref,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const resizingEnabled = config.interaction.resizing.enabled;
  const showDimensionHud = config.interaction.resizing.showDimensionHud;
  const doubleClickReset = config.interaction.resizing.doubleClickReset;
  const cornerHitSize = Math.max(20, config.interaction.resizing.handleHitWidthPx);
  const resizeSnapPx = Math.max(0, config.interaction.resizing.snapToGridPx);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  const [uncontrolledZoom, setUncontrolledZoom] = useState<number>(
    clampCropZoom(controlledZoom ?? 1, minZoom, maxZoom),
  );
  const [uncontrolledRotation, setUncontrolledRotation] = useState<number>(controlledRotation ?? 0);
  const [uncontrolledStraighten, setUncontrolledStraighten] = useState<number>(
    controlledStraighten ?? 0,
  );
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [cropInsets, setCropInsets] = useState<CropInsets>(DEFAULT_CROP_INSETS);
  const [measuredStage, setMeasuredStage] = useState<StageSize | null>(null);
  const [viewportFocused, setViewportFocused] = useState<boolean>(false);
  const [isResizingFrame, setIsResizingFrame] = useState<boolean>(false);
  const [isManipulating, setIsManipulating] = useState<boolean>(false);
  const [hoveredControl, setHoveredControl] = useState<string | null>(null);
  const [focusedControl, setFocusedControl] = useState<string | null>(null);

  const cornerSessionRef = useRef<CornerResizeSession | null>(null);
  const manipulateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageSizeRef = useRef<StageSize | null>(null);

  const safeAspectRatio = Math.max(0.25, Number.isFinite(aspectRatio) ? aspectRatio : 1);
  // Pan limits, crop-frame limits and the dimension HUD are all in stage pixels, so they have to
  // follow the rendered stage (it is `width: 100%`), not a nominal size.
  const stageWidth = measuredStage?.width ?? FALLBACK_STAGE_WIDTH;
  const stageHeight =
    measuredStage?.height ?? Math.max(120, Math.round(FALLBACK_STAGE_WIDTH / safeAspectRatio));

  const activeZoom =
    controlledZoom !== undefined
      ? clampCropZoom(controlledZoom, minZoom, maxZoom)
      : uncontrolledZoom;
  const activeRotation = controlledRotation ?? uncontrolledRotation;
  const activeStraighten = controlledStraighten ?? uncontrolledStraighten;

  // Latest transform and frame, readable by handlers that fire more than once between renders
  // (a pinch reports zoom and pan back to back; a drag ends without a render in between).
  const liveRef = useRef({ zoom: activeZoom, offsetX, offsetY });
  const cropInsetsRef = useRef<CropInsets>(cropInsets);
  useEffect(() => {
    liveRef.current = { zoom: activeZoom, offsetX, offsetY };
    cropInsetsRef.current = cropInsets;
  });

  const handleStageMeasure = useCallback((rect: BoundingRect): void => {
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const next: StageSize = { width: Math.round(rect.width), height: Math.round(rect.height) };
    const prev = stageSizeRef.current;
    if (prev !== null && prev.width === next.width && prev.height === next.height) {
      return;
    }
    stageSizeRef.current = next;
    setMeasuredStage(next);
    if (prev !== null) {
      // Keep the frame's proportions when the stage itself is resized.
      const scaleX = next.width / prev.width;
      const scaleY = next.height / prev.height;
      setCropInsets((insets) => ({
        top: Math.round(CROP_INSET + (insets.top - CROP_INSET) * scaleY),
        right: Math.round(CROP_INSET + (insets.right - CROP_INSET) * scaleX),
        bottom: Math.round(CROP_INSET + (insets.bottom - CROP_INSET) * scaleY),
        left: Math.round(CROP_INSET + (insets.left - CROP_INSET) * scaleX),
      }));
    }
  }, []);

  const clampOffsets = useCallback(
    (rawX: number, rawY: number, zoomLevel: number): { readonly x: number; readonly y: number } => {
      const maxX = Math.max(0, Math.round(((zoomLevel - 1) * stageWidth) / 2));
      const maxY = Math.max(0, Math.round(((zoomLevel - 1) * stageHeight) / 2));
      return {
        x: Math.max(-maxX, Math.min(maxX, Math.round(rawX))),
        y: Math.max(-maxY, Math.min(maxY, Math.round(rawY))),
      };
    },
    [stageWidth, stageHeight],
  );

  const flashManipulating = useCallback((): void => {
    setIsManipulating(true);
    if (manipulateTimerRef.current !== null) {
      clearTimeout(manipulateTimerRef.current);
    }
    manipulateTimerRef.current = setTimeout(() => {
      manipulateTimerRef.current = null;
      if (cornerSessionRef.current === null) {
        setIsManipulating(false);
      }
    }, 600);
  }, []);

  useEffect(
    () => () => {
      if (manipulateTimerRef.current !== null) {
        clearTimeout(manipulateTimerRef.current);
        manipulateTimerRef.current = null;
      }
    },
    [],
  );

  const emitChange = useCallback(
    (next: Omit<ImageCropValue, "frame">, insets?: CropInsets): void => {
      if (onCropChange === undefined) {
        return;
      }
      const frameInsets = insets ?? cropInsetsRef.current;
      const toFraction = (value: number, total: number): number =>
        Math.round((value / Math.max(1, total)) * 10_000) / 10_000;
      onCropChange({
        ...next,
        frame: {
          x: toFraction(frameInsets.left, stageWidth),
          y: toFraction(frameInsets.top, stageHeight),
          width: toFraction(stageWidth - frameInsets.left - frameInsets.right, stageWidth),
          height: toFraction(stageHeight - frameInsets.top - frameInsets.bottom, stageHeight),
        },
      });
    },
    [onCropChange, stageWidth, stageHeight],
  );

  const applyZoom = useCallback(
    (rawZoom: number): void => {
      const nextZoom = clampCropZoom(rawZoom, minZoom, maxZoom);
      if (controlledZoom === undefined) {
        setUncontrolledZoom(nextZoom);
      }
      const clamped = clampOffsets(liveRef.current.offsetX, liveRef.current.offsetY, nextZoom);
      liveRef.current = { zoom: nextZoom, offsetX: clamped.x, offsetY: clamped.y };
      setOffsetX(clamped.x);
      setOffsetY(clamped.y);
      flashManipulating();
      emitChange({
        zoom: nextZoom,
        rotation: activeRotation,
        straightenAngle: activeStraighten,
        offsetX: clamped.x,
        offsetY: clamped.y,
      });
    },
    [
      minZoom,
      maxZoom,
      controlledZoom,
      clampOffsets,
      flashManipulating,
      emitChange,
      activeRotation,
      activeStraighten,
    ],
  );

  const handleZoomDelta = useCallback(
    (delta: number): void => {
      const target = activeZoom + delta;
      if (target <= minZoom || target >= maxZoom) {
        tactile.trigger("boundary");
      } else {
        tactile.trigger("selection");
      }
      applyZoom(target);
    },
    [activeZoom, minZoom, maxZoom, tactile, applyZoom],
  );

  const handleRotate90 = useCallback((): void => {
    const nextRotation = (activeRotation + 90) % 360;
    if (controlledRotation === undefined) {
      setUncontrolledRotation(nextRotation);
    }
    tactile.trigger("snap");
    flashManipulating();
    emitChange({
      zoom: activeZoom,
      rotation: nextRotation,
      straightenAngle: activeStraighten,
      offsetX,
      offsetY,
    });
  }, [
    activeRotation,
    controlledRotation,
    tactile,
    flashManipulating,
    emitChange,
    activeZoom,
    activeStraighten,
    offsetX,
    offsetY,
  ]);

  const handleStraightenDelta = useCallback(
    (delta: number): void => {
      const nextStraighten = Math.max(
        MIN_STRAIGHTEN,
        Math.min(MAX_STRAIGHTEN, activeStraighten + delta),
      );
      if (controlledStraighten === undefined) {
        setUncontrolledStraighten(nextStraighten);
      }
      if (nextStraighten === 0) {
        tactile.trigger("snap");
      } else if (nextStraighten <= MIN_STRAIGHTEN || nextStraighten >= MAX_STRAIGHTEN) {
        tactile.trigger("boundary");
      } else {
        tactile.trigger("selection");
      }
      flashManipulating();
      emitChange({
        zoom: activeZoom,
        rotation: activeRotation,
        straightenAngle: nextStraighten,
        offsetX,
        offsetY,
      });
    },
    [
      activeStraighten,
      controlledStraighten,
      tactile,
      flashManipulating,
      emitChange,
      activeZoom,
      activeRotation,
      offsetX,
      offsetY,
    ],
  );

  const handleReset = useCallback((): void => {
    if (manipulateTimerRef.current !== null) {
      clearTimeout(manipulateTimerRef.current);
      manipulateTimerRef.current = null;
    }
    // Back to the starting zoom (1, within bounds), which is not `minZoom` when that is below 1.
    const resetZoom = clampCropZoom(1, minZoom, maxZoom);
    if (controlledZoom === undefined) {
      setUncontrolledZoom(resetZoom);
    }
    if (controlledRotation === undefined) {
      setUncontrolledRotation(0);
    }
    if (controlledStraighten === undefined) {
      setUncontrolledStraighten(0);
    }
    setOffsetX(0);
    setOffsetY(0);
    setCropInsets(DEFAULT_CROP_INSETS);
    cropInsetsRef.current = DEFAULT_CROP_INSETS;
    setIsManipulating(false);
    tactile.trigger("snap");
    emitChange(
      { zoom: resetZoom, rotation: 0, straightenAngle: 0, offsetX: 0, offsetY: 0 },
      DEFAULT_CROP_INSETS,
    );
  }, [
    controlledZoom,
    controlledRotation,
    controlledStraighten,
    minZoom,
    maxZoom,
    tactile,
    emitChange,
  ]);

  const handlePanChange = useCallback(
    (nextX: number, nextY: number): void => {
      // The zoom may have changed earlier in this same event (pinch); use it, not the render's.
      const liveZoom = liveRef.current.zoom;
      const clamped = clampOffsets(nextX, nextY, liveZoom);
      liveRef.current = { zoom: liveZoom, offsetX: clamped.x, offsetY: clamped.y };
      setOffsetX(clamped.x);
      setOffsetY(clamped.y);
      emitChange({
        zoom: liveZoom,
        rotation: activeRotation,
        straightenAngle: activeStraighten,
        offsetX: clamped.x,
        offsetY: clamped.y,
      });
    },
    [clampOffsets, activeRotation, activeStraighten, emitChange],
  );

  const handleDoubleTapViewport = useCallback((): void => {
    const shouldReset = activeZoom > minZoom + 0.01;
    const nextZoom = shouldReset ? minZoom : clampCropZoom(Math.min(maxZoom, 2), minZoom, maxZoom);
    if (controlledZoom === undefined) {
      setUncontrolledZoom(nextZoom);
    }
    const nextX = shouldReset ? 0 : offsetX;
    const nextY = shouldReset ? 0 : offsetY;
    const clamped = clampOffsets(nextX, nextY, nextZoom);
    setOffsetX(clamped.x);
    setOffsetY(clamped.y);
    flashManipulating();
    emitChange({
      zoom: nextZoom,
      rotation: activeRotation,
      straightenAngle: activeStraighten,
      offsetX: clamped.x,
      offsetY: clamped.y,
    });
  }, [
    activeZoom,
    minZoom,
    maxZoom,
    controlledZoom,
    offsetX,
    offsetY,
    clampOffsets,
    flashManipulating,
    emitChange,
    activeRotation,
    activeStraighten,
  ]);

  const pinchPan = usePinchPanZoom({
    zoom: activeZoom,
    minZoom,
    maxZoom,
    panX: offsetX,
    panY: offsetY,
    onZoomChange: applyZoom,
    onPanChange: handlePanChange,
    onDoubleTap: handleDoubleTapViewport,
  });

  const handleViewportKeyDown = useCallback(
    (event: CropperKeyEvent): void => {
      // Ctrl/Cmd with +, - or 0 belongs to the browser's own page zoom.
      if (event.ctrlKey === true || event.metaKey === true || event.altKey === true) {
        return;
      }
      const step = event.shiftKey === true ? KEYBOARD_PAN_STEP * 2 : KEYBOARD_PAN_STEP;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        tactile.trigger("selection");
        flashManipulating();
        handlePanChange(offsetX - step, offsetY);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        tactile.trigger("selection");
        flashManipulating();
        handlePanChange(offsetX + step, offsetY);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        tactile.trigger("selection");
        flashManipulating();
        handlePanChange(offsetX, offsetY - step);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        tactile.trigger("selection");
        flashManipulating();
        handlePanChange(offsetX, offsetY + step);
        return;
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        handleZoomDelta(ZOOM_STEP);
        return;
      }
      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        handleZoomDelta(-ZOOM_STEP);
        return;
      }
      if (event.key === "0") {
        event.preventDefault();
        handleReset();
      }
    },
    [flashManipulating, handlePanChange, handleReset, handleZoomDelta, offsetX, offsetY, tactile],
  );

  const handleCornerPointerDown = useCallback(
    (corner: CropCorner, event: CornerResizeEvent): void => {
      if (!resizingEnabled) {
        return;
      }
      event.stopPropagation?.();
      safeSetPointerCapture(event.currentTarget, event.pointerId ?? 0);
      cornerSessionRef.current = {
        corner,
        pointerId: event.pointerId ?? 0,
        startX: event.clientX,
        startY: event.clientY,
        startInsets: cropInsets,
        atBoundary: false,
      };
      setIsResizingFrame(true);
      setIsManipulating(true);
      tactile.trigger("dragStart");
    },
    [cropInsets, resizingEnabled, tactile],
  );

  // Aspect-locked resize of the frame from one corner; `widthDelta` is the requested change in
  // frame width (positive grows), the opposite corner stays put.
  const resizeCropFrame = useCallback(
    (
      corner: CropCorner,
      startInsets: CropInsets,
      widthDelta: number,
    ): { readonly insets: CropInsets; readonly hitBoundary: boolean } => {
      const anchoredRight = corner === "nw" || corner === "sw";
      const anchoredBottom = corner === "nw" || corner === "ne";
      const startW = Math.max(MIN_CROP_DIM, stageWidth - startInsets.left - startInsets.right);
      const maxAvailableW = anchoredRight
        ? stageWidth - startInsets.right - CROP_INSET
        : stageWidth - startInsets.left - CROP_INSET;
      const maxAvailableH = anchoredBottom
        ? stageHeight - startInsets.bottom - CROP_INSET
        : stageHeight - startInsets.top - CROP_INSET;
      const maxW = Math.max(MIN_CROP_DIM, Math.min(maxAvailableW, maxAvailableH * safeAspectRatio));

      let rawW = startW + widthDelta;
      if (resizeSnapPx > 0) {
        rawW = Math.round(rawW / resizeSnapPx) * resizeSnapPx;
      }
      const clampedW = Math.max(MIN_CROP_DIM, Math.min(maxW, Math.round(rawW)));
      const clampedH = Math.max(
        Math.round(MIN_CROP_DIM / safeAspectRatio),
        Math.round(clampedW / safeAspectRatio),
      );

      return {
        insets: {
          left: anchoredRight
            ? Math.max(CROP_INSET, stageWidth - startInsets.right - clampedW)
            : startInsets.left,
          right: anchoredRight
            ? startInsets.right
            : Math.max(CROP_INSET, stageWidth - startInsets.left - clampedW),
          top: anchoredBottom
            ? Math.max(CROP_INSET, stageHeight - startInsets.bottom - clampedH)
            : startInsets.top,
          bottom: anchoredBottom
            ? startInsets.bottom
            : Math.max(CROP_INSET, stageHeight - startInsets.top - clampedH),
        },
        hitBoundary: rawW <= MIN_CROP_DIM || rawW >= maxW,
      };
    },
    [resizeSnapPx, safeAspectRatio, stageHeight, stageWidth],
  );

  const emitFrameChange = useCallback(
    (insets: CropInsets): void => {
      emitChange(
        {
          zoom: liveRef.current.zoom,
          rotation: activeRotation,
          straightenAngle: activeStraighten,
          offsetX: liveRef.current.offsetX,
          offsetY: liveRef.current.offsetY,
        },
        insets,
      );
    },
    [activeRotation, activeStraighten, emitChange],
  );

  const handleCornerPointerMove = useCallback(
    (event: CornerResizeEvent): void => {
      const session = cornerSessionRef.current;
      if (!resizingEnabled || session === null || session.pointerId !== (event.pointerId ?? 0)) {
        return;
      }
      event.stopPropagation?.();
      const dx = event.clientX - session.startX;
      const dy = event.clientY - session.startY;
      const { corner, startInsets } = session;

      const widthDelta = corner === "nw" || corner === "sw" ? -dx : dx;
      const heightDelta = corner === "nw" || corner === "ne" ? -dy : dy;
      const projectedDelta =
        Math.abs(widthDelta) >= Math.abs(heightDelta * safeAspectRatio)
          ? widthDelta
          : heightDelta * safeAspectRatio;

      const result = resizeCropFrame(corner, startInsets, projectedDelta);
      if (result.hitBoundary && !session.atBoundary) {
        session.atBoundary = true;
        tactile.trigger("boundary");
      } else if (!result.hitBoundary) {
        session.atBoundary = false;
      }

      cropInsetsRef.current = result.insets;
      setCropInsets(result.insets);
    },
    [resizeCropFrame, resizingEnabled, safeAspectRatio, tactile],
  );

  const handleCornerPointerEnd = useCallback(
    (event: CornerResizeEvent): void => {
      const session = cornerSessionRef.current;
      if (session === null || session.pointerId !== (event.pointerId ?? 0)) {
        return;
      }
      event.stopPropagation?.();
      safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
      cornerSessionRef.current = null;
      setIsResizingFrame(false);
      setIsManipulating(false);
      // The frame is part of the crop; report where the drag left it.
      emitFrameChange(cropInsetsRef.current);
    },
    [emitFrameChange],
  );

  const handleCornerDoubleClick = useCallback((): void => {
    if (!resizingEnabled || !doubleClickReset) {
      return;
    }
    cropInsetsRef.current = DEFAULT_CROP_INSETS;
    setCropInsets(DEFAULT_CROP_INSETS);
    tactile.trigger("snap");
    emitFrameChange(DEFAULT_CROP_INSETS);
  }, [doubleClickReset, emitFrameChange, resizingEnabled, tactile]);

  const handleCornerKeyDown = useCallback(
    (corner: CropCorner, event: CropperKeyEvent): void => {
      if (!resizingEnabled) {
        return;
      }
      // An arrow that points away from the frame's centre grows it, the opposite one shrinks it.
      const growHorizontal = corner === "nw" || corner === "sw" ? "ArrowLeft" : "ArrowRight";
      const shrinkHorizontal = corner === "nw" || corner === "sw" ? "ArrowRight" : "ArrowLeft";
      const growVertical = corner === "nw" || corner === "ne" ? "ArrowUp" : "ArrowDown";
      const shrinkVertical = corner === "nw" || corner === "ne" ? "ArrowDown" : "ArrowUp";
      const grows = event.key === growHorizontal || event.key === growVertical;
      const shrinks = event.key === shrinkHorizontal || event.key === shrinkVertical;
      if (!grows && !shrinks) {
        return;
      }
      const direction = grows ? 1 : -1;
      event.preventDefault();
      // Keep the arrow from also panning the image through the viewport's own key handler.
      event.stopPropagation?.();
      const baseStep = resizeSnapPx > 0 ? resizeSnapPx : KEYBOARD_RESIZE_STEP;
      const step = event.shiftKey === true ? baseStep * 3 : baseStep;
      const result = resizeCropFrame(corner, cropInsetsRef.current, direction * step);
      tactile.trigger(result.hitBoundary ? "boundary" : "selection");
      cropInsetsRef.current = result.insets;
      setCropInsets(result.insets);
      flashManipulating();
      emitFrameChange(result.insets);
    },
    [emitFrameChange, flashManipulating, resizeCropFrame, resizeSnapPx, resizingEnabled, tactile],
  );

  const handleViewportFocus = useCallback(
    (event?: CropperFocusEvent): void => {
      // Focus events bubble from the corner handles; only ring the viewport for its own focus.
      if (event === undefined || event.target === event.currentTarget) {
        setViewportFocused(shouldShowFocusRing());
      }
    },
    [shouldShowFocusRing],
  );

  const focusControl = useCallback(
    (controlId: string): void => {
      setFocusedControl(shouldShowFocusRing() ? controlId : null);
    },
    [shouldShowFocusRing],
  );

  const isDragging = pinchPan.isPanning || pinchPan.isPinching;
  const isActiveManipulation = isManipulating || isDragging || isResizingFrame;
  const cropWidthPx = Math.max(MIN_CROP_DIM, stageWidth - cropInsets.left - cropInsets.right);
  const cropHeightPx = Math.max(
    Math.round(MIN_CROP_DIM / safeAspectRatio),
    stageHeight - cropInsets.top - cropInsets.bottom,
  );

  const totalAngle = activeRotation + activeStraighten;

  const ruleOfThirdsPaths = useMemo(() => {
    const gridStroke = formatColorWithAlpha(
      parseColorToOklch(schemeTokens.ramps.neutral.step1),
      0.72,
    );
    return [
      { d: "M 33.33 0 L 33.33 100", stroke: gridStroke, strokeWidth: 0.75 },
      { d: "M 66.67 0 L 66.67 100", stroke: gridStroke, strokeWidth: 0.75 },
      { d: "M 0 33.33 L 100 33.33", stroke: gridStroke, strokeWidth: 0.75 },
      { d: "M 0 66.67 L 100 66.67", stroke: gridStroke, strokeWidth: 0.75 },
    ] as const;
  }, [schemeTokens.ramps.neutral.step1]);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["3"] ?? 12,
      width: "100%",
      boxSizing: "border-box",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [tokens.spacing, style]);

  const getControlButtonStyle = (controlId: string, disabled?: boolean): PrimitiveStyle => ({
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 32,
    height: 32,
    paddingInline: tokens.spacing["2"] ?? 8,
    borderRadius: tokens.radii.sm,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor:
      hoveredControl === controlId && disabled !== true
        ? schemeTokens.borderStrong
        : schemeTokens.borderSubtle,
    backgroundColor:
      hoveredControl === controlId && disabled !== true
        ? schemeTokens.ramps.neutral.step3
        : schemeTokens.canvas,
    color: schemeTokens.foreground,
    opacity: disabled === true ? 0.45 : 1,
    cursor: disabled === true ? "not-allowed" : "pointer",
    outline: "none",
    boxShadow: focusedControl === controlId ? focusRingShadow : undefined,
    transition: reducedMotion
      ? undefined
      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
  });

  // Brackets and HUD sit on the dimmed photo, so they are light-on-dark in both schemes.
  const handleBracketColor = tokens.dark.foreground;

  return (
    <Box
      ariaLabel={ariaLabel ?? `Crop image: ${alt}`}
      id={id}
      ref={ref}
      role="region"
      style={rootStyle}
      testId={testId}
    >
      <SurfaceFrame
        radius={tokens.radii.md}
        style={{
          position: "relative",
          width: "100%",
          aspectRatio: String(safeAspectRatio),
          minHeight: 160,
          overflow: "hidden",
          // A stacking context keeps the HUD and focus-ring z-indexes inside the stage.
          zIndex: 0,
        }}
        tier="recessed"
      >
        <MeasuredView
          onMeasure={handleStageMeasure}
          style={{ width: "100%", height: "100%" }}
          testId={testId !== undefined ? `${testId}-stage` : undefined}
        >
          <Box
            ariaLabel="Image position. Arrow keys pan, plus and minus zoom, 0 resets."
            onBlur={() => {
              setViewportFocused(false);
            }}
            onFocus={handleViewportFocus}
            onKeyDown={handleViewportKeyDown}
            onLostPointerCapture={pinchPan.handlers.onLostPointerCapture}
            onPointerCancel={pinchPan.handlers.onPointerCancel}
            onPointerDown={pinchPan.handlers.onPointerDown}
            onPointerMove={pinchPan.handlers.onPointerMove}
            onPointerUp={pinchPan.handlers.onPointerUp}
            onWheel={pinchPan.handlers.onWheel}
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              cursor: isActiveManipulation ? "grabbing" : "grab",
              userSelect: "none",
              touchAction: "none",
              outline: "none",
            }}
            role="application"
            tabIndex={0}
            testId={testId !== undefined ? `${testId}-viewport` : undefined}
          >
            <Box
              style={{
                width: "100%",
                height: "100%",
                transform: `translate(${String(offsetX)}px, ${String(offsetY)}px) scale(${String(activeZoom)}) rotate(${String(totalAngle)}deg)`,
                transformOrigin: "center center",
                transition:
                  !isDragging && !reducedMotion
                    ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                    : undefined,
              }}
              testId={testId !== undefined ? `${testId}-transform` : undefined}
            >
              <MediaPrimitive
                alt={alt}
                height="100%"
                objectFit="cover"
                src={src}
                style={{ width: "100%", height: "100%", display: "block", pointerEvents: "none" }}
                testId={testId !== undefined ? `${testId}-image` : undefined}
                width="100%"
              />
            </Box>

            <Box
              style={{
                position: "absolute",
                top: cropInsets.top,
                right: cropInsets.right,
                bottom: cropInsets.bottom,
                left: cropInsets.left,
                pointerEvents: "none",
                borderRadius: circularMask ? tokens.radii.full : tokens.radii.md,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderStrong,
                boxShadow: `0 0 0 9999px ${schemeTokens.scrim}`,
                boxSizing: "border-box",
              }}
              testId={testId !== undefined ? `${testId}-mask` : undefined}
            >
              {circularMask
                ? null
                : CROP_CORNERS.map(({ corner, label, cursor }) => {
                    const isTop = corner === "nw" || corner === "ne";
                    const isLeft = corner === "nw" || corner === "sw";
                    const handleId = `handle-${corner}`;
                    return (
                      <Box
                        ariaLabel={label}
                        ariaValueMax={Math.max(MIN_CROP_DIM, stageWidth - CROP_INSET * 2)}
                        ariaValueMin={MIN_CROP_DIM}
                        ariaValueNow={cropWidthPx}
                        ariaValueText={`${String(cropWidthPx)} by ${String(cropHeightPx)} pixels`}
                        key={corner}
                        onBlur={() => {
                          setFocusedControl(null);
                        }}
                        onDoubleClick={handleCornerDoubleClick}
                        onFocus={() => {
                          focusControl(handleId);
                        }}
                        onKeyDown={(event) => {
                          handleCornerKeyDown(corner, event);
                        }}
                        onLostPointerCapture={handleCornerPointerEnd}
                        onPointerCancel={handleCornerPointerEnd}
                        onPointerDown={(event) => {
                          handleCornerPointerDown(corner, event);
                        }}
                        onPointerMove={handleCornerPointerMove}
                        onPointerUp={handleCornerPointerEnd}
                        role="slider"
                        style={{
                          position: "absolute",
                          top: isTop ? -4 : undefined,
                          bottom: isTop ? undefined : -4,
                          left: isLeft ? -4 : undefined,
                          right: isLeft ? undefined : -4,
                          width: cornerHitSize,
                          height: cornerHitSize,
                          pointerEvents: resizingEnabled ? "auto" : "none",
                          cursor: resizingEnabled ? cursor : "default",
                          touchAction: "none",
                          borderRadius: tokens.radii.sm,
                          outline: "none",
                          boxShadow: focusedControl === handleId ? focusRingShadow : undefined,
                        }}
                        tabIndex={resizingEnabled ? 0 : undefined}
                        testId={testId !== undefined ? `${testId}-handle-${corner}` : undefined}
                      >
                        <Box
                          ariaHidden
                          style={{
                            position: "absolute",
                            top: isTop ? 3 : undefined,
                            bottom: isTop ? undefined : 3,
                            left: isLeft ? 3 : undefined,
                            right: isLeft ? undefined : 3,
                            width: 14,
                            height: 14,
                            borderStyle: "solid",
                            borderColor: handleBracketColor,
                            borderTopWidth: isTop ? 2 : 0,
                            borderBottomWidth: isTop ? 0 : 2,
                            borderLeftWidth: isLeft ? 2 : 0,
                            borderRightWidth: isLeft ? 0 : 2,
                            borderTopLeftRadius: corner === "nw" ? tokens.radii.sm : undefined,
                            borderTopRightRadius: corner === "ne" ? tokens.radii.sm : undefined,
                            borderBottomLeftRadius: corner === "sw" ? tokens.radii.sm : undefined,
                            borderBottomRightRadius: corner === "se" ? tokens.radii.sm : undefined,
                          }}
                        />
                      </Box>
                    );
                  })}
            </Box>

            {isResizingFrame && showDimensionHud ? (
              <Box
                ariaLive="polite"
                role="status"
                style={{
                  position: "absolute",
                  top: 8,
                  left: "50%",
                  transform: "translateX(-50%)",
                  paddingInline: 8,
                  paddingBlock: 3,
                  borderRadius: tokens.radii.sm,
                  backgroundColor: tokens.dark.scrim,
                  pointerEvents: "none",
                  zIndex: 5,
                }}
                testId={testId !== undefined ? `${testId}-dimension-hud` : undefined}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.mono.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    fontVariantNumeric: "tabular-nums",
                    color: handleBracketColor,
                  }}
                >
                  {`${String(cropWidthPx)} × ${String(cropHeightPx)}`}
                </TextPrimitive>
              </Box>
            ) : null}

            {isActiveManipulation ? (
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  top: cropInsets.top,
                  right: cropInsets.right,
                  bottom: cropInsets.bottom,
                  left: cropInsets.left,
                  pointerEvents: "none",
                  animation: reducedMotion
                    ? undefined
                    : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-enter)",
                  transition: reducedMotion
                    ? undefined
                    : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={testId !== undefined ? `${testId}-grid` : undefined}
              >
                <VectorCanvas
                  ariaHidden
                  height={stageHeight}
                  paths={ruleOfThirdsPaths}
                  style={{ width: "100%", height: "100%", display: "block" }}
                  viewBox="0 0 100 100"
                  width={stageWidth}
                />
              </Box>
            ) : null}

            {viewportFocused ? (
              // The viewport fills an overflow-hidden frame, which clips any outline drawn around
              // it; draw the ring inside the edge instead, above the image and the scrim.
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  inset: 0,
                  pointerEvents: "none",
                  borderRadius: tokens.radii.md,
                  boxShadow: `inset 0 0 0 ${String(Math.max(1, config.interaction.focusRing.width))}px ${schemeTokens.focusRing}`,
                  zIndex: 6,
                }}
                testId={testId !== undefined ? `${testId}-focus-ring` : undefined}
              />
            ) : null}
          </Box>
        </MeasuredView>
      </SurfaceFrame>

      <SurfaceFrame
        radius={tokens.radii.md}
        style={{
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: tokens.spacing["2"] ?? 8,
          padding: tokens.spacing["2"] ?? 8,
        }}
        tier="raised"
      >
        <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 6 }}>
          <PressablePrimitive
            ariaDisabled={activeZoom <= minZoom}
            ariaLabel="Zoom out"
            onBlur={() => {
              setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("zoom-out");
            }}
            onHoverIn={() => {
              setHoveredControl("zoom-out");
            }}
            onHoverOut={() => {
              setHoveredControl(null);
            }}
            onPress={() => {
              handleZoomDelta(-ZOOM_STEP);
            }}
            style={getControlButtonStyle("zoom-out", activeZoom <= minZoom)}
            testId={testId !== undefined ? `${testId}-zoom-out` : undefined}
            type="button"
          >
            <Icon color={schemeTokens.foreground} name="dash-lg" size={14} />
          </PressablePrimitive>

          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.mono.join(", "),
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
              fontVariantNumeric: "tabular-nums",
              color: schemeTokens.foreground,
              minWidth: 40,
              textAlign: "center",
            }}
            testId={testId !== undefined ? `${testId}-zoom-value` : undefined}
          >
            {`${String(Math.round(activeZoom * 100))}%`}
          </TextPrimitive>

          <PressablePrimitive
            ariaDisabled={activeZoom >= maxZoom}
            ariaLabel="Zoom in"
            onBlur={() => {
              setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("zoom-in");
            }}
            onHoverIn={() => {
              setHoveredControl("zoom-in");
            }}
            onHoverOut={() => {
              setHoveredControl(null);
            }}
            onPress={() => {
              handleZoomDelta(ZOOM_STEP);
            }}
            style={getControlButtonStyle("zoom-in", activeZoom >= maxZoom)}
            testId={testId !== undefined ? `${testId}-zoom-in` : undefined}
            type="button"
          >
            <Icon color={schemeTokens.foreground} name="plus-lg" size={14} />
          </PressablePrimitive>
        </Box>

        <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 6 }}>
          <PressablePrimitive
            ariaLabel="Rotate 90 degrees"
            onBlur={() => {
              setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("rotate");
            }}
            onHoverIn={() => {
              setHoveredControl("rotate");
            }}
            onHoverOut={() => {
              setHoveredControl(null);
            }}
            onPress={handleRotate90}
            style={getControlButtonStyle("rotate")}
            testId={testId !== undefined ? `${testId}-rotate` : undefined}
            type="button"
          >
            <Icon color={schemeTokens.foreground} name="arrow-clockwise" size={14} />
          </PressablePrimitive>

          <PressablePrimitive
            ariaLabel="Straighten counter-clockwise"
            onBlur={() => {
              setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("straighten-left");
            }}
            onHoverIn={() => {
              setHoveredControl("straighten-left");
            }}
            onHoverOut={() => {
              setHoveredControl(null);
            }}
            onPress={() => {
              handleStraightenDelta(-STRAIGHTEN_STEP);
            }}
            style={getControlButtonStyle("straighten-left")}
            testId={testId !== undefined ? `${testId}-straighten-left` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.mono.join(", "),
                fontSize: tokens.typography.xs.fontSize,
                fontVariantNumeric: "tabular-nums",
                color: schemeTokens.foreground,
              }}
            >
              -5°
            </TextPrimitive>
          </PressablePrimitive>

          <PressablePrimitive
            ariaLabel="Straighten clockwise"
            onBlur={() => {
              setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("straighten-right");
            }}
            onHoverIn={() => {
              setHoveredControl("straighten-right");
            }}
            onHoverOut={() => {
              setHoveredControl(null);
            }}
            onPress={() => {
              handleStraightenDelta(STRAIGHTEN_STEP);
            }}
            style={getControlButtonStyle("straighten-right")}
            testId={testId !== undefined ? `${testId}-straighten-right` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.mono.join(", "),
                fontSize: tokens.typography.xs.fontSize,
                fontVariantNumeric: "tabular-nums",
                color: schemeTokens.foreground,
              }}
            >
              +5°
            </TextPrimitive>
          </PressablePrimitive>

          <PressablePrimitive
            ariaLabel="Reset crop"
            onBlur={() => {
              setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("reset");
            }}
            onHoverIn={() => {
              setHoveredControl("reset");
            }}
            onHoverOut={() => {
              setHoveredControl(null);
            }}
            onPress={handleReset}
            style={getControlButtonStyle("reset")}
            testId={testId !== undefined ? `${testId}-reset` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.xs.fontSize,
                color: schemeTokens.foregroundMuted,
              }}
            >
              Reset
            </TextPrimitive>
          </PressablePrimitive>
        </Box>
      </SurfaceFrame>
    </Box>
  );
}
