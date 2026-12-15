import { useCallback, useMemo, useState } from "react";

import { useCollapsible, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle, StructuralIconName } from "@voloux/primitives";
import type { SemanticTone } from "@voloux/tokens";

import type { BannerProps } from "../types/banner-props.js";

function resolveBannerIcon(tone: SemanticTone): StructuralIconName {
  if (tone === "success") {
    return "check-circle";
  }
  if (tone === "warning") {
    return "alert-triangle";
  }
  if (tone === "danger") {
    return "alert-circle";
  }
  return "info";
}

export function Banner(props: BannerProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [dismissed, setDismissed] = useState(false);
  const [pressedBtn, setPressedBtn] = useState<"action" | "dismiss" | null>(null);
  const dismissCollapsible = useCollapsible({ open: !dismissed });

  const tone = props.tone ?? "info";
  const emphasis = props.emphasis ?? "soft";
  const ramp = schemeTokens.ramps[tone];
  const { onDismiss, onAction } = props;

  const handleDismiss = useCallback((): void => {
    setDismissed(true);
    if (onDismiss !== undefined) {
      onDismiss();
    }
  }, [onDismiss]);

  const handleAction = useCallback((): void => {
    if (onAction !== undefined) {
      onAction();
    }
  }, [onAction]);

  const frameStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      width: "100%",
      gap: tokens.spacing["3"] ?? 12,
      paddingInline: tokens.spacing["4"] ?? 16,
      paddingBlock: tokens.spacing["3"] ?? 12,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, props.style]);

  if (!dismissCollapsible.isMounted) {
    return null;
  }

  return (
    <Box
      style={{
        display: "grid",
        gridTemplateRows: dismissCollapsible.isExpanded ? "1fr" : "0fr",
        opacity: dismissCollapsible.isExpanded ? 1 : 0,
        transition: dismissCollapsible.containerStyle.transition,
        width: "100%",
      }}
    >
      <Box style={{ overflow: "hidden", minHeight: 0 }}>
        <Box
          ariaLabel={props.ariaLabel}
          ariaLive="polite"
          id={props.id}
          role="status"
          style={{
            width: "100%",
            animation: !isMotionReduced
              ? "vx-slide-down var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
              : undefined,
          }}
          testId={props.testId}
        >
          <SurfaceFrame
            as="div"
            emphasis={emphasis}
            radius={0}
            style={frameStyle}
            tier="raised"
            tone={tone}
          >
            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["3"] ?? 12,
                flex: 1,
              }}
            >
              <Box
                ariaHidden
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  color: emphasis === "solid" ? ramp.onSolid : ramp.step11,
                }}
              >
                {props.icon !== undefined ? (
                  props.icon
                ) : (
                  <StructuralIcon name={resolveBannerIcon(tone)} size={18} />
                )}
              </Box>
              <Box style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1 }}>
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foreground,
                  }}
                >
                  {props.title}
                </TextPrimitive>
                {props.description !== undefined && props.description.length > 0 ? (
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.sans.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                      color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foregroundMuted,
                    }}
                  >
                    {props.description}
                  </TextPrimitive>
                ) : null}
              </Box>
            </Box>
            <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8 }}>
              {props.actionLabel !== undefined && props.actionLabel.length > 0 ? (
                <PressablePrimitive
                  onPress={handleAction}
                  onPressIn={() => {
                    setPressedBtn("action");
                  }}
                  onPressOut={() => {
                    setPressedBtn((prev) => (prev === "action" ? null : prev));
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: config.geometry.touchTargetMin,
                    paddingInline: 10,
                    paddingBlock: 6,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: emphasis === "solid" ? ramp.onSolid : ramp.step8,
                    backgroundColor: "transparent",
                    color: emphasis === "solid" ? ramp.onSolid : ramp.step11,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    transform:
                      pressedBtn === "action" && !isMotionReduced ? "scale(0.96)" : "scale(1)",
                    transition: !isMotionReduced
                      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                      : undefined,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-action` : undefined}
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.sans.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: resolveFontWeight(config.typography.weights.semibold),
                      color: emphasis === "solid" ? ramp.onSolid : ramp.step11,
                    }}
                  >
                    {props.actionLabel}
                  </TextPrimitive>
                </PressablePrimitive>
              ) : null}
              {props.dismissible === true ? (
                <PressablePrimitive
                  ariaLabel={`Dismiss ${props.title}`}
                  onPress={handleDismiss}
                  onPressIn={() => {
                    setPressedBtn("dismiss");
                  }}
                  onPressOut={() => {
                    setPressedBtn((prev) => (prev === "dismiss" ? null : prev));
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: config.geometry.touchTargetMin,
                    minHeight: config.geometry.touchTargetMin,
                    padding: 4,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foregroundMuted,
                    transform:
                      pressedBtn === "dismiss" && !isMotionReduced ? "scale(0.92)" : "scale(1)",
                    transition: !isMotionReduced
                      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-dismiss` : undefined}
                  type="button"
                >
                  <StructuralIcon name="close" size={16} />
                </PressablePrimitive>
              ) : null}
            </Box>
          </SurfaceFrame>
        </Box>
      </Box>
    </Box>
  );
}
