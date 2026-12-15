import { useCallback, useId, useMemo, useRef } from "react";

import { usePresence, useReducedMotion } from "@voloux/motion";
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
import { resolveDrawerLayout } from "../styles/resolve-drawer-layout.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { DrawerProps } from "../types/drawer-props.js";

interface DrawerPointerEvent {
  readonly stopPropagation: () => void;
}

function resolveDrawerSlideAnimation(
  physicalSide: "left" | "right" | "top" | "bottom",
  exiting: boolean,
): string {
  if (exiting) {
    return `vx-drawer-out-${physicalSide} var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards`;
  }
  return `vx-drawer-in-${physicalSide} var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)`;
}

export function Drawer(props: DrawerProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];

  useBodyScrollLock(props.open);
  const presence = usePresence(props.open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const descriptionId = useId();
  const pointerDownInsidePanelRef = useRef(false);

  const { onOpenChange } = props;
  const side = props.side ?? "end";
  const size = props.size ?? "md";
  const writingDirection = props.dir ?? (config.layout.direction === "rtl" ? "rtl" : "ltr");
  const closeOnBackdrop = props.closeOnBackdrop !== false;
  const closeOnEscape = props.closeOnEscape !== false;
  const showCloseButton = props.showCloseButton !== false;

  const layout = useMemo(
    () => resolveDrawerLayout(side, size, writingDirection),
    [side, size, writingDirection],
  );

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

  const handlePanelPointerDown = useCallback((event: DrawerPointerEvent): void => {
    pointerDownInsidePanelRef.current = true;
    event.stopPropagation();
  }, []);

  const handlePanelClick = useCallback((event: DrawerPointerEvent): void => {
    pointerDownInsidePanelRef.current = false;
    event.stopPropagation();
  }, []);

  const panelStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["4"] ?? 16,
      overflowY: "auto",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, props.style]);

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
  if (!isMotionReduced) {
    backdropAnimation = isExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
  }

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      onRequestClose={handleEscape}
      visible={presence.isMounted}
    >
      <Box
        dir={writingDirection}
        onClick={handleBackdropClick}
        onPointerDown={handleBackdropPointerDown}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: config.layout.zIndex.modal,
          display: "flex",
          flexDirection: "row",
          justifyContent: layout.justifyContent,
          alignItems: layout.alignItems,
          ...backdropBlurStyle,
          animation: backdropAnimation,
        }}
        testId={props.testId !== undefined ? `${props.testId}-backdrop` : undefined}
      >
        <FocusScopePrimitive
          autoFocus
          onEscapeKeyDown={handleEscape}
          restoreFocus
          style={{
            width: layout.width,
            maxWidth: "100vw",
            height: layout.height,
            maxHeight: "100vh",
            display: "flex",
            outline: "none",
          }}
          testId={props.testId !== undefined ? `${props.testId}-focus-scope` : undefined}
          trapped
        >
          <Box
            ariaDescribedBy={props.description !== undefined ? descriptionId : undefined}
            ariaLabelledBy={props.title !== undefined ? titleId : undefined}
            ariaModal
            id={props.id}
            onClick={handlePanelClick}
            onPointerDown={handlePanelPointerDown}
            role="dialog"
            style={{
              width: "100%",
              height: "100%",
              animation: isMotionReduced
                ? undefined
                : resolveDrawerSlideAnimation(layout.physicalSide, isExiting),
            }}
            testId={props.testId}
          >
            <SurfaceFrame
              emphasis="soft"
              padding={tokens.spacing["5"] ?? 20}
              radius={0}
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
                      ariaLabel="Close drawer"
                      onPress={handleClose}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 32,
                        height: 32,
                        padding: 0,
                        borderWidth: 0,
                        borderRadius: tokens.radii.sm,
                        backgroundColor: "transparent",
                        color: schemeTokens.foregroundMuted,
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                      testId={props.testId !== undefined ? `${props.testId}-close` : undefined}
                      type="button"
                    >
                      <StructuralIcon color={schemeTokens.foregroundMuted} name="close" size={16} />
                    </PressablePrimitive>
                  ) : null}
                </Box>
              ) : null}

              {props.children !== undefined ? (
                <Box style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                  {props.children}
                </Box>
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
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
