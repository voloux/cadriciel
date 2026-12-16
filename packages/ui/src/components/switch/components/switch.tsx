import { useCallback, useId, useMemo, useRef, useState } from "react";

import { resolveLogicalDirection } from "@voloux/ui/core";
import { usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveSwitchMetrics } from "../styles/resolve-switch-metrics.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SwitchProps } from "../types/switch-props.js";

function deriveSwitchSurfaceState(
  disabled: boolean,
  loading: boolean,
  activePress: boolean,
  checked: boolean,
  hovered: boolean,
): SurfaceInteractionState {
  if (disabled) {
    return "disabled";
  }
  if (loading) {
    return "loading";
  }
  if (activePress) {
    return "press";
  }
  if (checked) {
    return "selected";
  }
  if (hovered) {
    return "hover";
  }
  return "rest";
}

export function Switch(props: SwitchProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();

  const generatedDescriptionId = useId();
  const [uncontrolledChecked, setUncontrolledChecked] = useState(props.defaultChecked === true);
  const [hovered, setHovered] = useState(false);
  const [activePress, setActivePress] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dragProgress, setDragProgress] = useState<number | null>(null);
  const dragSessionRef = useRef<{
    readonly pointerId: number;
    readonly startX: number;
    readonly initialChecked: boolean;
    dragged: boolean;
    latestProgress: number;
  } | null>(null);
  const suppressNextPressRef = useRef(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const isControlled = props.checked !== undefined;
  const isChecked = props.checked ?? uncontrolledChecked;
  const isDisabled = props.disabled === true;
  const isLoading = props.loading === true;
  const isEffectivelyDisabled = isDisabled || isLoading;
  const size = props.size ?? "md";
  const tone = props.tone ?? "brand";

  const trackBorderInset = 1;
  const metrics = useMemo(
    () => resolveSwitchMetrics(tokens, size, trackBorderInset),
    [tokens, size],
  );
  const pressMotion = usePressMotion({
    pressed: activePress,
    hovered,
    disabled: isEffectivelyDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const surfaceState = deriveSwitchSurfaceState(
    isDisabled,
    isLoading,
    activePress,
    isChecked,
    hovered,
  );

  const { onCheckedChange } = props;
  const resolvedDir = config.layout.direction === "rtl" ? "rtl" : "ltr";
  const isRtl = resolvedDir === "rtl";
  const translateSign = resolveLogicalDirection("end", resolvedDir) === "left" ? -1 : 1;
  const dragEnabled = !isEffectivelyDisabled && config.interaction.gestures.enabled;

  const commitChecked = useCallback(
    (next: boolean): void => {
      if (!isControlled) {
        setUncontrolledChecked(next);
      }
      tactile.trigger("impactLight");
      if (onCheckedChange !== undefined) {
        onCheckedChange(next);
      }
    },
    [isControlled, onCheckedChange, tactile],
  );

  const handlePress = useCallback((): void => {
    if (suppressNextPressRef.current) {
      suppressNextPressRef.current = false;
      return;
    }
    if (isEffectivelyDisabled) {
      return;
    }
    commitChecked(!isChecked);
  }, [commitChecked, isChecked, isEffectivelyDisabled]);

  const handleTrackPointerDown = useCallback(
    (event: { readonly pointerId?: number | undefined; readonly clientX: number }): void => {
      if (!dragEnabled) {
        return;
      }
      dragSessionRef.current = {
        pointerId: event.pointerId ?? 1,
        startX: event.clientX,
        initialChecked: isChecked,
        dragged: false,
        latestProgress: isChecked ? 1 : 0,
      };
    },
    [dragEnabled, isChecked],
  );

  const handleTrackPointerMove = useCallback(
    (event: {
      readonly pointerId?: number | undefined;
      readonly clientX: number;
      readonly currentTarget?: unknown;
    }): void => {
      const session = dragSessionRef.current;
      if (!dragEnabled || session === null || session.pointerId !== (event.pointerId ?? 1)) {
        return;
      }
      const deltaX = (event.clientX - session.startX) * translateSign;
      if (!session.dragged) {
        if (Math.abs(deltaX) < 4) {
          return;
        }
        session.dragged = true;
        safeSetPointerCapture(event.currentTarget, session.pointerId);
      }
      const base = session.initialChecked ? 1 : 0;
      const nextProgress = Math.max(
        0,
        Math.min(1, base + deltaX / Math.max(1, metrics.translateDistance)),
      );
      session.latestProgress = nextProgress;
      setDragProgress(nextProgress);
    },
    [dragEnabled, metrics.translateDistance, translateSign],
  );

  const handleTrackPointerEnd = useCallback(
    (event: {
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
    }): void => {
      const session = dragSessionRef.current;
      if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
        return;
      }
      if (session.dragged) {
        safeReleasePointerCapture(event.currentTarget, session.pointerId);
        suppressNextPressRef.current = true;
        const nextChecked = session.latestProgress >= 0.5;
        if (nextChecked !== session.initialChecked) {
          commitChecked(nextChecked);
        }
      }
      dragSessionRef.current = null;
      setDragProgress(null);
    },
    [commitChecked],
  );

  const handlePressIn = useCallback((): void => {
    // A drag that ended without a click (touch drag, pointercancel) must not swallow this press.
    suppressNextPressRef.current = false;
    if (!isEffectivelyDisabled) {
      setActivePress(true);
    }
  }, [isEffectivelyDisabled]);

  const handlePressOut = useCallback((): void => {
    setActivePress(false);
  }, []);

  const handleHoverIn = useCallback((): void => {
    if (!isEffectivelyDisabled) {
      setHovered(true);
    }
  }, [isEffectivelyDisabled]);

  const handleHoverOut = useCallback((): void => {
    setHovered(false);
    setActivePress(false);
  }, []);

  const handleFocus = useCallback((): void => {
    setFocused(shouldShowFocusRing());
  }, [shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
    setActivePress(false);
  }, []);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: props.description !== undefined ? "flex-start" : "center",
      gap: tokens.spacing["2.5"] ?? 10,
      padding: 0,
      margin: 0,
      borderWidth: 0,
      backgroundColor: "transparent",
      textAlign: "start",
      opacity: isDisabled ? 0.55 : 1,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.description, props.style, tokens.spacing, isDisabled]);

  const descriptionId =
    props.ariaDescribedBy ?? (props.description !== undefined ? generatedDescriptionId : undefined);
  const visualChecked = dragProgress !== null ? dragProgress >= 0.5 : isChecked;
  const effectiveProgress = dragProgress ?? (isChecked ? 1 : 0);
  const thumbTranslateX = effectiveProgress * metrics.translateDistance * translateSign;
  const thumbTransformOrigin = (visualChecked ? !isRtl : isRtl) ? "right center" : "left center";

  const uncheckedTrackBg = hovered
    ? schemeTokens.ramps.neutral.step5
    : schemeTokens.ramps.neutral.step4;

  const switchShape = config.defaults.switch.shape;
  let trackRadius = tokens.radii.full;
  let thumbRadius = tokens.radii.full;
  if (switchShape === "rounded") {
    trackRadius = tokens.radii.sm;
    thumbRadius = Math.max(2, tokens.radii.xs);
  } else if (switchShape === "sharp") {
    trackRadius = 0;
    thumbRadius = 0;
  }

  return (
    <PressablePrimitive
      ariaChecked={isChecked}
      ariaDescribedBy={descriptionId}
      ariaLabel={props.ariaLabel}
      disabled={isEffectivelyDisabled}
      id={props.id}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onKeyDown={() => {
        suppressNextPressRef.current = false;
      }}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      ref={props.ref}
      role="switch"
      style={rootStyle}
      suppressDefaultFocusRing
      testId={props.testId}
      type="button"
    >
      <Box
        as="span"
        onLostPointerCapture={handleTrackPointerEnd}
        onPointerCancel={handleTrackPointerEnd}
        onPointerDown={handleTrackPointerDown}
        onPointerMove={handleTrackPointerMove}
        onPointerUp={handleTrackPointerEnd}
        style={{
          display: "inline-flex",
          flexShrink: 0,
          touchAction: dragEnabled ? "none" : undefined,
        }}
      >
        <SurfaceFrame
          as="span"
          emphasis={visualChecked ? "solid" : "soft"}
          focused={focused}
          padding={metrics.trackPadding}
          radius={trackRadius}
          state={surfaceState}
          style={{
            display: "inline-flex",
            alignItems: "center",
            width: metrics.trackWidth,
            height: metrics.trackHeight,
            boxSizing: "border-box",
            flexShrink: 0,
            marginTop: props.description !== undefined ? 2 : 0,
            borderWidth: trackBorderInset,
            borderStyle: "solid",
            borderColor: visualChecked ? "transparent" : schemeTokens.ramps.neutral.step6,
            backgroundColor: visualChecked ? undefined : uncheckedTrackBg,
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          }}
          suppressTransform
          tier={visualChecked ? "raised" : "recessed"}
          tone={visualChecked ? tone : "neutral"}
        >
          <Box
            as="span"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: metrics.thumbSize,
              height: metrics.thumbSize,
              borderRadius: thumbRadius,
              borderWidth: 0,
              boxSizing: "border-box",
              backgroundColor: visualChecked
                ? schemeTokens.ramps[tone].onSolid
                : schemeTokens.ramps.neutral.step1,
              boxShadow:
                config.surface.elevation.model === "none"
                  ? undefined
                  : "0 1px 2px rgba(0, 0, 0, 0.2)",
              transformOrigin: thumbTransformOrigin,
              transform: `translate3d(${thumbTranslateX}px, 0, 0) scale(${pressMotion.scale}) scaleX(${activePress && dragProgress === null && !isEffectivelyDisabled && !reducedMotion ? 1.18 : 1})`,
              transition:
                reducedMotion || dragProgress !== null
                  ? undefined
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
          >
            {isLoading ? (
              <Box
                ariaHidden
                as="span"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  animation: reducedMotion ? undefined : "vx-spin 0.9s linear infinite",
                }}
              >
                <Icon
                  color={
                    visualChecked ? schemeTokens.ramps[tone].step9 : schemeTokens.foregroundMuted
                  }
                  name="arrow-clockwise"
                  size={metrics.iconSize}
                />
              </Box>
            ) : null}
          </Box>
        </SurfaceFrame>
      </Box>

      {props.label !== undefined || props.description !== undefined ? (
        <Box
          as="span"
          style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["0.5"] ?? 2 }}
        >
          {props.label !== undefined ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: metrics.fontSize,
                lineHeight: `${metrics.lineHeight}px`,
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: schemeTokens.foreground,
              }}
            >
              {props.label}
            </TextPrimitive>
          ) : null}
          {props.description !== undefined ? (
            <TextPrimitive
              as="span"
              id={generatedDescriptionId}
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${tokens.typography.sm.lineHeight}px`,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {props.description}
            </TextPrimitive>
          ) : null}
        </Box>
      ) : null}
    </PressablePrimitive>
  );
}
