import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive, useClipboard } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveButtonMetrics } from "../../button/styles/resolve-button-metrics.js";
import { resolveButtonTextStyle } from "../../button/styles/resolve-button-text-style.js";

import type { ReactElement } from "react";

import type { BootstrapIconName, PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { CopyButtonProps } from "../types/copy-button-props.js";

const DEFAULT_COOLDOWN_MS = 1800;

export function CopyButton(props: CopyButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const cooldownMs = props.cooldownMs ?? DEFAULT_COOLDOWN_MS;
  const { copied, copy } = useClipboard(cooldownMs);

  const [copyFailed, setCopyFailed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (errorTimerRef.current !== null) {
        clearTimeout(errorTimerRef.current);
      }
    },
    [],
  );

  const size = props.size ?? "md";
  const emphasis = props.emphasis ?? config.defaults.button.emphasis;
  const baseTone = props.tone ?? "neutral";
  const isDisabled = props.disabled === true;
  const metrics = useMemo(
    () =>
      resolveButtonMetrics(tokens, size, config.typography.baseSize, config.defaults.button.shape),
    [tokens, size, config.typography.baseSize, config.defaults.button.shape],
  );
  const textStyle = resolveButtonTextStyle(config, metrics.letterSpacing);

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });

  const { value, onCopy, onError } = props;

  const scheduleErrorReset = useCallback((): void => {
    if (errorTimerRef.current !== null) {
      clearTimeout(errorTimerRef.current);
    }
    errorTimerRef.current = setTimeout(() => {
      setCopyFailed(false);
      errorTimerRef.current = null;
    }, cooldownMs);
  }, [cooldownMs]);

  const handlePress = useCallback((): void => {
    if (isDisabled) {
      return;
    }

    const executeCopy = async (): Promise<void> => {
      try {
        const resolved = typeof value === "function" ? await value() : value;
        const ok = await copy(resolved);
        if (ok) {
          setCopyFailed(false);
          haptics.trigger("success");
          if (onCopy !== undefined) {
            onCopy(resolved);
          }
          return;
        }
        setCopyFailed(true);
        haptics.trigger("warningError");
        scheduleErrorReset();
        if (onError !== undefined) {
          onError(new Error("Clipboard copy unavailable"));
        }
      } catch (error: unknown) {
        setCopyFailed(true);
        haptics.trigger("warningError");
        scheduleErrorReset();
        if (onError !== undefined) {
          onError(error);
        }
      }
    };

    void executeCopy();
  }, [isDisabled, value, copy, haptics, onCopy, onError, scheduleErrorReset]);

  const handlePressIn = useCallback((): void => {
    if (!isDisabled) {
      setPressed(true);
    }
  }, [isDisabled]);

  const handlePressOut = useCallback((): void => {
    setPressed(false);
  }, []);

  const handleHoverIn = useCallback((): void => {
    if (!isDisabled) {
      setHovered(true);
    }
  }, [isDisabled]);

  const handleHoverOut = useCallback((): void => {
    setHovered(false);
    setPressed(false);
  }, []);

  const handleFocus = useCallback((): void => {
    setFocused(shouldShowFocusRing());
  }, [shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
    setPressed(false);
  }, []);

  let resolvedTone: SemanticTone = baseTone;
  if (copied) {
    resolvedTone = "success";
  } else if (copyFailed) {
    resolvedTone = "danger";
  }

  let iconName: BootstrapIconName = "copy";
  if (copied) {
    iconName = "check-lg";
  } else if (copyFailed) {
    iconName = "exclamation-circle";
  }

  let surfaceState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    surfaceState = "disabled";
  } else if (copyFailed) {
    surfaceState = "invalid";
  } else if (pressed) {
    surfaceState = "press";
  } else if (focused) {
    surfaceState = "focus";
  } else if (hovered) {
    surfaceState = "hover";
  }

  let displayLabel = props.label;
  if (copied && props.label !== undefined) {
    displayLabel = props.copiedLabel ?? "Copied";
  } else if (copyFailed && props.label !== undefined) {
    displayLabel = props.errorLabel ?? "Copy failed";
  }

  // Icon-only buttons need a name; a visible label must stay the accessible name
  // (WCAG 2.5.3), so the generic aria-label only applies when no label is rendered.
  let iconOnlyLabel: string | undefined;
  if (displayLabel === undefined) {
    iconOnlyLabel = copied ? "Copied to clipboard" : "Copy to clipboard";
  }

  let liveAnnouncement = "";
  if (copied) {
    liveAnnouncement = "Copied to clipboard";
  } else if (copyFailed) {
    liveAnnouncement = "Failed to copy to clipboard";
  }

  const surfaceStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      minHeight: metrics.height,
      minWidth: displayLabel !== undefined ? undefined : metrics.height,
      paddingInline: displayLabel !== undefined ? metrics.paddingInline : 0,
      gap: metrics.gap,
      boxSizing: "border-box",
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: metrics.fontSize,
      lineHeight: `${metrics.lineHeight}px`,
      fontWeight: textStyle.fontWeight,
      whiteSpace: "nowrap",
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    metrics,
    displayLabel,
    config.typography.fontFamily,
    config.typography.roles.ui,
    textStyle.fontWeight,
    props.style,
  ]);

  return (
    <Box style={{ display: "inline-flex", alignItems: "center", position: "relative" }}>
      <Box
        style={{
          display: "inline-flex",
          animation:
            copyFailed && !reducedMotion && config.motion.durationScale > 0
              ? `vx-shake ${String(Math.max(50, Math.round(320 * config.motion.durationScale)))}ms var(--vx-motion-ease-standard)`
              : undefined,
        }}
      >
        <MotionView
          opacity={pressMotion.opacity}
          scale={pressMotion.scale}
          style={{ display: "inline-flex" }}
          tier="micro"
          translateY={pressMotion.translateY}
        >
          <PressablePrimitive
            ariaLabel={props.ariaLabel ?? iconOnlyLabel}
            disabled={isDisabled}
            id={props.id}
            onBlur={handleBlur}
            onFocus={handleFocus}
            onHoverIn={handleHoverIn}
            onHoverOut={handleHoverOut}
            onPress={handlePress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            ref={props.ref}
            style={{
              display: "inline-flex",
              padding: 0,
              margin: 0,
              borderWidth: 0,
              backgroundColor: "transparent",
            }}
            suppressDefaultFocusRing
            testId={props.testId}
            type="button"
          >
            <SurfaceFrame
              as="span"
              emphasis={emphasis}
              radius={metrics.radius}
              state={surfaceState}
              style={surfaceStyle}
              suppressTransform
              tier="raised"
              tone={resolvedTone}
            >
              <TextPrimitive
                as="span"
                key={iconName}
                style={{
                  position: "relative",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  animation:
                    (copied || copyFailed) && !reducedMotion
                      ? "vx-bump var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both"
                      : undefined,
                }}
              >
                {copied && !reducedMotion ? (
                  <TextPrimitive
                    as="span"
                    style={{
                      position: "absolute",
                      inset: -3,
                      borderRadius: tokens.radii.full,
                      borderWidth: 1.5,
                      borderStyle: "solid",
                      borderColor: "currentColor",
                      pointerEvents: "none",
                      animation:
                        "vx-burst var(--vx-motion-spring-expressive-duration) var(--vx-motion-ease-exit) forwards",
                    }}
                  />
                ) : null}
                <Icon name={iconName} size={metrics.iconSize} />
              </TextPrimitive>
              {displayLabel !== undefined ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: metrics.fontSize,
                    lineHeight: `${metrics.lineHeight}px`,
                    fontWeight: textStyle.fontWeight,
                    textTransform: textStyle.textTransform,
                    letterSpacing: textStyle.letterSpacing,
                  }}
                >
                  {displayLabel}
                </TextPrimitive>
              ) : null}
            </SurfaceFrame>
          </PressablePrimitive>
        </MotionView>
      </Box>
      <Box
        ariaLive="polite"
        role="status"
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          overflow: "hidden",
          opacity: 0,
          pointerEvents: "none",
        }}
        testId={props.testId !== undefined ? `${props.testId}-live` : undefined}
      >
        <TextPrimitive as="span">{liveAnnouncement}</TextPrimitive>
      </Box>
    </Box>
  );
}
