import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveBlockquoteStyle } from "../styles/resolve-blockquote-style.js";

import type { ReactElement } from "react";

import type { BlockquoteProps } from "../types/blockquote-props.js";

export function Blockquote(props: BlockquoteProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const [expanded, setExpanded] = useState(props.defaultExpanded === true);
  const [clamped, setClamped] = useState(props.defaultExpanded !== true);
  const [toggleHovered, setToggleHovered] = useState(false);
  const [togglePressed, setTogglePressed] = useState(false);
  const collapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tone = props.tone ?? "brand";
  const collapsedLines = props.collapsedLines ?? 3;
  const isCollapsible = props.collapsible === true;

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;
  const collapseDelayMs = Math.max(0, Math.round(180 * config.motion.durationScale));

  useEffect(
    () => () => {
      if (collapseTimerRef.current !== null) {
        clearTimeout(collapseTimerRef.current);
      }
    },
    [],
  );

  const toggleMotion = usePressMotion({
    pressed: togglePressed,
    hovered: toggleHovered,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const resolved = useMemo(
    () => resolveBlockquoteStyle(tokens, config, scheme, { tone, style: props.style }),
    [tokens, config, scheme, tone, props.style],
  );

  const handleToggle = useCallback((): void => {
    if (collapseTimerRef.current !== null) {
      clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
    // Side effects stay out of the state updater: React may invoke updaters twice, which would
    // leak a second collapse timer that later clamps an expanded quote.
    const nextExpanded = !expanded;
    setExpanded(nextExpanded);
    if (nextExpanded) {
      setClamped(false);
    } else if (reducedMotion || collapseDelayMs <= 0) {
      setClamped(true);
    } else {
      collapseTimerRef.current = setTimeout(() => {
        collapseTimerRef.current = null;
        setClamped(true);
      }, collapseDelayMs);
    }
  }, [collapseDelayMs, expanded, reducedMotion]);

  const hasAuthor = props.author !== undefined && props.author.length > 0;
  const hasCite = props.cite !== undefined && props.cite.length > 0;
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const expandLabel = props.expandLabel ?? "Read more";
  const collapseLabel = props.collapseLabel ?? "Show less";

  return (
    <Box
      ariaLabel={props.ariaLabel}
      as="blockquote"
      id={props.id}
      style={resolved.containerStyle}
      testId={props.testId}
    >
      {isCollapsible ? (
        <Box
          style={{
            display: "grid",
            gridTemplateRows: expanded ? "1fr" : "0fr",
            transition: reducedMotion
              ? undefined
              : "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          }}
        >
          <Box
            style={{
              overflow: "hidden",
              minHeight: collapsedLines * tokens.typography.md.lineHeight,
            }}
          >
            <TextPrimitive
              as="p"
              numberOfLines={clamped ? collapsedLines : undefined}
              style={resolved.bodyStyle}
            >
              {props.children}
            </TextPrimitive>
          </Box>
        </Box>
      ) : (
        <TextPrimitive as="p" style={resolved.bodyStyle}>
          {props.children}
        </TextPrimitive>
      )}
      {isCollapsible ? (
        <PressablePrimitive
          ariaExpanded={expanded}
          onHoverIn={() => {
            setToggleHovered(true);
          }}
          onHoverOut={() => {
            setToggleHovered(false);
          }}
          onPress={handleToggle}
          onPressIn={() => {
            setTogglePressed(true);
          }}
          onPressOut={() => {
            setTogglePressed(false);
          }}
          style={{
            alignSelf: "flex-start",
            padding: 0,
            borderWidth: 0,
            backgroundColor: "transparent",
            color: schemeTokens.ramps[tone].step11,
            cursor: "pointer",
          }}
          testId={props.testId !== undefined ? `${props.testId}-toggle` : undefined}
          type="button"
        >
          <MotionView
            opacity={toggleMotion.opacity}
            reducedMotion={config.motion.reducedMotion}
            scale={toggleMotion.scale}
            style={{ display: "inline-flex" }}
            tier="micro"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: schemeTokens.ramps[tone].step11,
              }}
            >
              {expanded ? collapseLabel : expandLabel}
            </TextPrimitive>
          </MotionView>
        </PressablePrimitive>
      ) : null}
      {hasAuthor || hasCite ? (
        <Box as="footer" style={resolved.footerStyle}>
          {hasAuthor ? (
            <TextPrimitive
              as="span"
              style={{
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: schemeTokens.foreground,
              }}
              testId={props.testId !== undefined ? `${props.testId}-author` : undefined}
            >
              {`— ${props.author ?? ""}`}
            </TextPrimitive>
          ) : null}
          {hasAuthor && hasCite ? (
            <TextPrimitive as="span" style={{ color: schemeTokens.foregroundMuted }}>
              ,
            </TextPrimitive>
          ) : null}
          {hasCite ? (
            <TextPrimitive
              as="cite"
              style={{ fontStyle: "italic", color: schemeTokens.foregroundMuted }}
              testId={props.testId !== undefined ? `${props.testId}-cite` : undefined}
            >
              {props.cite}
            </TextPrimitive>
          ) : null}
        </Box>
      ) : null}
    </Box>
  );
}
