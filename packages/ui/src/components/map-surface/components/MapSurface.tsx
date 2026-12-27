import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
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

import { useDoubleTap } from "../../../hooks/use-double-tap/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { usePinchPanZoom } from "../../../hooks/use-pinch-pan-zoom/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { ComponentTokenOverrideResolver, MinimumWidth } from "../../../shared/index.js";
import { mapSurfaceDefaults } from "../constants/map_surface_defaults.js";
import { MapSurfaceController } from "../controllers/map_surface_controller.js";
import { MapSurfaceStyleResolver } from "../styles/map_surface_style_resolver.js";
import { projectMapPoint } from "../utils/project_map_point.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { MapSurfaceProps } from "../types/map_surface_props.js";
import type { MapSurfaceState } from "../types/map_surface_state.js";

export function MapSurface(props: MapSurfaceProps): ReactElement {
  const {
    center,
    zoom: controlledZoom,
    minZoom = mapSurfaceDefaults.minZoom,
    maxZoom = mapSurfaceDefaults.maxZoom,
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
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const wheelZoomEnabled =
    config.interaction.gestures.enabled && config.interaction.gestures.pinchZoom;

  const [state, controller] = useMvcController<MapSurfaceState, MapSurfaceController>(
    () =>
      new MapSurfaceController({
        center,
        zoom: controlledZoom,
        hasOnZoomChange: onZoomChange !== undefined,
        minZoom,
        maxZoom,
        selectedMarkerId: controlledSelectedId,
        explicitWidth,
        height,
        reducedMotion,
        wheelZoomEnabled,
      }),
    (activeController) => {
      activeController.syncOptions({
        center,
        zoom: controlledZoom,
        hasOnZoomChange: onZoomChange !== undefined,
        minZoom,
        maxZoom,
        selectedMarkerId: controlledSelectedId,
        explicitWidth,
        height,
        reducedMotion,
        wheelZoomEnabled,
      });
    },
  );

  const handleViewportMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.handleViewportMeasure(rect);
    },
    [controller],
  );

  const handleDoubleTapMap = useCallback(
    (clientX: number, clientY: number): void => {
      controller.handleDoubleTapMap(clientX, clientY, { onCenterChange, onZoomChange });
    },
    [controller, onCenterChange, onZoomChange],
  );

  const pinchPan = usePinchPanZoom({
    zoom: state.zoomScaleValue,
    minZoom: 1,
    maxZoom: state.maxScaleValue,
    panX: state.currentPanX,
    panY: state.currentPanY,
    onZoomChange: (nextScale) => {
      controller.handlePinchScaleChange(nextScale, onZoomChange);
    },
    onPanChange: (nextPanX, nextPanY, nextScale) => {
      controller.handlePinchPanChange(nextPanX, nextPanY, onCenterChange, nextScale);
    },
    snapZoom: (nextScale) => controller.snapPinchScale(nextScale),
    onDoubleTap: handleDoubleTapMap,
  });

  const viewportDoubleTap = useDoubleTap({
    enabled: !pinchPan.isEnabled,
    onDoubleTap: (_zone, point) => {
      handleDoubleTapMap(point.clientX, point.clientY);
    },
  });

  const isPanning = pinchPan.isPanning || pinchPan.isPinching;

  const selectedMarker = useMemo(
    () =>
      state.activeSelectedId !== null
        ? markers.find((m) => m.id === state.activeSelectedId)
        : undefined,
    [state.activeSelectedId, markers],
  );

  const styles = useMemo(
    () =>
      MapSurfaceStyleResolver.resolve({
        tokens,
        config,
        scheme,
        state,
        explicitWidth,
        isPanning,
        style,
      }),
    [tokens, config, scheme, state, explicitWidth, isPanning, style],
  );

  return (
    <SurfaceFrame
      ariaLabel={ariaLabel ?? `Interactive map (${scheme} theme)`}
      id={id}
      radius={tokens.radii.lg}
      ref={ref}
      role="region"
      style={styles.rootStyle}
      testID={testId}
      tier="raised"
    >
      <MeasuredView onMeasure={handleViewportMeasure} style={styles.measuredStyle}>
        <Box
          ariaLabel="Map view. Arrow keys pan, plus and minus zoom."
          onBlur={() => {
            controller.setViewportFocused(false);
          }}
          onFocus={(event) => {
            controller.handleViewportFocus(event, shouldShowFocusRing());
          }}
          onKeyDown={(event) => {
            // A key shows the ring of a map that a press has focused.
            if (shouldShowFocusRing()) {
              controller.handleViewportFocus(event, true);
            }
            controller.handleKeyDown(event, {
              onCenterChange,
              onZoomChange,
              onHaptic: (haptic) => {
                tactile.trigger(haptic);
              },
            });
          }}
          onWheel={(event) => {
            controller.handleWheel(event, {
              onCenterChange,
              onZoomChange,
              onHaptic: (haptic) => {
                tactile.trigger(haptic);
              },
            });
          }}
          ref={(node) => {
            controller.setViewportNode(node);
          }}
          role="application"
          style={styles.viewportStyle}
          tabIndex={0}
          testId={testId !== undefined ? `${testId}-viewport` : undefined}
        >
          <Box
            onClick={(event) => {
              viewportDoubleTap.handleTap(event);
            }}
            onLostPointerCapture={pinchPan.handlers.onLostPointerCapture}
            onPointerCancel={pinchPan.handlers.onPointerCancel}
            onPointerDown={pinchPan.handlers.onPointerDown}
            onPointerMove={pinchPan.handlers.onPointerMove}
            onPointerUp={pinchPan.handlers.onPointerUp}
            style={styles.gestureStyle}
          >
            <Box style={styles.backdropStyle}>
              <VectorCanvas
                ariaHidden
                height={state.height * 3}
                paths={styles.mapGridPaths}
                style={styles.canvasStyle}
                testId={testId !== undefined ? `${testId}-canvas` : undefined}
                width={state.width * 3}
              />
            </Box>
          </Box>

          {markers.map((marker) => {
            const coords = projectMapPoint({
              point: { lat: marker.lat, lng: marker.lng },
              center: state.viewCenter,
              zoom: state.activeZoom,
            });
            const isSelected = marker.id === state.activeSelectedId;
            const isHovered = marker.id === state.hoveredMarkerId;
            const isCluster = marker.clusterCount !== undefined && marker.clusterCount > 1;
            const markerStyles = MapSurfaceStyleResolver.resolveMarkerStyles({
              tokens,
              config,
              scheme,
              state,
              xPercent: coords.xPercent,
              yPercent: coords.yPercent,
              isSelected,
              isHovered,
              isCluster,
            });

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
                  controller.setHoveredMarkerId(marker.id);
                }}
                onHoverOut={() => {
                  controller.clearHoveredMarkerIdIf(marker.id);
                }}
                onPress={() => {
                  controller.handleSelectMarker(marker.id, markers, {
                    onSelectMarker,
                    onCenterChange,
                    onHaptic: (haptic) => {
                      tactile.trigger(haptic);
                    },
                  });
                }}
                style={markerStyles.buttonStyle}
                testId={testId !== undefined ? `${testId}-marker-${marker.id}` : undefined}
                type="button"
              >
                <TextPrimitive as="span" style={markerStyles.textStyle}>
                  {isCluster ? String(marker.clusterCount) : marker.label.charAt(0).toUpperCase()}
                </TextPrimitive>
              </PressablePrimitive>
            );
          })}

          <SurfaceFrame
            radius={tokens.radii.md}
            style={styles.controlsContainerStyle}
            testID={testId !== undefined ? `${testId}-controls` : undefined}
            tier="floating"
          >
            <PressablePrimitive
              ariaDisabled={state.activeZoom >= state.maxZoom}
              ariaLabel="Zoom in map"
              onPress={() => {
                controller.updateZoom(state.activeZoom + 1, onZoomChange, (haptic) => {
                  tactile.trigger(haptic);
                });
              }}
              style={styles.zoomInStyle}
              testId={testId !== undefined ? `${testId}-zoom-in` : undefined}
              type="button"
            >
              <Icon color={styles.foregroundColor} name="plus-lg" size="sm" />
            </PressablePrimitive>

            <TextPrimitive
              as="span"
              style={styles.zoomLevelStyle}
              testId={testId !== undefined ? `${testId}-zoom-level` : undefined}
            >
              {`z${String(state.activeZoom)}`}
            </TextPrimitive>

            <PressablePrimitive
              ariaDisabled={state.activeZoom <= state.minZoom}
              ariaLabel="Zoom out map"
              onPress={() => {
                controller.updateZoom(state.activeZoom - 1, onZoomChange, (haptic) => {
                  tactile.trigger(haptic);
                });
              }}
              style={styles.zoomOutStyle}
              testId={testId !== undefined ? `${testId}-zoom-out` : undefined}
              type="button"
            >
              <Icon color={styles.foregroundColor} name="dash-lg" size="sm" />
            </PressablePrimitive>

            <PressablePrimitive
              ariaLabel="Recenter map"
              onPress={() => {
                controller.handleRecenter({
                  onCenterChange,
                  onZoomChange,
                  onHaptic: (haptic) => {
                    tactile.trigger(haptic);
                  },
                });
              }}
              style={styles.recenterStyle}
              testId={testId !== undefined ? `${testId}-recenter` : undefined}
              type="button"
            >
              <Icon color={styles.foregroundColor} name="arrow-clockwise" size="sm" />
            </PressablePrimitive>
          </SurfaceFrame>

          {selectedMarker !== undefined ? (
            <SurfaceFrame
              radius={ComponentTokenOverrideResolver.resolveRadius(
                tokens,
                "popoverRadius",
                tokens.radii.md,
              )}
              style={styles.detailCardStyle}
              testID={testId !== undefined ? `${testId}-detail-card` : undefined}
              tier="floating"
            >
              <Box style={styles.detailColumnStyle}>
                <TextPrimitive as="span" style={styles.detailTitleStyle}>
                  {selectedMarker.label}
                </TextPrimitive>
                {selectedMarker.description !== undefined ? (
                  <TextPrimitive as="span" style={styles.detailDescriptionStyle}>
                    {selectedMarker.description}
                  </TextPrimitive>
                ) : null}
                <TextPrimitive as="span" dir="ltr" style={styles.detailCoordsStyle}>
                  {`${selectedMarker.lat.toFixed(4)}, ${selectedMarker.lng.toFixed(4)}`}
                </TextPrimitive>
              </Box>

              <PressablePrimitive
                ariaLabel="Close marker details"
                onPress={() => {
                  controller.handleSelectMarker(null, markers, {
                    onSelectMarker,
                    onCenterChange,
                    onHaptic: (haptic) => {
                      tactile.trigger(haptic);
                    },
                  });
                }}
                style={styles.detailCloseStyle}
                testId={testId !== undefined ? `${testId}-detail-close` : undefined}
                type="button"
              >
                <Icon color={styles.mutedColor} name="x-lg" size="sm" />
              </PressablePrimitive>
            </SurfaceFrame>
          ) : null}

          {state.viewportFocused ? (
            <Box
              ariaHidden
              style={styles.focusRingStyle}
              testId={testId !== undefined ? `${testId}-focus-ring` : undefined}
            />
          ) : null}
        </Box>
      </MeasuredView>
      <MinimumWidth width={280} />
    </SurfaceFrame>
  );
}
