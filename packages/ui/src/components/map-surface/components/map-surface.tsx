import { useCallback, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { usePinchPanZoom } from "../../../hooks/use-pinch-pan-zoom.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { projectMapPoint } from "../utils/project-map-point.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { MapCoordinate } from "../types/map-coordinate.js";
import type { MapSurfaceProps } from "../types/map-surface-props.js";

interface MapKeyEvent {
  readonly key: string;
  readonly shiftKey?: boolean | undefined;
  readonly preventDefault: () => void;
}

const DEFAULT_MIN_ZOOM = 2;
const DEFAULT_MAX_ZOOM = 18;
const DEFAULT_ZOOM = 11;
const KEYBOARD_PAN_FRACTION = 0.12;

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

  const initialZoom = controlledZoom ?? DEFAULT_ZOOM;
  const isControlledZoom = controlledZoom !== undefined && onZoomChange !== undefined;

  const [uncontrolledZoom, setUncontrolledZoom] = useState<number>(initialZoom);
  const [uncontrolledSelectedId, setUncontrolledSelectedId] = useState<string | null>(
    controlledSelectedId ?? null,
  );
  const [viewCenter, setViewCenter] = useState<MapCoordinate>(center);
  const [hoveredMarkerId, setHoveredMarkerId] = useState<string | null>(null);
  const viewportRef = useRef<{
    readonly getBoundingClientRect?: () => {
      readonly left: number;
      readonly top: number;
      readonly width: number;
      readonly height: number;
    };
  } | null>(null);
  const width = explicitWidth ?? 420;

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
    commitCenter(center);
    if (!isControlledZoom) {
      setUncontrolledZoom(initialZoom);
    }
    onZoomChange?.(initialZoom);
  }, [center, commitCenter, initialZoom, isControlledZoom, onZoomChange, tactile]);

  const lngSpan = 360 / 2 ** activeZoom;
  const latSpan = 180 / 2 ** activeZoom;
  const currentPanX = ((center.lng - viewCenter.lng) / lngSpan) * width;
  const currentPanY = ((viewCenter.lat - center.lat) / latSpan) * height;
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
      const nextLng = center.lng - (nextPanX / Math.max(1, width)) * lngSpan;
      const nextLat = center.lat + (nextPanY / Math.max(1, height)) * latSpan;
      commitCenter({ lat: nextLat, lng: nextLng });
    },
    [center.lat, center.lng, commitCenter, height, latSpan, lngSpan, width],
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
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [explicitWidth, height, style]);

  const backdropTransform = useMemo(() => {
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
      <Box
        onKeyDown={handleKeyDown}
        onWheel={(event) => {
          event.preventDefault();
          updateZoom(event.deltaY < 0 ? activeZoom + 1 : activeZoom - 1);
        }}
        ref={(node) => {
          viewportRef.current = isRectProvider(node) ? node : null;
        }}
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          cursor: isPanning ? "grabbing" : "grab",
          touchAction: "none",
          userSelect: "none",
        }}
        tabIndex={0}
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
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
      </Box>
    </SurfaceFrame>
  );
}
