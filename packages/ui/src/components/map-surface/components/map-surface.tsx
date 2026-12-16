import { useCallback, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MeasuredView,
  PressablePrimitive,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { usePinchPanZoom } from "../../../hooks/use-pinch-pan-zoom.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { projectMapPoint } from "../utils/project-map-point.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { MapCoordinate } from "../types/map-coordinate.js";
import type { MapSurfaceProps } from "../types/map-surface-props.js";

interface MapKeyEvent {
  readonly key: string;
  readonly shiftKey?: boolean | undefined;
  readonly ctrlKey?: boolean | undefined;
  readonly metaKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly preventDefault: () => void;
}

interface MapWheelEvent {
  readonly deltaY: number;
  readonly deltaMode?: number | undefined;
  readonly preventDefault: () => void;
}

interface MapFocusEvent {
  readonly target?: unknown;
  readonly currentTarget?: unknown;
}

const DEFAULT_MIN_ZOOM = 2;
const DEFAULT_MAX_ZOOM = 18;
const DEFAULT_ZOOM = 11;
const KEYBOARD_PAN_FRACTION = 0.12;
const FALLBACK_WIDTH = 420;
// One zoom level per wheel notch; trackpads deliver the same distance as many small events.
const WHEEL_ZOOM_STEP_PX = 100;
const WHEEL_LINE_HEIGHT_PX = 40;

function isSameCoordinate(a: MapCoordinate, b: MapCoordinate): boolean {
  return Object.is(a.lat, b.lat) && Object.is(a.lng, b.lng);
}

interface RectProvider {
  readonly getBoundingClientRect: () => {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  };
}

function isRectProvider(node: unknown): node is RectProvider {
  return (
    typeof node === "object" &&
    node !== null &&
    "getBoundingClientRect" in node &&
    typeof node.getBoundingClientRect === "function"
  );
}

export function MapSurface(props: MapSurfaceProps): ReactElement {
  const {
    center,
    zoom: controlledZoom,
    minZoom = DEFAULT_MIN_ZOOM,
    maxZoom = DEFAULT_MAX_ZOOM,
    markers = [],
    selectedMarkerId: controlledSelectedId,
    onSelectMarker,
    onZoomChange,
    onCenterChange,
    width: explicitWidth,
    height = 280,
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
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const wheelZoomEnabled =
    config.interaction.gestures.enabled && config.interaction.gestures.pinchZoom;

  const initialZoom = controlledZoom ?? DEFAULT_ZOOM;
  const isControlledZoom = controlledZoom !== undefined && onZoomChange !== undefined;

  const [uncontrolledZoom, setUncontrolledZoom] = useState<number>(initialZoom);
  // Zoom that "recenter" returns to and that the backdrop scale is measured from. When zoom is
  // controlled the prop tracks every step, so the home level is the one the map mounted with.
  const [homeZoom, setHomeZoom] = useState<number>(initialZoom);
  const [syncedZoomProp, setSyncedZoomProp] = useState<number | undefined>(controlledZoom);
  if (!Object.is(syncedZoomProp, controlledZoom)) {
    // A `zoom` prop without `onZoomChange` seeds the level; follow it when the parent moves it.
    setSyncedZoomProp(controlledZoom);
    if (controlledZoom !== undefined) {
      setUncontrolledZoom(controlledZoom);
      if (!isControlledZoom) {
        setHomeZoom(controlledZoom);
      }
    }
  }
  const [uncontrolledSelectedId, setUncontrolledSelectedId] = useState<string | null>(
    controlledSelectedId ?? null,
  );
  const [viewCenter, setViewCenter] = useState<MapCoordinate>(center);
  // Origin the pan offset is measured from. It only moves when the parent sends a new `center`
  // of its own, not when `center` merely echoes a pan back through `onCenterChange` (measuring
  // a drag from a centre that follows the drag compounds every move).
  const [panOrigin, setPanOrigin] = useState<MapCoordinate>(center);
  const [syncedCenterProp, setSyncedCenterProp] = useState<MapCoordinate>(center);
  if (!isSameCoordinate(syncedCenterProp, center)) {
    setSyncedCenterProp(center);
    if (!isSameCoordinate(viewCenter, center)) {
      setViewCenter(center);
      setPanOrigin(center);
    }
  }
  const [hoveredMarkerId, setHoveredMarkerId] = useState<string | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
  const [viewportFocused, setViewportFocused] = useState<boolean>(false);
  const wheelDeltaRef = useRef<number>(0);
  const viewportRef = useRef<{
    readonly getBoundingClientRect?: () => {
      readonly left: number;
      readonly top: number;
      readonly width: number;
      readonly height: number;
    };
  } | null>(null);
  // Pan distances are converted with the rendered width; markers are placed in percent of it, so
  // a nominal width makes pins and backdrop travel at different speeds.
  const width = explicitWidth ?? measuredWidth ?? FALLBACK_WIDTH;

  const handleViewportMeasure = useCallback((rect: BoundingRect): void => {
    if (rect.width > 0) {
      setMeasuredWidth(Math.round(rect.width));
    }
  }, []);

  const activeZoom = isControlledZoom ? controlledZoom : uncontrolledZoom;
  const activeSelectedId = controlledSelectedId ?? uncontrolledSelectedId;

  const commitCenter = useCallback(
    (next: MapCoordinate): void => {
      const clamped: MapCoordinate = { lat: Math.max(-85, Math.min(85, next.lat)), lng: next.lng };
      setViewCenter(clamped);
      onCenterChange?.(clamped);
    },
    [onCenterChange],
  );

  const updateZoom = useCallback(
    (nextZoom: number): void => {
      const rounded = Math.round(nextZoom * 100) / 100;
      const clamped = Math.max(minZoom, Math.min(maxZoom, rounded));
      if (rounded <= minZoom || rounded >= maxZoom) {
        tactile.trigger("boundary");
      } else {
        tactile.trigger("selection");
      }
      if (!isControlledZoom) {
        setUncontrolledZoom(clamped);
      }
      if (onZoomChange !== undefined) {
        onZoomChange(clamped);
      }
    },
    [minZoom, maxZoom, isControlledZoom, onZoomChange, tactile],
  );

  const handleSelectMarker = useCallback(
    (markerId: string | null): void => {
      if (controlledSelectedId === undefined) {
        setUncontrolledSelectedId(markerId);
      }
      tactile.trigger("selection");
      if (markerId !== null) {
        const found = markers.find((m) => m.id === markerId);
        if (found !== undefined) {
          commitCenter({ lat: found.lat, lng: found.lng });
        }
      }
      if (onSelectMarker !== undefined) {
        onSelectMarker(markerId);
      }
    },
    [commitCenter, controlledSelectedId, markers, onSelectMarker, tactile],
  );

  const handleRecenter = useCallback((): void => {
    tactile.trigger("snap");
    commitCenter(panOrigin);
    if (!isControlledZoom) {
      setUncontrolledZoom(homeZoom);
    }
    onZoomChange?.(homeZoom);
  }, [commitCenter, homeZoom, isControlledZoom, onZoomChange, panOrigin, tactile]);

  const lngSpan = 360 / 2 ** activeZoom;
  const latSpan = 180 / 2 ** activeZoom;
  const currentPanX = ((panOrigin.lng - viewCenter.lng) / lngSpan) * width;
  const currentPanY = ((viewCenter.lat - panOrigin.lat) / latSpan) * height;
  const zoomScaleValue = 2 ** (activeZoom - minZoom);
  const maxScaleValue = 2 ** (maxZoom - minZoom);

  const handlePinchScaleChange = useCallback(
    (nextScale: number): void => {
      const nextZoom = Math.round(minZoom + Math.log2(Math.max(1, nextScale)));
      const clamped = Math.max(minZoom, Math.min(maxZoom, nextZoom));
      if (!isControlledZoom) {
        setUncontrolledZoom(clamped);
      }
      onZoomChange?.(clamped);
    },
    [isControlledZoom, maxZoom, minZoom, onZoomChange],
  );

  const handlePinchPanChange = useCallback(
    (nextPanX: number, nextPanY: number): void => {
      const nextLng = panOrigin.lng - (nextPanX / Math.max(1, width)) * lngSpan;
      const nextLat = panOrigin.lat + (nextPanY / Math.max(1, height)) * latSpan;
      commitCenter({ lat: nextLat, lng: nextLng });
    },
    [panOrigin.lat, panOrigin.lng, commitCenter, height, latSpan, lngSpan, width],
  );

  const handleDoubleTapMap = useCallback(
    (clientX: number, clientY: number): void => {
      const nextZoom = Math.min(maxZoom, activeZoom + 1);
      const rect = viewportRef.current?.getBoundingClientRect?.();
      if (rect !== undefined && rect.width > 0 && rect.height > 0) {
        const relX = (clientX - rect.left) / rect.width - 0.5;
        const relY = (clientY - rect.top) / rect.height - 0.5;
        commitCenter({
          lat: viewCenter.lat - relY * latSpan * 0.5,
          lng: viewCenter.lng + relX * lngSpan * 0.5,
        });
      }
      if (!isControlledZoom) {
        setUncontrolledZoom(nextZoom);
      }
      onZoomChange?.(nextZoom);
    },
    [
      activeZoom,
      commitCenter,
      isControlledZoom,
      latSpan,
      lngSpan,
      maxZoom,
      onZoomChange,
      viewCenter.lat,
      viewCenter.lng,
    ],
  );

  const pinchPan = usePinchPanZoom({
    zoom: zoomScaleValue,
    minZoom: 1,
    maxZoom: maxScaleValue,
    panX: currentPanX,
    panY: currentPanY,
    onZoomChange: handlePinchScaleChange,
    onPanChange: handlePinchPanChange,
    onDoubleTap: handleDoubleTapMap,
  });
  const isPanning = pinchPan.isPanning || pinchPan.isPinching;

  const handleKeyDown = useCallback(
    (event: MapKeyEvent): void => {
      // Ctrl/Cmd with +, - belongs to the browser's own page zoom.
      if (event.ctrlKey === true || event.metaKey === true || event.altKey === true) {
        return;
      }
      const factor = event.shiftKey === true ? KEYBOARD_PAN_FRACTION * 2 : KEYBOARD_PAN_FRACTION;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        tactile.trigger("selection");
        commitCenter({ lat: viewCenter.lat, lng: viewCenter.lng - lngSpan * factor });
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        tactile.trigger("selection");
        commitCenter({ lat: viewCenter.lat, lng: viewCenter.lng + lngSpan * factor });
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        tactile.trigger("selection");
        commitCenter({ lat: viewCenter.lat + latSpan * factor, lng: viewCenter.lng });
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        tactile.trigger("selection");
        commitCenter({ lat: viewCenter.lat - latSpan * factor, lng: viewCenter.lng });
        return;
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        updateZoom(activeZoom + 1);
        return;
      }
      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        updateZoom(activeZoom - 1);
      }
    },
    [
      activeZoom,
      commitCenter,
      latSpan,
      lngSpan,
      tactile,
      updateZoom,
      viewCenter.lat,
      viewCenter.lng,
    ],
  );

  const handleWheel = useCallback(
    (event: MapWheelEvent): void => {
      if (!wheelZoomEnabled) {
        return;
      }
      event.preventDefault();
      const deltaPx = event.deltaMode === 1 ? event.deltaY * WHEEL_LINE_HEIGHT_PX : event.deltaY;
      if (deltaPx === 0 || !Number.isFinite(deltaPx)) {
        return;
      }
      if (Math.sign(deltaPx) !== Math.sign(wheelDeltaRef.current)) {
        wheelDeltaRef.current = 0;
      }
      wheelDeltaRef.current += deltaPx;
      if (Math.abs(wheelDeltaRef.current) < WHEEL_ZOOM_STEP_PX) {
        return;
      }
      const direction = wheelDeltaRef.current < 0 ? 1 : -1;
      wheelDeltaRef.current = 0;
      updateZoom(activeZoom + direction);
    },
    [activeZoom, updateZoom, wheelZoomEnabled],
  );

  const handleViewportFocus = useCallback(
    (event?: MapFocusEvent): void => {
      // Focus events bubble from the pins and controls; only ring the viewport for its own focus.
      if (event === undefined || event.target === event.currentTarget) {
        setViewportFocused(shouldShowFocusRing());
      }
    },
    [shouldShowFocusRing],
  );

  const selectedMarker = useMemo(
    () => (activeSelectedId !== null ? markers.find((m) => m.id === activeSelectedId) : undefined),
    [activeSelectedId, markers],
  );

  const mapGridPaths = useMemo(() => {
    const landColor = schemeTokens.ramps.neutral.step2;
    const blockColor = schemeTokens.ramps.neutral.step3;
    const parkColor = schemeTokens.ramps.success.step3;
    const waterColor = schemeTokens.ramps.info.step3;
    const streetColor = schemeTokens.borderSubtle;
    const arterialColor = schemeTokens.ramps.neutral.step5;
    const highwayColor = schemeTokens.ramps.neutral.step6;

    const spanW = width * 3;
    const spanH = height * 3;
    const list: Array<{
      readonly d: string;
      readonly fill?: string | undefined;
      readonly stroke?: string | undefined;
      readonly strokeWidth?: number | undefined;
      readonly opacity?: number | undefined;
    }> = [
      {
        d: `M 0 0 L ${String(spanW)} 0 L ${String(spanW)} ${String(spanH)} L 0 ${String(spanH)} Z`,
        fill: landColor,
      },
      {
        d: `M 0 ${String(Math.round(spanH * 0.68))} Q ${String(Math.round(spanW * 0.28))} ${String(Math.round(spanH * 0.58))} ${String(Math.round(spanW * 0.56))} ${String(Math.round(spanH * 0.7))} T ${String(spanW)} ${String(Math.round(spanH * 0.64))} L ${String(spanW)} ${String(spanH)} L 0 ${String(spanH)} Z`,
        fill: waterColor,
        opacity: 0.8,
      },
      {
        d: `M ${String(Math.round(spanW * 0.14))} ${String(Math.round(spanH * 0.22))} L ${String(Math.round(spanW * 0.28))} ${String(Math.round(spanH * 0.2))} L ${String(Math.round(spanW * 0.3))} ${String(Math.round(spanH * 0.34))} L ${String(Math.round(spanW * 0.16))} ${String(Math.round(spanH * 0.36))} Z`,
        fill: parkColor,
        opacity: 0.72,
      },
      {
        d: `M ${String(Math.round(spanW * 0.58))} ${String(Math.round(spanH * 0.32))} L ${String(Math.round(spanW * 0.72))} ${String(Math.round(spanH * 0.3))} L ${String(Math.round(spanW * 0.74))} ${String(Math.round(spanH * 0.44))} L ${String(Math.round(spanW * 0.6))} ${String(Math.round(spanH * 0.46))} Z`,
        fill: parkColor,
        opacity: 0.72,
      },
    ];

    const blockStepX = 96;
    const blockStepY = 72;
    for (let x = 24; x < spanW; x += blockStepX) {
      for (let y = 20; y < Math.round(spanH * 0.62); y += blockStepY) {
        list.push({
          d: `M ${String(x)} ${String(y)} L ${String(x + 56)} ${String(y)} L ${String(x + 56)} ${String(y + 38)} L ${String(x)} ${String(y + 38)} Z`,
          fill: blockColor,
          opacity: 0.55,
        });
      }
    }

    const step = 48;
    for (let x = step; x < spanW; x += step) {
      list.push({
        d: `M ${String(x)} 0 L ${String(x)} ${String(spanH)}`,
        stroke: streetColor,
        strokeWidth: 0.75,
        opacity: 0.55,
      });
    }
    for (let y = step; y < spanH; y += step) {
      list.push({
        d: `M 0 ${String(y)} L ${String(spanW)} ${String(y)}`,
        stroke: streetColor,
        strokeWidth: 0.75,
        opacity: 0.55,
      });
    }

    list.push(
      {
        d: `M 0 ${String(Math.round(spanH * 0.42))} Q ${String(Math.round(spanW * 0.5))} ${String(Math.round(spanH * 0.32))} ${String(spanW)} ${String(Math.round(spanH * 0.48))}`,
        stroke: highwayColor,
        strokeWidth: 2.5,
        opacity: 0.85,
      },
      {
        d: `M ${String(Math.round(spanW * 0.38))} 0 Q ${String(Math.round(spanW * 0.48))} ${String(Math.round(spanH * 0.5))} ${String(Math.round(spanW * 0.42))} ${String(spanH)}`,
        stroke: arterialColor,
        strokeWidth: 1.75,
        opacity: 0.8,
      },
      {
        d: `M ${String(Math.round(spanW * 0.64))} 0 Q ${String(Math.round(spanW * 0.58))} ${String(Math.round(spanH * 0.48))} ${String(Math.round(spanW * 0.68))} ${String(spanH)}`,
        stroke: arterialColor,
        strokeWidth: 1.5,
        opacity: 0.7,
      },
    );

    return list;
  }, [
    schemeTokens.borderSubtle,
    schemeTokens.ramps.neutral.step2,
    schemeTokens.ramps.neutral.step3,
    schemeTokens.ramps.neutral.step5,
    schemeTokens.ramps.neutral.step6,
    schemeTokens.ramps.success.step3,
    schemeTokens.ramps.info.step3,
    width,
    height,
  ]);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      width: explicitWidth ?? "100%",
      height,
      overflow: "hidden",
      boxSizing: "border-box",
      // Pins, controls and the detail card are layered with small z-indexes; a stacking context
      // keeps that order inside the map instead of competing with the page (sticky headers).
      zIndex: 0,
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [explicitWidth, height, style]);

  const backdropTransform = useMemo(() => {
    const panX = Math.round(((panOrigin.lng - viewCenter.lng) / lngSpan) * width);
    const panY = Math.round(((viewCenter.lat - panOrigin.lat) / latSpan) * height);
    const zoomScale = Math.max(0.6, Math.min(2.5, 2 ** ((activeZoom - homeZoom) * 0.25)));
    return `translate(${String(panX)}px, ${String(panY)}px) scale(${zoomScale.toFixed(3)})`;
  }, [
    activeZoom,
    homeZoom,
    panOrigin.lat,
    panOrigin.lng,
    viewCenter.lat,
    viewCenter.lng,
    lngSpan,
    latSpan,
    width,
    height,
  ]);

  return (
    <SurfaceFrame
      ariaLabel={ariaLabel ?? `Interactive map (${scheme} theme)`}
      id={id}
      radius={tokens.radii.lg}
      ref={ref}
      role="region"
      style={rootStyle}
      testID={testId}
      tier="raised"
    >
      <MeasuredView onMeasure={handleViewportMeasure} style={{ width: "100%", height: "100%" }}>
        <Box
          ariaLabel="Map view. Arrow keys pan, plus and minus zoom."
          onBlur={() => {
            setViewportFocused(false);
          }}
          onFocus={handleViewportFocus}
          onKeyDown={handleKeyDown}
          onWheel={handleWheel}
          ref={(node) => {
            viewportRef.current = isRectProvider(node) ? node : null;
          }}
          role="application"
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            cursor: isPanning ? "grabbing" : "grab",
            touchAction: "none",
            userSelect: "none",
            outline: "none",
          }}
          tabIndex={0}
          testId={testId !== undefined ? `${testId}-viewport` : undefined}
        >
          <Box
            onLostPointerCapture={pinchPan.handlers.onLostPointerCapture}
            onPointerCancel={pinchPan.handlers.onPointerCancel}
            onPointerDown={pinchPan.handlers.onPointerDown}
            onPointerMove={pinchPan.handlers.onPointerMove}
            onPointerUp={pinchPan.handlers.onPointerUp}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              transform: backdropTransform,
              transformOrigin: "center center",
              transition:
                !isPanning && !reducedMotion
                  ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                  : undefined,
            }}
          >
            <VectorCanvas
              ariaHidden
              height={height * 3}
              paths={mapGridPaths}
              style={{
                position: "absolute",
                left: "-100%",
                top: "-100%",
                width: "300%",
                height: "300%",
                display: "block",
              }}
              testId={testId !== undefined ? `${testId}-canvas` : undefined}
              width={width * 3}
            />
          </Box>

          {markers.map((marker) => {
            const coords = projectMapPoint({
              point: { lat: marker.lat, lng: marker.lng },
              center: viewCenter,
              zoom: activeZoom,
            });
            const isSelected = marker.id === activeSelectedId;
            const isHovered = marker.id === hoveredMarkerId;
            const isCluster = marker.clusterCount !== undefined && marker.clusterCount > 1;
            const pinBg = isSelected
              ? schemeTokens.ramps.secondary.step9
              : schemeTokens.ramps.brand.step9;
            const pinFg = isSelected
              ? schemeTokens.ramps.secondary.onSolid
              : schemeTokens.ramps.brand.onSolid;
            let pinZIndex = 2;
            if (isSelected) {
              pinZIndex = 4;
            } else if (isHovered) {
              pinZIndex = 3;
            }

            return (
              <PressablePrimitive
                ariaLabel={
                  isCluster
                    ? `${marker.label} (${String(marker.clusterCount)} locations)`
                    : marker.label
                }
                ariaPressed={isSelected}
                key={marker.id}
                onHoverIn={() => {
                  setHoveredMarkerId(marker.id);
                }}
                onHoverOut={() => {
                  setHoveredMarkerId((prev) => (prev === marker.id ? null : prev));
                }}
                onPress={() => {
                  handleSelectMarker(marker.id);
                }}
                style={{
                  position: "absolute",
                  left: `${String(coords.xPercent)}%`,
                  top: `${String(coords.yPercent)}%`,
                  transform:
                    isHovered || isSelected
                      ? "translate(-50%, -100%) translateY(-3px) scale(1.06)"
                      : "translate(-50%, -100%)",
                  minWidth: isCluster ? 30 : 26,
                  height: isCluster ? 30 : 26,
                  paddingInline: isCluster ? 8 : 6,
                  borderRadius: isCluster ? tokens.radii.full : "50% 50% 50% 4px",
                  borderWidth: 2,
                  borderStyle: "solid",
                  borderColor: schemeTokens.canvas,
                  backgroundColor: pinBg,
                  color: pinFg,
                  boxShadow: "0 3px 8px rgba(0, 0, 0, 0.28)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  zIndex: pinZIndex,
                  transition: reducedMotion
                    ? undefined
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                }}
                testId={testId !== undefined ? `${testId}-marker-${marker.id}` : undefined}
                type="button"
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.mono.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    fontVariantNumeric: "tabular-nums",
                    color: pinFg,
                    lineHeight: 1,
                  }}
                >
                  {isCluster ? String(marker.clusterCount) : marker.label.charAt(0).toUpperCase()}
                </TextPrimitive>
              </PressablePrimitive>
            );
          })}

          <SurfaceFrame
            radius={tokens.radii.md}
            style={{
              position: "absolute",
              top: tokens.spacing["3"] ?? 12,
              insetInlineEnd: tokens.spacing["3"] ?? 12,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 4,
              padding: 6,
              zIndex: 4,
            }}
            testID={testId !== undefined ? `${testId}-controls` : undefined}
            tier="floating"
          >
            <PressablePrimitive
              ariaDisabled={activeZoom >= maxZoom}
              ariaLabel="Zoom in map"
              onPress={() => {
                updateZoom(activeZoom + 1);
              }}
              style={{
                width: 28,
                height: 28,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor: "transparent",
                color: schemeTokens.foreground,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: activeZoom >= maxZoom ? "not-allowed" : "pointer",
                opacity: activeZoom >= maxZoom ? 0.45 : 1,
              }}
              testId={testId !== undefined ? `${testId}-zoom-in` : undefined}
              type="button"
            >
              <Icon color={schemeTokens.foreground} name="plus-lg" size={14} />
            </PressablePrimitive>

            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.mono.join(", "),
                fontSize: 10,
                fontVariantNumeric: "tabular-nums",
                color: schemeTokens.foregroundMuted,
              }}
              testId={testId !== undefined ? `${testId}-zoom-level` : undefined}
            >
              {`z${String(activeZoom)}`}
            </TextPrimitive>

            <PressablePrimitive
              ariaDisabled={activeZoom <= minZoom}
              ariaLabel="Zoom out map"
              onPress={() => {
                updateZoom(activeZoom - 1);
              }}
              style={{
                width: 28,
                height: 28,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor: "transparent",
                color: schemeTokens.foreground,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: activeZoom <= minZoom ? "not-allowed" : "pointer",
                opacity: activeZoom <= minZoom ? 0.45 : 1,
              }}
              testId={testId !== undefined ? `${testId}-zoom-out` : undefined}
              type="button"
            >
              <Icon color={schemeTokens.foreground} name="dash-lg" size={14} />
            </PressablePrimitive>

            <PressablePrimitive
              ariaLabel="Recenter map"
              onPress={handleRecenter}
              style={{
                width: 28,
                height: 28,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor: "transparent",
                color: schemeTokens.foreground,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
              testId={testId !== undefined ? `${testId}-recenter` : undefined}
              type="button"
            >
              <Icon color={schemeTokens.foreground} name="arrow-clockwise" size={14} />
            </PressablePrimitive>
          </SurfaceFrame>

          {selectedMarker !== undefined ? (
            <SurfaceFrame
              radius={tokens.radii.md}
              style={{
                position: "absolute",
                insetInlineStart: tokens.spacing["3"] ?? 12,
                insetInlineEnd: tokens.spacing["3"] ?? 12,
                bottom: tokens.spacing["3"] ?? 12,
                padding: tokens.spacing["3"] ?? 12,
                display: "flex",
                flexDirection: "row",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: tokens.spacing["2"] ?? 8,
                zIndex: 5,
              }}
              testID={testId !== undefined ? `${testId}-detail-card` : undefined}
              tier="floating"
            >
              <Box style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    color: schemeTokens.foreground,
                  }}
                >
                  {selectedMarker.label}
                </TextPrimitive>
                {selectedMarker.description !== undefined ? (
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      color: schemeTokens.foregroundMuted,
                    }}
                  >
                    {selectedMarker.description}
                  </TextPrimitive>
                ) : null}
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.mono.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {`${selectedMarker.lat.toFixed(4)}, ${selectedMarker.lng.toFixed(4)}`}
                </TextPrimitive>
              </Box>

              <PressablePrimitive
                ariaLabel="Close marker details"
                onPress={() => {
                  handleSelectMarker(null);
                }}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                  color: schemeTokens.foregroundMuted,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                testId={testId !== undefined ? `${testId}-detail-close` : undefined}
                type="button"
              >
                <Icon color={schemeTokens.foregroundMuted} name="x-lg" size={14} />
              </PressablePrimitive>
            </SurfaceFrame>
          ) : null}

          {viewportFocused ? (
            // The viewport fills an overflow-hidden frame, which clips an outline drawn around it;
            // draw the ring inside the edge instead, above the map layers.
            <Box
              ariaHidden
              style={{
                position: "absolute",
                inset: 0,
                pointerEvents: "none",
                borderRadius: tokens.radii.lg,
                boxShadow: `inset 0 0 0 ${String(Math.max(1, config.interaction.focusRing.width))}px ${schemeTokens.focusRing}`,
                zIndex: 6,
              }}
              testId={testId !== undefined ? `${testId}-focus-ring` : undefined}
            />
          ) : null}
        </Box>
      </MeasuredView>
    </SurfaceFrame>
  );
}
