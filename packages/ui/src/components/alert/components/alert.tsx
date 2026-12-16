import { useCallback, useMemo, useState } from "react";

import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { BootstrapIconName, PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { AlertProps } from "../types/alert-props.js";

function resolveAlertIcon(tone: SemanticTone): BootstrapIconName {
  if (tone === "success") {
    return "check-circle";
  }
  if (tone === "warning") {
    return "exclamation-triangle";
  }
  if (tone === "danger") {
    return "exclamation-circle";
  }
  return "info-circle";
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
  const [dismissHovered, setDismissHovered] = useState(false);
  const [dismissFocused, setDismissFocused] = useState(false);
  const [detailsFocused, setDetailsFocused] = useState(false);

  const detailsCollapsible = useCollapsible({ open: detailsOpen });
  const dismissCollapsible = useCollapsible({ open: !dismissed });

  const tone = props.tone ?? "info";
  const emphasis = props.emphasis ?? "soft";
  // Only errors interrupt the screen reader; warnings are announced politely like other tones.
  const resolvedRole = props.role ?? (tone === "danger" ? "alert" : "status");
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const ramp = schemeTokens.ramps[tone];
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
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

  let dismissBg = "transparent";
  if (dismissHovered || dismissFocused) {
    dismissBg = emphasis === "solid" ? "rgba(255, 255, 255, 0.16)" : ramp.step4;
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
                  <Icon name={resolveAlertIcon(tone)} size={18} />
                )}
              </Box>
              <Box style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                      color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foregroundMuted,
                      opacity: emphasis === "solid" ? 0.88 : undefined,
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
                  onBlur={() => {
                    setDismissFocused(false);
                  }}
                  onFocus={() => {
                    setDismissFocused(focusModality.shouldShowFocusRing());
                  }}
                  onHoverIn={() => {
                    setDismissHovered(true);
                  }}
                  onHoverOut={() => {
                    setDismissHovered(false);
                  }}
                  onPress={handleDismiss}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 28,
                    height: 28,
                    marginTop: -2,
                    padding: 0,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor: dismissBg,
                    boxShadow: dismissFocused ? focusRingShadow : undefined,
                    color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foregroundMuted,
                    transition: !isMotionReduced
                      ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                      : undefined,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-dismiss` : undefined}
                  type="button"
                >
                  <Icon name="x-lg" size={16} />
                </PressablePrimitive>
              ) : null}
            </Box>

            {props.details !== undefined ? (
              <Box
                style={{ display: "flex", flexDirection: "column", gap: 8, paddingInlineStart: 30 }}
              >
                <PressablePrimitive
                  ariaExpanded={detailsOpen}
                  onBlur={() => {
                    setDetailsFocused(false);
                  }}
                  onFocus={() => {
                    setDetailsFocused(focusModality.shouldShowFocusRing());
                  }}
                  onPress={handleToggleDetails}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    alignSelf: "flex-start",
                    paddingInline: 4,
                    paddingBlock: 2,
                    marginInlineStart: -4,
                    borderRadius: tokens.radii.xs,
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor: "transparent",
                    boxShadow: detailsFocused ? focusRingShadow : undefined,
                    color: emphasis === "solid" ? ramp.onSolid : ramp.step11,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-details-toggle` : undefined}
                  type="button"
                >
                  <Box
                    ariaHidden
                    as="span"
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
                    <Icon name="chevron-down" size={14} />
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
