import { useCallback, useEffect, useMemo } from "react";

import { NestedEventGuard, useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MeasuredView,
  MediaPrimitive,
  PressablePrimitive,
  ScrimCutout,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useDoubleTap } from "../../../hooks/use-double-tap/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { usePinchPanZoom } from "../../../hooks/use-pinch-pan-zoom/index.js";
import { useResizeHandle } from "../../../hooks/use-resize-handle/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { imageCropCorners } from "../constants/image_crop_corners.js";
import { imageCropperDefaults } from "../constants/image_cropper_defaults.js";
import { ImageCropperController } from "../controllers/image_cropper_controller.js";
import { ImageCropperStyleResolver } from "../styles/image_cropper_style_resolver.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { ImageCropperProps } from "../types/image_cropper_props.js";
import type { ImageCropperState } from "../types/image_cropper_state.js";

export function ImageCropper(props: ImageCropperProps): ReactElement {
  const {
    src,
    alt,
    aspectRatio = 1,
    circularMask = false,
    zoom: controlledZoom,
    rotation: controlledRotation,
    straightenAngle: controlledStraighten,
    minZoom = imageCropperDefaults.minZoom,
    maxZoom = imageCropperDefaults.maxZoom,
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
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const resizingEnabled = config.interaction.resizing.enabled;
  const showDimensionHud = config.interaction.resizing.showDimensionHud;
  const doubleClickReset = config.interaction.resizing.doubleClickReset;
  const resizeSnapPx = Math.max(0, config.interaction.resizing.snapToGridPx);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const [state, controller] = useMvcController<ImageCropperState, ImageCropperController>(
    () =>
      new ImageCropperController({
        aspectRatio,
        circularMask,
        zoom: controlledZoom,
        rotation: controlledRotation,
        straightenAngle: controlledStraighten,
        minZoom,
        maxZoom,
        resizeSnapPx,
        reducedMotion,
      }),
    (activeController) => {
      activeController.syncOptions({
        aspectRatio,
        circularMask,
        zoom: controlledZoom,
        rotation: controlledRotation,
        straightenAngle: controlledStraighten,
        minZoom,
        maxZoom,
        resizeSnapPx,
        reducedMotion,
      });
    },
  );

  useEffect(() => {
    controller.reportAdjustedCrop(onCropChange);
  });

  const pinchPan = usePinchPanZoom({
    zoom: state.activeZoom,
    minZoom: state.minZoom,
    maxZoom: state.maxZoom,
    panX: state.offsetX,
    panY: state.offsetY,
    onZoomChange: (nextZoom) => {
      controller.applyZoom(nextZoom, onCropChange);
    },
    onPanChange: (nextX, nextY) => {
      controller.handlePanChange(nextX, nextY, onCropChange);
    },
    limitPan: (pan, zoom) => controller.limitPan(pan, zoom),
    onDoubleTap: (_clientX, _clientY, anchor) => {
      controller.handleDoubleTapViewport(onCropChange, anchor);
    },
  });

  const viewportDoubleTap = useDoubleTap({
    enabled: !pinchPan.isEnabled,
    onDoubleTap: () => {
      controller.handleDoubleTapViewport(onCropChange);
    },
  });

  const frameResizeHandle = useResizeHandle({
    orientation: "horizontal",
    size: state.cropWidthPx,
    minSize: imageCropperDefaults.minCropDim,
    maxSize: Math.max(
      imageCropperDefaults.minCropDim,
      state.stageWidth - imageCropperDefaults.cropInset * 2,
    ),
    defaultSize: Math.max(
      imageCropperDefaults.minCropDim,
      state.stageWidth - imageCropperDefaults.cropInset * 2,
    ),
    enabled: resizingEnabled,
    onSizeChange: (nextWidth) => {
      controller.applyFrameWidthResize(nextWidth, onCropChange);
    },
  });

  const cornerHitSize = Math.max(20, frameResizeHandle.hitWidthPx);
  const isDragging = pinchPan.isPanning || pinchPan.isPinching;
  const isActiveManipulation =
    state.isManipulating || isDragging || state.isResizingFrame || frameResizeHandle.isResizing;

  const handleStageMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.handleStageMeasure(rect);
    },
    [controller],
  );

  const styles = useMemo(
    () =>
      ImageCropperStyleResolver.resolve({
        tokens,
        config,
        scheme,
        state,
        isDragging,
        isActiveManipulation,
        style,
      }),
    [tokens, config, scheme, state, isDragging, isActiveManipulation, style],
  );

  const focusControl = useCallback(
    (controlId: string): void => {
      controller.setFocusedControl(shouldShowFocusRing() ? controlId : null);
    },
    [controller, shouldShowFocusRing],
  );

  return (
    <Box
      ariaLabel={ariaLabel ?? `Crop image: ${alt}`}
      id={id}
      ref={ref}
      role="region"
      style={styles.rootStyle}
      testId={testId}
    >
      <SurfaceFrame radius={tokens.radii.md} style={styles.stageFrameStyle} tier="recessed">
        <MeasuredView
          onMeasure={handleStageMeasure}
          style={styles.measuredStyle}
          testId={testId !== undefined ? `${testId}-stage` : undefined}
        >
          <Box
            ariaLabel="Image position. Arrow keys pan, plus and minus zoom, 0 resets."
            onBlur={() => {
              controller.setViewportFocused(false);
            }}
            onClick={(event) => {
              // A double click on a corner resets the frame.
              if (!NestedEventGuard.isFromControl(event)) {
                viewportDoubleTap.handleTap(event);
              }
            }}
            onFocus={(event) => {
              controller.handleViewportFocus(event, shouldShowFocusRing());
            }}
            onKeyDown={(event) => {
              // A key shows the ring of a picture that a press has focused.
              if (shouldShowFocusRing()) {
                controller.handleViewportFocus(event, true);
              }
              controller.handleViewportKeyDown(event, onCropChange, (haptic) => {
                tactile.trigger(haptic);
              });
            }}
            onLostPointerCapture={pinchPan.handlers.onLostPointerCapture}
            onPointerCancel={pinchPan.handlers.onPointerCancel}
            onPointerDown={pinchPan.handlers.onPointerDown}
            onPointerMove={pinchPan.handlers.onPointerMove}
            onPointerUp={pinchPan.handlers.onPointerUp}
            onWheel={pinchPan.handlers.onWheel}
            role="application"
            style={styles.viewportStyle}
            tabIndex={0}
            testId={testId !== undefined ? `${testId}-viewport` : undefined}
          >
            <Box
              style={styles.transformStyle}
              testId={testId !== undefined ? `${testId}-transform` : undefined}
            >
              <MediaPrimitive
                alt={alt}
                height="100%"
                objectFit="cover"
                onLoad={(naturalSize) => {
                  controller.handlePictureLoad(naturalSize);
                }}
                src={src}
                style={styles.imageStyle}
                testId={testId !== undefined ? `${testId}-image` : undefined}
                width="100%"
              />
            </Box>

            <ScrimCutout
              color={styles.scrimColor}
              style={styles.maskStyle}
              testId={testId !== undefined ? `${testId}-mask` : undefined}
            >
              {state.circularMask
                ? null
                : imageCropCorners.map(({ corner, label, cursor }) => {
                    const handleId = `handle-${corner}`;
                    return (
                      <Box
                        ariaLabel={label}
                        ariaValueMax={Math.max(
                          imageCropperDefaults.minCropDim,
                          state.stageWidth - imageCropperDefaults.cropInset * 2,
                        )}
                        ariaValueMin={imageCropperDefaults.minCropDim}
                        ariaValueNow={state.cropWidthPx}
                        ariaValueText={`${String(state.cropWidthPx)} by ${String(state.cropHeightPx)} pixels`}
                        key={corner}
                        onBlur={() => {
                          controller.setFocusedControl(null);
                        }}
                        onDoubleClick={() => {
                          controller.handleCornerDoubleClick(
                            resizingEnabled,
                            doubleClickReset,
                            onCropChange,
                            (haptic) => {
                              tactile.trigger(haptic);
                            },
                          );
                        }}
                        onFocus={() => {
                          focusControl(handleId);
                        }}
                        onKeyDown={(event) => {
                          if (shouldShowFocusRing()) {
                            controller.setFocusedControl(handleId);
                          }
                          controller.handleCornerKeyDown(
                            corner,
                            event,
                            resizingEnabled,
                            onCropChange,
                            (haptic) => {
                              tactile.trigger(haptic);
                            },
                          );
                        }}
                        onLostPointerCapture={(event) => {
                          controller.handleCornerPointerEnd(event, onCropChange);
                        }}
                        onPointerCancel={(event) => {
                          controller.handleCornerPointerEnd(event, onCropChange);
                        }}
                        onPointerDown={(event) => {
                          controller.handleCornerPointerDown(
                            corner,
                            event,
                            resizingEnabled,
                            (haptic) => {
                              tactile.trigger(haptic);
                            },
                          );
                        }}
                        onPointerMove={(event) => {
                          controller.handleCornerPointerMove(event, resizingEnabled, (haptic) => {
                            tactile.trigger(haptic);
                          });
                        }}
                        onPointerUp={(event) => {
                          controller.handleCornerPointerEnd(event, onCropChange);
                        }}
                        role="slider"
                        style={ImageCropperStyleResolver.resolveCornerHandleStyle({
                          tokens,
                          corner,
                          cursor,
                          cornerHitSize,
                          resizingEnabled,
                          focused: state.focusedControl === handleId,
                          focusRingShadow: styles.focusRingShadow,
                        })}
                        tabIndex={resizingEnabled ? 0 : undefined}
                        testId={testId !== undefined ? `${testId}-handle-${corner}` : undefined}
                      >
                        <Box
                          ariaHidden
                          style={ImageCropperStyleResolver.resolveCornerBracketStyle({
                            tokens,
                            corner,
                            handleBracketColor: styles.handleBracketColor,
                          })}
                        />
                      </Box>
                    );
                  })}
            </ScrimCutout>

            {(state.isResizingFrame || frameResizeHandle.showHud) && showDimensionHud ? (
              <Box
                ariaLive="polite"
                role="status"
                style={styles.dimensionHudStyle}
                testId={testId !== undefined ? `${testId}-dimension-hud` : undefined}
              >
                <TextPrimitive as="span" style={styles.dimensionHudTextStyle}>
                  {`${String(state.cropWidthPx)} × ${String(state.cropHeightPx)}`}
                </TextPrimitive>
              </Box>
            ) : null}

            {isActiveManipulation ? (
              <Box
                ariaHidden
                style={styles.gridOverlayStyle}
                testId={testId !== undefined ? `${testId}-grid` : undefined}
              >
                <VectorCanvas
                  ariaHidden
                  height={state.stageHeight}
                  paths={styles.ruleOfThirdsPaths}
                  style={styles.gridCanvasStyle}
                  viewBox="0 0 100 100"
                  width={state.stageWidth}
                />
              </Box>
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
      </SurfaceFrame>

      <SurfaceFrame radius={tokens.radii.md} style={styles.toolbarStyle} tier="raised">
        <Box style={styles.toolbarGroupStyle}>
          <PressablePrimitive
            ariaDisabled={state.activeZoom <= state.minZoom}
            ariaLabel="Zoom out"
            onBlur={() => {
              controller.setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("zoom-out");
            }}
            onHoverIn={() => {
              controller.setHoveredControl("zoom-out");
            }}
            onHoverOut={() => {
              controller.setHoveredControl(null);
            }}
            onPress={() => {
              controller.handleZoomDelta(-imageCropperDefaults.zoomStep, onCropChange, (haptic) => {
                tactile.trigger(haptic);
              });
            }}
            style={ImageCropperStyleResolver.resolveControlButtonStyle({
              tokens,
              scheme,
              state,
              focusRingShadow: styles.focusRingShadow,
              controlId: "zoom-out",
              disabled: state.activeZoom <= state.minZoom,
            })}
            testId={testId !== undefined ? `${testId}-zoom-out` : undefined}
            type="button"
          >
            <Icon color={styles.foregroundColor} name="dash-lg" size="sm" />
          </PressablePrimitive>

          <TextPrimitive
            as="span"
            style={styles.zoomValueStyle}
            testId={testId !== undefined ? `${testId}-zoom-value` : undefined}
          >
            {`${String(Math.round(state.activeZoom * 100))}%`}
          </TextPrimitive>

          <PressablePrimitive
            ariaDisabled={state.activeZoom >= state.maxZoom}
            ariaLabel="Zoom in"
            onBlur={() => {
              controller.setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("zoom-in");
            }}
            onHoverIn={() => {
              controller.setHoveredControl("zoom-in");
            }}
            onHoverOut={() => {
              controller.setHoveredControl(null);
            }}
            onPress={() => {
              controller.handleZoomDelta(imageCropperDefaults.zoomStep, onCropChange, (haptic) => {
                tactile.trigger(haptic);
              });
            }}
            style={ImageCropperStyleResolver.resolveControlButtonStyle({
              tokens,
              scheme,
              state,
              focusRingShadow: styles.focusRingShadow,
              controlId: "zoom-in",
              disabled: state.activeZoom >= state.maxZoom,
            })}
            testId={testId !== undefined ? `${testId}-zoom-in` : undefined}
            type="button"
          >
            <Icon color={styles.foregroundColor} name="plus-lg" size="sm" />
          </PressablePrimitive>
        </Box>

        <Box style={styles.toolbarGroupStyle}>
          <PressablePrimitive
            ariaLabel="Rotate 90 degrees"
            onBlur={() => {
              controller.setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("rotate");
            }}
            onHoverIn={() => {
              controller.setHoveredControl("rotate");
            }}
            onHoverOut={() => {
              controller.setHoveredControl(null);
            }}
            onPress={() => {
              controller.handleRotate90(onCropChange, (haptic) => {
                tactile.trigger(haptic);
              });
            }}
            style={ImageCropperStyleResolver.resolveControlButtonStyle({
              tokens,
              scheme,
              state,
              focusRingShadow: styles.focusRingShadow,
              controlId: "rotate",
            })}
            testId={testId !== undefined ? `${testId}-rotate` : undefined}
            type="button"
          >
            <Icon color={styles.foregroundColor} name="arrow-clockwise" size="sm" />
          </PressablePrimitive>

          <PressablePrimitive
            ariaLabel="Straighten counter-clockwise"
            onBlur={() => {
              controller.setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("straighten-left");
            }}
            onHoverIn={() => {
              controller.setHoveredControl("straighten-left");
            }}
            onHoverOut={() => {
              controller.setHoveredControl(null);
            }}
            onPress={() => {
              controller.handleStraightenDelta(
                -imageCropperDefaults.straightenStep,
                onCropChange,
                (haptic) => {
                  tactile.trigger(haptic);
                },
              );
            }}
            style={ImageCropperStyleResolver.resolveControlButtonStyle({
              tokens,
              scheme,
              state,
              focusRingShadow: styles.focusRingShadow,
              controlId: "straighten-left",
            })}
            testId={testId !== undefined ? `${testId}-straighten-left` : undefined}
            type="button"
          >
            <TextPrimitive as="span" style={styles.monoBtnTextStyle}>
              -5°
            </TextPrimitive>
          </PressablePrimitive>

          <PressablePrimitive
            ariaLabel="Straighten clockwise"
            onBlur={() => {
              controller.setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("straighten-right");
            }}
            onHoverIn={() => {
              controller.setHoveredControl("straighten-right");
            }}
            onHoverOut={() => {
              controller.setHoveredControl(null);
            }}
            onPress={() => {
              controller.handleStraightenDelta(
                imageCropperDefaults.straightenStep,
                onCropChange,
                (haptic) => {
                  tactile.trigger(haptic);
                },
              );
            }}
            style={ImageCropperStyleResolver.resolveControlButtonStyle({
              tokens,
              scheme,
              state,
              focusRingShadow: styles.focusRingShadow,
              controlId: "straighten-right",
            })}
            testId={testId !== undefined ? `${testId}-straighten-right` : undefined}
            type="button"
          >
            <TextPrimitive as="span" style={styles.monoBtnTextStyle}>
              +5°
            </TextPrimitive>
          </PressablePrimitive>

          <PressablePrimitive
            ariaLabel="Reset crop"
            onBlur={() => {
              controller.setFocusedControl(null);
            }}
            onFocus={() => {
              focusControl("reset");
            }}
            onHoverIn={() => {
              controller.setHoveredControl("reset");
            }}
            onHoverOut={() => {
              controller.setHoveredControl(null);
            }}
            onPress={() => {
              controller.handleReset(onCropChange, (haptic) => {
                tactile.trigger(haptic);
              });
            }}
            style={ImageCropperStyleResolver.resolveControlButtonStyle({
              tokens,
              scheme,
              state,
              focusRingShadow: styles.focusRingShadow,
              controlId: "reset",
            })}
            testId={testId !== undefined ? `${testId}-reset` : undefined}
            type="button"
          >
            <TextPrimitive as="span" style={styles.resetTextStyle}>
              Reset
            </TextPrimitive>
          </PressablePrimitive>
        </Box>
      </SurfaceFrame>
    </Box>
  );
}
