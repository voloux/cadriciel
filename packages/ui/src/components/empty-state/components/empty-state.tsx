import { useId, useMemo } from "react";

import { Box, Icon, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { renderIconSlot } from "../../../utils/render-icon-slot.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { EmptyStateProps } from "../types/empty-state-props.js";

export function EmptyState(props: EmptyStateProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const compact = props.compact === true;
  const tone = props.tone ?? "neutral";
  const ramp = schemeTokens.ramps[tone];

  const frameStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      gap: compact ? (tokens.spacing["2"] ?? 8) : (tokens.spacing["3"] ?? 12),
      paddingInline: compact ? (tokens.spacing["4"] ?? 16) : (tokens.spacing["6"] ?? 24),
      paddingBlock: compact ? (tokens.spacing["5"] ?? 20) : (tokens.spacing["8"] ?? 32),
      width: "100%",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [compact, tokens.spacing, props.style]);

  const hasActions = props.primaryAction !== undefined || props.secondaryAction !== undefined;
  const titleId = useId();
  const titleScale = compact ? tokens.typography.md : tokens.typography.lg;

  return (
    <Box
      ariaLabel={props.ariaLabel}
      // A region must have an accessible name; fall back to the visible title.
      ariaLabelledBy={props.ariaLabel === undefined ? titleId : undefined}
      id={props.id}
      role="region"
      testId={props.testId}
    >
      <SurfaceFrame
        as="div"
        emphasis="ghost"
        radius={tokens.radii.lg}
        style={frameStyle}
        tier="base"
        tone={tone}
      >
        {props.icon !== null ? (
          <Box ariaHidden style={{ display: "inline-flex" }}>
            <SurfaceFrame
              as="span"
              emphasis="soft"
              radius={tokens.radii.full}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: compact ? 36 : 48,
                height: compact ? 36 : 48,
                color: ramp.step11,
              }}
              tier="base"
              tone={tone}
            >
              {props.icon !== undefined ? (
                renderIconSlot(props.icon, { size: compact ? 18 : 22, color: ramp.step11 })
              ) : (
                <Icon color={ramp.step11} name="inbox" size={compact ? 18 : 22} />
              )}
            </SurfaceFrame>
          </Box>
        ) : null}

        <TextPrimitive
          as="span"
          id={titleId}
          style={{
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize: titleScale.fontSize,
            lineHeight: `${String(titleScale.lineHeight)}px`,
            fontWeight: resolveFontWeight(config.typography.weights.semibold),
            letterSpacing: `${String(titleScale.letterSpacing)}em`,
            color: schemeTokens.foreground,
          }}
        >
          {props.title}
        </TextPrimitive>

        {props.description !== undefined && props.description.length > 0 ? (
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
              color: schemeTokens.foregroundMuted,
              maxWidth: 420,
            }}
          >
            {props.description}
          </TextPrimitive>
        ) : null}

        {hasActions ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "center",
              gap: tokens.spacing["2"] ?? 8,
              marginTop: compact ? (tokens.spacing["1"] ?? 4) : (tokens.spacing["2"] ?? 8),
            }}
          >
            {props.primaryAction}
            {props.secondaryAction}
          </Box>
        ) : null}
      </SurfaceFrame>
    </Box>
  );
}
