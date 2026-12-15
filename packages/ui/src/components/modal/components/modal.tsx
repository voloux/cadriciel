import { useCallback, useId, useMemo, useRef, useState } from "react";

import { MotionView, usePresence, useReducedMotion } from "@voloux/motion";
import {
  Box,
  FocusScopePrimitive,
  PortalPrimitive,
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
} from "@voloux/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/surface";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock.js";
import { resolveBackdropBlurStyle } from "../../../utils/resolve-backdrop-blur-style.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveModalMaxWidth } from "../styles/resolve-modal-max-width.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { ModalProps } from "../types/modal-props.js";

interface ModalPointerEvent {
  readonly stopPropagation: () => void;
}

export function Modal(props: ModalProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];
  const [closeHovered, setCloseHovered] = useState(false);

  useBodyScrollLock(props.open);
  const presence = usePresence(props.open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const descriptionId = useId();
  const pointerDownInsidePanelRef = useRef(false);

  const { onOpenChange } = props;
  const closeOnBackdrop = props.closeOnBackdrop !== false;
  const closeOnEscape = props.closeOnEscape !== false;
  const showCloseButton = props.showCloseButton !== false;
  const size = props.size ?? "md";
  const depth = Math.max(0, props.nestingDepth ?? 0);
  const recessionScale = 0.96 ** depth;
  const recessionTranslateY = depth * -12;

  const handleClose = useCallback((): void => {
    if (onOpenChange !== undefined) {
      onOpenChange(false);
    }
  }, [onOpenChange]);

  const handleBackdropPointerDown = useCallback((): void => {
    pointerDownInsidePanelRef.current = false;
  }, []);

  const handleBackdropClick = useCallback((): void => {
    if (pointerDownInsidePanelRef.current) {
      pointerDownInsidePanelRef.current = false;
      return;
    }
    if (closeOnBackdrop) {
      handleClose();
    }
  }, [closeOnBackdrop, handleClose]);

  const handleEscape = useCallback((): void => {
    if (closeOnEscape) {
      handleClose();
    }
  }, [closeOnEscape, handleClose]);

  const handlePanelPointerDown = useCallback((event: ModalPointerEvent): void => {
    pointerDownInsidePanelRef.current = true;
    event.stopPropagation();
  }, []);

  const handlePanelClick = useCallback((event: ModalPointerEvent): void => {
    pointerDownInsidePanelRef.current = false;
    event.stopPropagation();
  }, []);

  const maxWidth = useMemo(() => resolveModalMaxWidth(size), [size]);

  const panelStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      width: "100%",
      maxWidth,
      maxHeight: "calc(100vh - 48px)",
      overflowY: "auto",
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["4"] ?? 16,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [maxWidth, tokens.spacing, props.style]);

  const backdropBlurStyle = useMemo(
    () =>
      resolveBackdropBlurStyle({
        scrim: schemeTokens.scrim,
        backdropBlur: config.defaults.sheet.backdropBlur,
        reducedTransparency,
      }),
    [schemeTokens.scrim, config.defaults.sheet.backdropBlur, reducedTransparency],
  );

  if (!presence.isMounted) {
    return null;
  }

  let backdropAnimation: string | undefined;
  let panelAnimation: string | undefined;
  if (!isMotionReduced) {
    backdropAnimation = isExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
    panelAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
  }

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      onRequestClose={handleEscape}
      visible={presence.isMounted}
    >
      <Box
        onClick={handleBackdropClick}
        onPointerDown={handleBackdropPointerDown}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: config.layout.zIndex.modal + depth * 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: tokens.spacing["4"] ?? 16,
          ...backdropBlurStyle,
          animation: backdropAnimation,
          boxSizing: "border-box",
        }}
        testId={props.testId !== undefined ? `${props.testId}-backdrop` : undefined}
      >
        <FocusScopePrimitive
          autoFocus
          onEscapeKeyDown={handleEscape}
          restoreFocus
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            maxWidth,
            outline: "none",
          }}
          testId={props.testId !== undefined ? `${props.testId}-focus-scope` : undefined}
          trapped
        >
          <MotionView
            scale={recessionScale}
            style={{ width: "100%", display: "flex", justifyContent: "center" }}
            testID={props.testId !== undefined ? `${props.testId}-motion` : undefined}
            tier="standard"
            translateY={recessionTranslateY}
          >
            <Box
              ariaDescribedBy={props.description !== undefined ? descriptionId : undefined}
              ariaLabel={props.ariaLabel}
              ariaLabelledBy={props.title !== undefined ? titleId : undefined}
              ariaModal
              id={props.id}
              onClick={handlePanelClick}
              onPointerDown={handlePanelPointerDown}
              role="dialog"
              style={{ width: "100%", animation: panelAnimation }}
              testId={props.testId}
            >
              <SurfaceFrame
                emphasis="soft"
                padding={tokens.spacing["6"] ?? 24}
                radius={tokens.radii.xl}
                style={panelStyle}
                tier="overlay"
                tone="neutral"
              >
                {props.title !== undefined || showCloseButton ? (
                  <Box
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: tokens.spacing["3"] ?? 12,
                    }}
                  >
                    <Box
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: tokens.spacing["1"] ?? 4,
                        flex: 1,
                      }}
                    >
                      {props.title !== undefined ? (
                        <TextPrimitive
                          as="h2"
                          id={titleId}
                          style={{
                            margin: 0,
                            fontFamily: config.typography.fontFamily.sans.join(", "),
                            fontSize: tokens.typography.lg.fontSize,
                            lineHeight: `${tokens.typography.lg.lineHeight}px`,
                            fontWeight: resolveFontWeight(config.typography.weights.semibold),
                            color: schemeTokens.foreground,
                          }}
                        >
                          {props.title}
                        </TextPrimitive>
                      ) : null}
                      {props.description !== undefined ? (
                        <TextPrimitive
                          as="p"
                          id={descriptionId}
                          style={{
                            margin: 0,
                            fontFamily: config.typography.fontFamily.sans.join(", "),
                            fontSize: tokens.typography.sm.fontSize,
                            lineHeight: `${tokens.typography.sm.lineHeight}px`,
                            color: schemeTokens.foregroundMuted,
                          }}
                        >
                          {props.description}
                        </TextPrimitive>
                      ) : null}
                    </Box>
                    {showCloseButton ? (
                      <PressablePrimitive
                        ariaLabel="Close modal"
                        onHoverIn={() => {
                          setCloseHovered(true);
                        }}
                        onHoverOut={() => {
                          setCloseHovered(false);
                        }}
                        onPress={handleClose}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          minWidth: Math.max(32, config.geometry.touchTargetMin),
                          minHeight: Math.max(32, config.geometry.touchTargetMin),
                          padding: 0,
                          borderWidth: 0,
                          borderRadius: tokens.radii.sm,
                          backgroundColor: closeHovered
                            ? schemeTokens.ramps.neutral.step3
                            : "transparent",
                          color: schemeTokens.foregroundMuted,
                          cursor: "pointer",
                          flexShrink: 0,
                          transition: !isMotionReduced
                            ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                            : undefined,
                        }}
                        testId={props.testId !== undefined ? `${props.testId}-close` : undefined}
                        type="button"
                      >
                        <Box
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            transform:
                              closeHovered && !isMotionReduced ? "rotate(90deg)" : "rotate(0deg)",
                            transition: !isMotionReduced
                              ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                              : undefined,
                          }}
                        >
                          <StructuralIcon
                            color={schemeTokens.foregroundMuted}
                            name="close"
                            size={16}
                          />
                        </Box>
                      </PressablePrimitive>
                    ) : null}
                  </Box>
                ) : null}

                {props.children !== undefined ? (
                  <Box style={{ display: "flex", flexDirection: "column" }}>{props.children}</Box>
                ) : null}

                {props.footer !== undefined ? (
                  <Box
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: tokens.spacing["2"] ?? 8,
                    }}
                  >
                    {props.footer}
                  </Box>
                ) : null}
              </SurfaceFrame>
            </Box>
          </MotionView>
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
