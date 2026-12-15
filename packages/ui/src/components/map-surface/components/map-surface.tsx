import { useCallback, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { projectMapPoint } from "../utils/project-map-point.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { MapSurfaceProps } from "../types/map-surface-props.js";

interface MapPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly button: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}

const DEFAULT_MIN_ZOOM = 2;
const DEFAULT_MAX_ZOOM = 18;
const DEFAULT_ZOOM = 11;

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
    width = 420,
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

  const initialZoom = controlledZoom ?? DEFAULT_ZOOM;
  const isControlledZoom = controlledZoom !== undefined && onZoomChange !== undefined;

  const [uncontrolledZoom, setUncontrolledZoom] = useState<number>(initialZoom);
  const [uncontrolledSelectedId, setUncontrolledSelectedId] = useState<string | null>(
    controlledSelectedId ?? null,
  );
  const [viewCenter, setViewCenter] = useState(center);
  const [isPanning, setIsPanning] = useState(false);

  const panOriginRef = useRef<{
    readonly x: number;
    readonly y: number;
    readonly lat: number;
    readonly lng: number;
    readonly pointerId: number | undefined;
  } | null>(null);

  const activeZoom = isControlledZoom ? controlledZoom : uncontrolledZoom;
  const activeSelectedId = controlledSelectedId ?? uncontrolledSelectedId;

  const updateZoom = useCallback(
    (nextZoom: number): void => {
      const clamped = Math.max(minZoom, Math.min(maxZoom, nextZoom));
      if (!isControlledZoom) {
        setUncontrolledZoom(clamped);
      }
      if (onZoomChange !== undefined) {
        onZoomChange(clamped);
      }
    },
    [minZoom, maxZoom, isControlledZoom, onZoomChange],
  );

  const handleSelectMarker = useCallback(
    (markerId: string | null): void => {
      if (controlledSelectedId === undefined) {
        setUncontrolledSelectedId(markerId);
      }
      if (markerId !== null) {
        const found = markers.find((m) => m.id === markerId);
        if (found !== undefined) {
          setViewCenter({ lat: found.lat, lng: found.lng });
        }
      }
      if (onSelectMarker !== undefined) {
        onSelectMarker(markerId);
      }
    },
    [controlledSelectedId, markers, onSelectMarker],
  );

  const handleRecenter = useCallback((): void => {
    setViewCenter(center);
    updateZoom(initialZoom);
  }, [center, initialZoom, updateZoom]);

  const handlePointerDown = useCallback(
    (event: MapPointerEvent): void => {
      if (event.button !== 0) {
        return;
      }
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
      panOriginRef.current = {
        x: event.clientX,
        y: event.clientY,
        lat: viewCenter.lat,
        lng: viewCenter.lng,
        pointerId: event.pointerId,
      };
      setIsPanning(true);
    },
    [viewCenter.lat, viewCenter.lng],
  );

  const handlePointerMove = useCallback(
    (event: MapPointerEvent): void => {
      const origin = panOriginRef.current;
      if (origin === null) {
        return;
      }
      const dx = event.clientX - origin.x;
      const dy = event.clientY - origin.y;
      const lngSpan = 360 / 2 ** activeZoom;
      const latSpan = 180 / 2 ** activeZoom;
      const nextLng = origin.lng - (dx / Math.max(1, width)) * lngSpan;
      const nextLat = Math.max(
        -85,
        Math.min(85, origin.lat + (dy / Math.max(1, height)) * latSpan),
      );
      setViewCenter({ lat: nextLat, lng: nextLng });
    },
    [activeZoom, width, height],
  );

  const handlePointerEnd = useCallback((event: MapPointerEvent): void => {
    const origin = panOriginRef.current;
    if (origin?.pointerId !== undefined) {
      event.currentTarget?.releasePointerCapture?.(origin.pointerId);
    }
    panOriginRef.current = null;
    setIsPanning(false);
  }, []);

  const selectedMarker = useMemo(
    () => (activeSelectedId !== null ? markers.find((m) => m.id === activeSelectedId) : undefined),
    [activeSelectedId, markers],
  );

  const mapGridPaths = useMemo(() => {
    const gridColor = schemeTokens.borderSubtle;
    const roadColor = schemeTokens.ramps.neutral.step5;
    const waterColor = schemeTokens.ramps.info.step3;

    const list: Array<{
      readonly d: string;
      readonly fill?: string | undefined;
      readonly stroke?: string | undefined;
      readonly strokeWidth?: number | undefined;
      readonly opacity?: number | undefined;
    }> = [
      {
        d: `M 0 ${String(Math.round(height * 0.72))} Q ${String(Math.round(width * 0.35))} ${String(Math.round(height * 0.62))} ${String(width)} ${String(Math.round(height * 0.78))} L ${String(width)} ${String(height)} L 0 ${String(height)} Z`,
        fill: waterColor,
        opacity: 0.7,
      },
      {
        d: `M 0 ${String(Math.round(height * 0.36))} Q ${String(Math.round(width * 0.5))} ${String(Math.round(height * 0.24))} ${String(width)} ${String(Math.round(height * 0.44))}`,
        stroke: roadColor,
        strokeWidth: 2,
        opacity: 0.75,
      },
      {
        d: `M ${String(Math.round(width * 0.28))} 0 Q ${String(Math.round(width * 0.42))} ${String(Math.round(height * 0.5))} ${String(Math.round(width * 0.34))} ${String(height)}`,
        stroke: roadColor,
        strokeWidth: 1.5,
        opacity: 0.65,
      },
    ];

    const step = 48;
    for (let x = step; x < width; x += step) {
      list.push({
        d: `M ${String(x)} 0 L ${String(x)} ${String(height)}`,
        stroke: gridColor,
        strokeWidth: 0.75,
        opacity: 0.4,
      });
    }
    for (let y = step; y < height; y += step) {
      list.push({
        d: `M 0 ${String(y)} L ${String(width)} ${String(y)}`,
        stroke: gridColor,
        strokeWidth: 0.75,
        opacity: 0.4,
      });
    }

    return list;
  }, [
    schemeTokens.borderSubtle,
    schemeTokens.ramps.neutral.step5,
    schemeTokens.ramps.info.step3,
    width,
    height,
  ]);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      width,
      height,
      overflow: "hidden",
      borderRadius: tokens.radii.lg,
      backgroundColor:
        scheme === "dark" ? schemeTokens.ramps.neutral.step2 : schemeTokens.ramps.neutral.step1,
      borderWidth: 1,
      borderStyle: "solid",
      borderColor: schemeTokens.borderSubtle,
      boxSizing: "border-box",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [
    width,
    height,
    tokens.radii.lg,
    scheme,
    schemeTokens.ramps.neutral,
    schemeTokens.borderSubtle,
    style,
  ]);

  const backdropTransform = useMemo(() => {
    const lngSpan = 360 / 2 ** activeZoom;
    const latSpan = 180 / 2 ** activeZoom;
    const panX = Math.round(((center.lng - viewCenter.lng) / lngSpan) * width);
    const panY = Math.round(((viewCenter.lat - center.lat) / latSpan) * height);
    const zoomScale = Math.max(0.6, Math.min(2.5, 2 ** ((activeZoom - initialZoom) * 0.25)));
    return `translate(${String(panX)}px, ${String(panY)}px) scale(${zoomScale.toFixed(3)})`;
  }, [
    activeZoom,
    initialZoom,
    center.lat,
    center.lng,
    viewCenter.lat,
    viewCenter.lng,
    width,
    height,
  ]);

  return (
    <Box
      ariaLabel={ariaLabel ?? `Interactive map (${scheme} theme)`}
      id={id}
      ref={ref}
      role="region"
      style={rootStyle}
      testId={testId}
    >
      <Box
        onWheel={(event) => {
          event.preventDefault();
          updateZoom(event.deltaY < 0 ? activeZoom + 1 : activeZoom - 1);
        }}
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          cursor: isPanning ? "grabbing" : "grab",
          touchAction: "none",
          userSelect: "none",
        }}
      >
        <Box
          onPointerCancel={handlePointerEnd}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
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
            height={height}
            paths={mapGridPaths}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              display: "block",
            }}
            testId={testId !== undefined ? `${testId}-canvas` : undefined}
            width={width}
          />
        </Box>

        {markers.map((marker) => {
          const coords = projectMapPoint({
            point: { lat: marker.lat, lng: marker.lng },
            center: viewCenter,
            zoom: activeZoom,
          });
          const isSelected = marker.id === activeSelectedId;
          const isCluster = marker.clusterCount !== undefined && marker.clusterCount > 1;

          return (
            <PressablePrimitive
              ariaLabel={
                isCluster
                  ? `${marker.label} (${String(marker.clusterCount)} locations)`
                  : marker.label
              }
              ariaPressed={isSelected}
              key={marker.id}
              onPress={() => {
                handleSelectMarker(marker.id);
              }}
              style={{
                position: "absolute",
                left: `${String(coords.xPercent)}%`,
                top: `${String(coords.yPercent)}%`,
                transform: "translate(-50%, -50%)",
                minWidth: isCluster ? 30 : 24,
                height: isCluster ? 30 : 24,
                paddingInline: isCluster ? 8 : 6,
                borderRadius: tokens.radii.full,
                borderWidth: 2,
                borderStyle: "solid",
                borderColor: schemeTokens.canvas,
                backgroundColor: isSelected
                  ? schemeTokens.ramps.secondary.step9
                  : schemeTokens.ramps.brand.step9,
                color: schemeTokens.ramps.brand.onSolid,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                zIndex: isSelected ? 3 : 2,
              }}
              testId={testId !== undefined ? `${testId}-marker-${marker.id}` : undefined}
              type="button"
            >
              {isSelected && !reducedMotion ? (
                <Box
                  ariaHidden
                  style={{
                    position: "absolute",
                    inset: -5,
                    borderRadius: tokens.radii.full,
                    borderWidth: 2,
                    borderStyle: "solid",
                    borderColor: schemeTokens.ramps.secondary.step9,
                    pointerEvents: "none",
                    animation: "vx-pulse-ring 1.6s var(--vx-motion-ease-standard) infinite",
                  }}
                />
              ) : null}
              <Box
                key={isSelected ? "selected" : "idle"}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  animation:
                    isSelected && !reducedMotion
                      ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.mono.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    color: schemeTokens.ramps.brand.onSolid,
                    lineHeight: 1,
                  }}
                >
                  {isCluster ? String(marker.clusterCount) : marker.label.charAt(0).toUpperCase()}
                </TextPrimitive>
              </Box>
            </PressablePrimitive>
          );
        })}

        <SurfaceFrame
          radius={tokens.radii.md}
          style={{
            position: "absolute",
            top: tokens.spacing["3"] ?? 12,
            right: tokens.spacing["3"] ?? 12,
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
            ariaLabel="Zoom in map"
            disabled={activeZoom >= maxZoom}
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
              cursor: "pointer",
            }}
            testId={testId !== undefined ? `${testId}-zoom-in` : undefined}
            type="button"
          >
            <StructuralIcon color={schemeTokens.foreground} name="plus" size={14} />
          </PressablePrimitive>

          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.mono.join(", "),
              fontSize: 10,
              color: schemeTokens.foregroundMuted,
            }}
            testId={testId !== undefined ? `${testId}-zoom-level` : undefined}
          >
            {`z${String(activeZoom)}`}
          </TextPrimitive>

          <PressablePrimitive
            ariaLabel="Zoom out map"
            disabled={activeZoom <= minZoom}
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
              cursor: "pointer",
            }}
            testId={testId !== undefined ? `${testId}-zoom-out` : undefined}
            type="button"
          >
            <StructuralIcon color={schemeTokens.foreground} name="minus" size={14} />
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
            <StructuralIcon color={schemeTokens.foreground} name="refresh" size={14} />
          </PressablePrimitive>
        </SurfaceFrame>

        {selectedMarker !== undefined ? (
          <SurfaceFrame
            radius={tokens.radii.md}
            style={{
              position: "absolute",
              left: tokens.spacing["3"] ?? 12,
              right: tokens.spacing["3"] ?? 12,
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
                  fontFamily: config.typography.fontFamily.sans.join(", "),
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
                    fontFamily: config.typography.fontFamily.sans.join(", "),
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
              <StructuralIcon color={schemeTokens.foregroundMuted} name="close" size={14} />
            </PressablePrimitive>
          </SurfaceFrame>
        ) : null}
      </Box>
    </Box>
  );
}
