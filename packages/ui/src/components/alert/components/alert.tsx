import { useCallback, useMemo, useState } from "react";

import { useCollapsible, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle, StructuralIconName } from "@voloux/primitives";
import type { SemanticTone } from "@voloux/tokens";

import type { AlertProps } from "../types/alert-props.js";

function resolveAlertIcon(tone: SemanticTone): StructuralIconName {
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

export function Alert(props: AlertProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [detailsOpen, setDetailsOpen] = useState(props.defaultDetailsOpen === true);
  const [dismissed, setDismissed] = useState(false);

  const detailsCollapsible = useCollapsible({ open: detailsOpen });
  const dismissCollapsible = useCollapsible({ open: !dismissed });

  const tone = props.tone ?? "info";
  const emphasis = props.emphasis ?? "soft";
  const resolvedRole = props.role ?? (tone === "danger" || tone === "warning" ? "alert" : "status");
  const ramp = schemeTokens.ramps[tone];
  const { onDismiss } = props;

  const handleToggleDetails = useCallback((): void => {
    setDetailsOpen((prev) => !prev);
  }, []);

  const handleDismiss = useCallback((): void => {
    setDismissed(true);
    if (onDismiss !== undefined) {
      onDismiss();
    }
  }, [onDismiss]);

  const frameStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["2"] ?? 8,
      padding: tokens.spacing["4"] ?? 16,
      width: "100%",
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
      }}
    >
      <Box style={{ overflow: "hidden", minHeight: 0 }}>
        <Box
          ariaLabel={props.ariaLabel}
          id={props.id}
          role={resolvedRole}
          style={{
            animation: !isMotionReduced
              ? "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
              : undefined,
          }}
          testId={props.testId}
        >
          <SurfaceFrame
            as="div"
            emphasis={emphasis}
            radius={tokens.radii.md}
            style={frameStyle}
            tier="raised"
            tone={tone}
          >
            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "flex-start",
                gap: tokens.spacing["3"] ?? 12,
              }}
            >
              <Box
                ariaHidden
                style={{
                  display: "inline-flex",
                  marginTop: 2,
                  color: emphasis === "solid" ? ramp.onSolid : ramp.step11,
                }}
              >
                {props.icon !== undefined ? (
                  props.icon
                ) : (
                  <StructuralIcon name={resolveAlertIcon(tone)} size={18} />
                )}
              </Box>
              <Box style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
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
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                      color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foregroundMuted,
                    }}
                  >
                    {props.description}
                  </TextPrimitive>
                ) : null}
              </Box>
              {props.action !== undefined ? (
                <Box style={{ display: "inline-flex", alignItems: "center" }}>{props.action}</Box>
              ) : null}
              {props.dismissible === true ? (
                <PressablePrimitive
                  ariaLabel={`Dismiss ${props.title}`}
                  onPress={handleDismiss}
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
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-dismiss` : undefined}
                  type="button"
                >
                  <StructuralIcon name="close" size={16} />
                </PressablePrimitive>
              ) : null}
            </Box>

            {props.details !== undefined ? (
              <Box style={{ display: "flex", flexDirection: "column", gap: 8, paddingLeft: 30 }}>
                <PressablePrimitive
                  ariaExpanded={detailsOpen}
                  onPress={handleToggleDetails}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    alignSelf: "flex-start",
                    padding: 0,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    color: emphasis === "solid" ? ramp.onSolid : ramp.step11,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-details-toggle` : undefined}
                  type="button"
                >
                  <Box
                    ariaHidden
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transform: detailsOpen ? "rotate(180deg)" : "rotate(0deg)",
                      transition: !isMotionReduced
                        ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                        : undefined,
                    }}
                  >
                    <StructuralIcon name="chevron-down" size={14} />
                  </Box>
                  <TextPrimitive as="span">
                    {props.detailsLabel ?? (detailsOpen ? "Hide details" : "Show details")}
                  </TextPrimitive>
                </PressablePrimitive>
                <Box
                  style={{
                    display: "grid",
                    gridTemplateRows: detailsCollapsible.isExpanded ? "1fr" : "0fr",
                    opacity: detailsCollapsible.isExpanded ? 1 : 0,
                    transition: detailsCollapsible.containerStyle.transition,
                  }}
                >
                  <Box style={{ overflow: "hidden", minHeight: 0 }}>
                    {detailsCollapsible.isMounted ? (
                      <Box
                        style={{
                          fontSize: tokens.typography.xs.fontSize,
                          lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                          color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foregroundMuted,
                        }}
                        testId={props.testId !== undefined ? `${props.testId}-details` : undefined}
                      >
                        {props.details}
                      </Box>
                    ) : null}
                  </Box>
                </Box>
              </Box>
            ) : null}
          </SurfaceFrame>
        </Box>
      </Box>
    </Box>
  );
}
