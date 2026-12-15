import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MediaPrimitive,
  PressablePrimitive,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { formatColorWithAlpha, parseColorToOklch } from "@voloux/ui/tokens";

import { usePinchPanZoom } from "../../../hooks/use-pinch-pan-zoom.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { clampCropZoom } from "../utils/clamp-crop-zoom.js";

import type { ReactElement } from "react";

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

type CropCorner = "nw" | "ne" | "sw" | "se";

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
  readonly preventDefault: () => void;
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

  const [uncontrolledZoom, setUncontrolledZoom] = useState<number>(
    clampCropZoom(controlledZoom ?? 1, minZoom, maxZoom),
  );
  const [uncontrolledRotation, setUncontrolledRotation] = useState<number>(controlledRotation ?? 0);
  const [uncontrolledStraighten, setUncontrolledStraighten] = useState<number>(
    controlledStraighten ?? 0,
  );
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [cropInsets, setCropInsets] = useState<CropInsets>({
    top: CROP_INSET,
    right: CROP_INSET,
    bottom: CROP_INSET,
    left: CROP_INSET,
  });
  const [isResizingFrame, setIsResizingFrame] = useState<boolean>(false);
  const [isManipulating, setIsManipulating] = useState<boolean>(false);
  const [hoveredControl, setHoveredControl] = useState<string | null>(null);
  const [focusedControl, setFocusedControl] = useState<string | null>(null);

  const cornerSessionRef = useRef<CornerResizeSession | null>(null);
  const manipulateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safeAspectRatio = Math.max(0.25, aspectRatio);
  const stageWidth = 280;
  const stageHeight = Math.max(120, Math.round(stageWidth / safeAspectRatio));

  const activeZoom =
    controlledZoom !== undefined
      ? clampCropZoom(controlledZoom, minZoom, maxZoom)
      : uncontrolledZoom;
  const activeRotation = controlledRotation ?? uncontrolledRotation;
  const activeStraighten = controlledStraighten ?? uncontrolledStraighten;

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
    (next: ImageCropValue): void => {
      if (onCropChange !== undefined) {
        onCropChange(next);
      }
    },
    [onCropChange],
  );

  const applyZoom = useCallback(
    (rawZoom: number): void => {
      const nextZoom = clampCropZoom(rawZoom, minZoom, maxZoom);
      if (controlledZoom === undefined) {
        setUncontrolledZoom(nextZoom);
      }
      const clamped = clampOffsets(offsetX, offsetY, nextZoom);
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
      offsetX,
      offsetY,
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
    if (controlledZoom === undefined) {
      setUncontrolledZoom(minZoom);
    }
    if (controlledRotation === undefined) {
      setUncontrolledRotation(0);
    }
    if (controlledStraighten === undefined) {
      setUncontrolledStraighten(0);
    }
    setOffsetX(0);
    setOffsetY(0);
    setCropInsets({ top: CROP_INSET, right: CROP_INSET, bottom: CROP_INSET, left: CROP_INSET });
    setIsManipulating(false);
    tactile.trigger("snap");
    emitChange({ zoom: minZoom, rotation: 0, straightenAngle: 0, offsetX: 0, offsetY: 0 });
  }, [controlledZoom, controlledRotation, controlledStraighten, minZoom, tactile, emitChange]);

  const handlePanChange = useCallback(
    (nextX: number, nextY: number): void => {
      const clamped = clampOffsets(nextX, nextY, activeZoom);
      setOffsetX(clamped.x);
      setOffsetY(clamped.y);
      emitChange({
        zoom: activeZoom,
        rotation: activeRotation,
        straightenAngle: activeStraighten,
        offsetX: clamped.x,
        offsetY: clamped.y,
      });
    },
    [clampOffsets, activeZoom, activeRotation, activeStraighten, emitChange],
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

      const startW = Math.max(MIN_CROP_DIM, stageWidth - startInsets.left - startInsets.right);

      const widthDelta = corner === "nw" || corner === "sw" ? -dx : dx;
      const heightDelta = corner === "nw" || corner === "ne" ? -dy : dy;
      const projectedDelta =
        Math.abs(widthDelta) >= Math.abs(heightDelta * safeAspectRatio)
          ? widthDelta
          : heightDelta * safeAspectRatio;

      const maxAvailableW =
        corner === "nw" || corner === "sw"
          ? stageWidth - startInsets.right - CROP_INSET
          : stageWidth - startInsets.left - CROP_INSET;
      const maxAvailableH =
        corner === "nw" || corner === "ne"
          ? stageHeight - startInsets.bottom - CROP_INSET
          : stageHeight - startInsets.top - CROP_INSET;
      const maxW = Math.max(MIN_CROP_DIM, Math.min(maxAvailableW, maxAvailableH * safeAspectRatio));

      const rawW = startW + projectedDelta;
      const clampedW = Math.max(MIN_CROP_DIM, Math.min(maxW, Math.round(rawW)));
      const clampedH = Math.max(
        Math.round(MIN_CROP_DIM / safeAspectRatio),
        Math.round(clampedW / safeAspectRatio),
      );

      const hitBoundary = rawW <= MIN_CROP_DIM || rawW >= maxW;
      if (hitBoundary && !session.atBoundary) {
        session.atBoundary = true;
        tactile.trigger("boundary");
      } else if (!hitBoundary) {
        session.atBoundary = false;
      }

      const nextLeft =
        corner === "nw" || corner === "sw"
          ? Math.max(CROP_INSET, stageWidth - startInsets.right - clampedW)
          : startInsets.left;
      const nextRight =
        corner === "ne" || corner === "se"
          ? Math.max(CROP_INSET, stageWidth - startInsets.left - clampedW)
          : startInsets.right;
      const nextTop =
        corner === "nw" || corner === "ne"
          ? Math.max(CROP_INSET, stageHeight - startInsets.bottom - clampedH)
          : startInsets.top;
      const nextBottom =
        corner === "sw" || corner === "se"
          ? Math.max(CROP_INSET, stageHeight - startInsets.top - clampedH)
          : startInsets.bottom;

      setCropInsets({ top: nextTop, right: nextRight, bottom: nextBottom, left: nextLeft });
    },
    [resizingEnabled, safeAspectRatio, stageHeight, stageWidth, tactile],
  );

  const handleCornerPointerEnd = useCallback((event: CornerResizeEvent): void => {
    const session = cornerSessionRef.current;
    if (session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }
    event.stopPropagation?.();
    safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
    cornerSessionRef.current = null;
    setIsResizingFrame(false);
    setIsManipulating(false);
  }, []);

  const handleCornerDoubleClick = useCallback((): void => {
    if (!resizingEnabled || !doubleClickReset) {
      return;
    }
    setCropInsets({ top: CROP_INSET, right: CROP_INSET, bottom: CROP_INSET, left: CROP_INSET });
    tactile.trigger("snap");
  }, [doubleClickReset, resizingEnabled, tactile]);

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
    outline: focusedControl === controlId ? `2px solid ${schemeTokens.focusRing}` : "none",
    outlineOffset: 1,
    transition: reducedMotion
      ? undefined
      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
  });

  const handleBracketColor = "#FAFAFA";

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
          aspectRatio: String(Math.max(0.25, aspectRatio)),
          minHeight: 160,
          overflow: "hidden",
        }}
        tier="recessed"
      >
        <Box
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
          }}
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
            ariaHidden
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
            {!circularMask ? (
              <>
                <Box
                  ariaLabel="Resize crop top-left corner"
                  onDoubleClick={handleCornerDoubleClick}
                  onLostPointerCapture={handleCornerPointerEnd}
                  onPointerCancel={handleCornerPointerEnd}
                  onPointerDown={(event) => {
                    handleCornerPointerDown("nw", event);
                  }}
                  onPointerMove={handleCornerPointerMove}
                  onPointerUp={handleCornerPointerEnd}
                  role="slider"
                  style={{
                    position: "absolute",
                    top: -4,
                    left: -4,
                    width: cornerHitSize,
                    height: cornerHitSize,
                    pointerEvents: resizingEnabled ? "auto" : "none",
                    cursor: resizingEnabled ? "nwse-resize" : "default",
                    touchAction: "none",
                  }}
                  testId={testId !== undefined ? `${testId}-handle-nw` : undefined}
                >
                  <Box
                    ariaHidden
                    style={{
                      position: "absolute",
                      top: 3,
                      left: 3,
                      width: 14,
                      height: 14,
                      borderTopWidth: 2,
                      borderLeftWidth: 2,
                      borderStyle: "solid",
                      borderColor: handleBracketColor,
                      borderRightWidth: 0,
                      borderBottomWidth: 0,
                      borderTopLeftRadius: tokens.radii.sm,
                    }}
                  />
                </Box>
                <Box
                  ariaLabel="Resize crop top-right corner"
                  onDoubleClick={handleCornerDoubleClick}
                  onLostPointerCapture={handleCornerPointerEnd}
                  onPointerCancel={handleCornerPointerEnd}
                  onPointerDown={(event) => {
                    handleCornerPointerDown("ne", event);
                  }}
                  onPointerMove={handleCornerPointerMove}
                  onPointerUp={handleCornerPointerEnd}
                  role="slider"
                  style={{
                    position: "absolute",
                    top: -4,
                    right: -4,
                    width: cornerHitSize,
                    height: cornerHitSize,
                    pointerEvents: resizingEnabled ? "auto" : "none",
                    cursor: resizingEnabled ? "nesw-resize" : "default",
                    touchAction: "none",
                  }}
                  testId={testId !== undefined ? `${testId}-handle-ne` : undefined}
                >
                  <Box
                    ariaHidden
                    style={{
                      position: "absolute",
                      top: 3,
                      right: 3,
                      width: 14,
                      height: 14,
                      borderTopWidth: 2,
                      borderRightWidth: 2,
                      borderStyle: "solid",
                      borderColor: handleBracketColor,
                      borderLeftWidth: 0,
                      borderBottomWidth: 0,
                      borderTopRightRadius: tokens.radii.sm,
                    }}
                  />
                </Box>
                <Box
                  ariaLabel="Resize crop bottom-left corner"
                  onDoubleClick={handleCornerDoubleClick}
                  onLostPointerCapture={handleCornerPointerEnd}
                  onPointerCancel={handleCornerPointerEnd}
                  onPointerDown={(event) => {
                    handleCornerPointerDown("sw", event);
                  }}
                  onPointerMove={handleCornerPointerMove}
                  onPointerUp={handleCornerPointerEnd}
                  role="slider"
                  style={{
                    position: "absolute",
                    bottom: -4,
                    left: -4,
                    width: cornerHitSize,
                    height: cornerHitSize,
                    pointerEvents: resizingEnabled ? "auto" : "none",
                    cursor: resizingEnabled ? "nesw-resize" : "default",
                    touchAction: "none",
                  }}
                  testId={testId !== undefined ? `${testId}-handle-sw` : undefined}
                >
                  <Box
                    ariaHidden
                    style={{
                      position: "absolute",
                      bottom: 3,
                      left: 3,
                      width: 14,
                      height: 14,
                      borderBottomWidth: 2,
                      borderLeftWidth: 2,
                      borderStyle: "solid",
                      borderColor: handleBracketColor,
                      borderTopWidth: 0,
                      borderRightWidth: 0,
                      borderBottomLeftRadius: tokens.radii.sm,
                    }}
                  />
                </Box>
                <Box
                  ariaLabel="Resize crop bottom-right corner"
                  onDoubleClick={handleCornerDoubleClick}
                  onLostPointerCapture={handleCornerPointerEnd}
                  onPointerCancel={handleCornerPointerEnd}
                  onPointerDown={(event) => {
                    handleCornerPointerDown("se", event);
                  }}
                  onPointerMove={handleCornerPointerMove}
                  onPointerUp={handleCornerPointerEnd}
                  role="slider"
                  style={{
                    position: "absolute",
                    bottom: -4,
                    right: -4,
                    width: cornerHitSize,
                    height: cornerHitSize,
                    pointerEvents: resizingEnabled ? "auto" : "none",
                    cursor: resizingEnabled ? "nwse-resize" : "default",
                    touchAction: "none",
                  }}
                  testId={testId !== undefined ? `${testId}-handle-se` : undefined}
                >
                  <Box
                    ariaHidden
                    style={{
                      position: "absolute",
                      bottom: 3,
                      right: 3,
                      width: 14,
                      height: 14,
                      borderBottomWidth: 2,
                      borderRightWidth: 2,
                      borderStyle: "solid",
                      borderColor: handleBracketColor,
                      borderTopWidth: 0,
                      borderLeftWidth: 0,
                      borderBottomRightRadius: tokens.radii.sm,
                    }}
                  />
                </Box>
              </>
            ) : null}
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
                backgroundColor: schemeTokens.scrim,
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
        </Box>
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
            ariaLabel="Zoom out"
            disabled={activeZoom <= minZoom}
            onBlur={() => {
              setFocusedControl(null);
            }}
            onFocus={() => {
              setFocusedControl("zoom-out");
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
            ariaLabel="Zoom in"
            disabled={activeZoom >= maxZoom}
            onBlur={() => {
              setFocusedControl(null);
            }}
            onFocus={() => {
              setFocusedControl("zoom-in");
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
              setFocusedControl("rotate");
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
              setFocusedControl("straighten-left");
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
              setFocusedControl("straighten-right");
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
              setFocusedControl("reset");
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
