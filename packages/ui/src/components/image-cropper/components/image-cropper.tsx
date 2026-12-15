import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/motion";
import {
  Box,
  MediaPrimitive,
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";
import { formatColorWithAlpha, parseColorToOklch } from "@voloux/tokens";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { clampCropZoom } from "../utils/clamp-crop-zoom.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { ImageCropValue } from "../types/image-crop-value.js";
import type { ImageCropperProps } from "../types/image-cropper-props.js";

const DEFAULT_MIN_ZOOM = 1;
const DEFAULT_MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;
const STRAIGHTEN_STEP = 5;
const MIN_STRAIGHTEN = -45;
const MAX_STRAIGHTEN = 45;

interface CropperPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}

const CROP_INSET = 12;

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

  const [uncontrolledZoom, setUncontrolledZoom] = useState<number>(
    clampCropZoom(controlledZoom ?? 1, minZoom, maxZoom),
  );
  const [uncontrolledRotation, setUncontrolledRotation] = useState<number>(controlledRotation ?? 0);
  const [uncontrolledStraighten, setUncontrolledStraighten] = useState<number>(
    controlledStraighten ?? 0,
  );
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [isManipulating, setIsManipulating] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const dragOriginRef = useRef<{
    readonly x: number;
    readonly y: number;
    readonly pointerId: number | undefined;
  } | null>(null);
  const manipulateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stageWidth = 280;
  const stageHeight = Math.max(120, Math.round(stageWidth / Math.max(0.25, aspectRatio)));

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
      if (dragOriginRef.current === null) {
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

  const handleZoomDelta = useCallback(
    (delta: number): void => {
      const nextZoom = clampCropZoom(activeZoom + delta, minZoom, maxZoom);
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
      activeZoom,
      minZoom,
      maxZoom,
      controlledZoom,
      clampOffsets,
      flashManipulating,
      emitChange,
      activeRotation,
      activeStraighten,
      offsetX,
      offsetY,
    ],
  );

  const handleRotate90 = useCallback((): void => {
    const nextRotation = (activeRotation + 90) % 360;
    if (controlledRotation === undefined) {
      setUncontrolledRotation(nextRotation);
    }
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
    setIsManipulating(false);
    emitChange({ zoom: minZoom, rotation: 0, straightenAngle: 0, offsetX: 0, offsetY: 0 });
  }, [controlledZoom, controlledRotation, controlledStraighten, minZoom, emitChange]);

  const handlePointerDown = useCallback(
    (event: CropperPointerEvent): void => {
      if (manipulateTimerRef.current !== null) {
        clearTimeout(manipulateTimerRef.current);
        manipulateTimerRef.current = null;
      }
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
      dragOriginRef.current = {
        x: event.clientX - offsetX,
        y: event.clientY - offsetY,
        pointerId: event.pointerId,
      };
      setIsDragging(true);
      setIsManipulating(true);
    },
    [offsetX, offsetY],
  );

  const handlePointerMove = useCallback(
    (event: CropperPointerEvent): void => {
      const origin = dragOriginRef.current;
      if (origin === null) {
        return;
      }
      const clamped = clampOffsets(event.clientX - origin.x, event.clientY - origin.y, activeZoom);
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

  const handlePointerUp = useCallback((event?: CropperPointerEvent): void => {
    const origin = dragOriginRef.current;
    if (origin?.pointerId !== undefined) {
      event?.currentTarget?.releasePointerCapture?.(origin.pointerId);
    }
    dragOriginRef.current = null;
    setIsDragging(false);
    setIsManipulating(false);
  }, []);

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
      width: stageWidth,
      boxSizing: "border-box",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [tokens.spacing, style]);

  const controlButtonStyle: PrimitiveStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 32,
    height: 32,
    paddingInline: tokens.spacing["2"] ?? 8,
    borderRadius: tokens.radii.sm,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: schemeTokens.borderSubtle,
    backgroundColor: schemeTokens.canvas,
    color: schemeTokens.foreground,
    cursor: "pointer",
  };

  return (
    <Box
      ariaLabel={ariaLabel ?? `Crop image: ${alt}`}
      id={id}
      ref={ref}
      role="region"
      style={rootStyle}
      testId={testId}
    >
      <Box
        onPointerCancel={handlePointerUp}
        onPointerDown={handlePointerDown}
        onPointerLeave={handlePointerUp}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          position: "relative",
          width: stageWidth,
          height: stageHeight,
          overflow: "hidden",
          borderRadius: tokens.radii.md,
          backgroundColor: schemeTokens.ramps.neutral.step3,
          borderWidth: 1,
          borderStyle: "solid",
          borderColor: schemeTokens.borderStrong,
          cursor: isManipulating ? "grabbing" : "grab",
          userSelect: "none",
          touchAction: "none",
        }}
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
            top: 0,
            left: 0,
            right: 0,
            height: CROP_INSET,
            backgroundColor: schemeTokens.scrim,
            pointerEvents: "none",
          }}
        />
        <Box
          ariaHidden
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: CROP_INSET,
            backgroundColor: schemeTokens.scrim,
            pointerEvents: "none",
          }}
        />
        <Box
          ariaHidden
          style={{
            position: "absolute",
            top: CROP_INSET,
            bottom: CROP_INSET,
            left: 0,
            width: CROP_INSET,
            backgroundColor: schemeTokens.scrim,
            pointerEvents: "none",
          }}
        />
        <Box
          ariaHidden
          style={{
            position: "absolute",
            top: CROP_INSET,
            bottom: CROP_INSET,
            right: 0,
            width: CROP_INSET,
            backgroundColor: schemeTokens.scrim,
            pointerEvents: "none",
          }}
        />
        <Box
          ariaHidden
          style={{
            position: "absolute",
            inset: CROP_INSET,
            pointerEvents: "none",
            borderRadius: circularMask ? tokens.radii.full : tokens.radii.md,
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: schemeTokens.borderStrong,
            boxSizing: "border-box",
          }}
          testId={testId !== undefined ? `${testId}-mask` : undefined}
        />

        {isManipulating ? (
          <Box
            ariaHidden
            style={{
              position: "absolute",
              inset: CROP_INSET,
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
            onPress={() => {
              handleZoomDelta(-ZOOM_STEP);
            }}
            style={controlButtonStyle}
            testId={testId !== undefined ? `${testId}-zoom-out` : undefined}
            type="button"
          >
            <StructuralIcon color={schemeTokens.foreground} name="minus" size={14} />
          </PressablePrimitive>

          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.mono.join(", "),
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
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
            onPress={() => {
              handleZoomDelta(ZOOM_STEP);
            }}
            style={controlButtonStyle}
            testId={testId !== undefined ? `${testId}-zoom-in` : undefined}
            type="button"
          >
            <StructuralIcon color={schemeTokens.foreground} name="plus" size={14} />
          </PressablePrimitive>
        </Box>

        <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 6 }}>
          <PressablePrimitive
            ariaLabel="Rotate 90 degrees"
            onPress={handleRotate90}
            style={controlButtonStyle}
            testId={testId !== undefined ? `${testId}-rotate` : undefined}
            type="button"
          >
            <StructuralIcon color={schemeTokens.foreground} name="refresh" size={14} />
          </PressablePrimitive>

          <PressablePrimitive
            ariaLabel="Straighten counter-clockwise"
            onPress={() => {
              handleStraightenDelta(-STRAIGHTEN_STEP);
            }}
            style={controlButtonStyle}
            testId={testId !== undefined ? `${testId}-straighten-left` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.mono.join(", "),
                fontSize: tokens.typography.xs.fontSize,
                color: schemeTokens.foreground,
              }}
            >
              -5°
            </TextPrimitive>
          </PressablePrimitive>

          <PressablePrimitive
            ariaLabel="Straighten clockwise"
            onPress={() => {
              handleStraightenDelta(STRAIGHTEN_STEP);
            }}
            style={controlButtonStyle}
            testId={testId !== undefined ? `${testId}-straighten-right` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.mono.join(", "),
                fontSize: tokens.typography.xs.fontSize,
                color: schemeTokens.foreground,
              }}
            >
              +5°
            </TextPrimitive>
          </PressablePrimitive>

          <PressablePrimitive
            ariaLabel="Reset crop"
            onPress={handleReset}
            style={controlButtonStyle}
            testId={testId !== undefined ? `${testId}-reset` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.sans.join(", "),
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
