import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive, useClipboard } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxContext } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { BoxStyleResolver, ButtonFillResolver } from "../../../shared/index.js";
import { ButtonMetricsStyleResolver, ButtonTextStyleResolver } from "../../button/index.js";
import { CopyButtonController } from "../controllers/copy_button_controller.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CopyButtonProps } from "../types/copy_button_props.js";

export function CopyButton(props: CopyButtonProps): ReactElement {
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const { tokens, activeTokens } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const cooldownMs = props.cooldownMs ?? CopyButtonController.DEFAULT_COOLDOWN_MS;
  const { copied, copy } = useClipboard(cooldownMs);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const size = props.size ?? "md";
  const emphasis = props.emphasis ?? config.defaults.button.emphasis;
  const baseTone = props.tone ?? "neutral";
  const isDisabled = props.disabled === true;

  const [interactionState, controller] = useMvcController<InteractionState, CopyButtonController>(
    () => new CopyButtonController({ disabled: isDisabled }),
    (instance) => {
      instance.syncExternal(isDisabled, cooldownMs);
    },
  );

  const { hovered, pressed, invalid: copyFailed } = interactionState;

  const metrics = useMemo(
    () =>
      ButtonMetricsStyleResolver.resolve({ tokens, size, baseSize: config.typography.baseSize }),
    [tokens, size, config.typography.baseSize],
  );
  const textStyle = useMemo(
    () => ButtonTextStyleResolver.resolve({ config, baseLetterSpacingEm: metrics.letterSpacing }),
    [config, metrics.letterSpacing],
  );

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

  const handlePress = useCallback((): void => {
    if (!controller.canTriggerCopy()) {
      return;
    }

    const executeCopy = async (): Promise<void> => {
      try {
        const resolved = typeof value === "function" ? await value() : value;
        const ok = await copy(resolved);
        if (ok) {
          controller.markCopySuccess();
          haptics.trigger("success");
          if (onCopy !== undefined) {
            onCopy(resolved);
          }
          return;
        }
        controller.markCopyFailure();
        haptics.trigger("warningError");
        if (onError !== undefined) {
          onError(new Error("Clipboard copy unavailable"));
        }
      } catch (error: unknown) {
        controller.markCopyFailure();
        haptics.trigger("warningError");
        if (onError !== undefined) {
          onError(error);
        }
      }
    };

    void executeCopy();
  }, [controller, value, copy, haptics, onCopy, onError]);

  const handlePressIn = useCallback((): void => {
    controller.handlePressIn();
  }, [controller]);

  const handlePressOut = useCallback((): void => {
    controller.handlePressOut();
  }, [controller]);

  const handleHoverIn = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handleHoverOut = useCallback((): void => {
    controller.handleHoverOut();
  }, [controller]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus(shouldShowFocusRing());
  }, [controller, shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
  }, [controller]);

  const resolvedTone = controller.resolveTone(baseTone, copied);
  const iconName = controller.resolveIconName(copied);
  const surfaceState = controller.resolveSurfaceState();
  const displayLabel = controller.resolveDisplayLabel(
    props.label,
    copied,
    props.copiedLabel ?? messages.copied,
    props.errorLabel,
  );
  // Icon-only buttons need a name; a visible label must stay the accessible name
  // (WCAG 2.5.3), so the generic aria-label only applies when no label is rendered.
  const iconOnlyLabel = controller.resolveIconOnlyLabel(displayLabel, copied);
  const liveAnnouncement = controller.resolveLiveAnnouncement(copied);

  const box = useMemo(() => BoxStyleResolver.split(props.style), [props.style]);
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
      lineHeight: `${String(metrics.lineHeight)}px`,
      fontWeight: textStyle.fontWeight,
      whiteSpace: "nowrap",
      ...ButtonFillResolver.resolve({
        tokens,
        schemeTokens: activeTokens,
        emphasis,
        tone: resolvedTone,
        hasExplicitTone: resolvedTone !== "neutral" || props.tone !== undefined,
        state: surfaceState,
      }),
    };

    return { ...base, ...box.fill, ...box.surface };
  }, [
    tokens,
    activeTokens,
    emphasis,
    resolvedTone,
    props.tone,
    surfaceState,
    metrics,
    displayLabel,
    config.typography.fontFamily,
    config.typography.roles.ui,
    textStyle.fontWeight,
    box,
  ]);

  return (
    <Box
      style={{ display: "inline-flex", alignItems: "center", position: "relative", ...box.outer }}
    >
      <Box
        style={{
          display: "inline-flex",
          ...box.fill,
          animation:
            copyFailed && !reducedMotion && config.motion.durationScale > 0
              ? `vx-shake ${String(Math.max(50, Math.round(320 * config.motion.durationScale)))}ms var(--vx-motion-ease-standard)`
              : undefined,
        }}
      >
        <MotionView
          opacity={pressMotion.opacity}
          scale={pressMotion.scale}
          style={{ display: "inline-flex", ...box.fill }}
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
              ...box.fill,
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
              distinct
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
                    lineHeight: `${String(metrics.lineHeight)}px`,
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
