import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { BlockquoteController } from "../controllers/blockquote_controller.js";
import { BlockquoteStyleResolver } from "../styles/blockquote_style_resolver.js";

import type { ReactElement } from "react";

import type { BlockquoteProps } from "../types/blockquote_props.js";
import type { BlockquoteState } from "../types/blockquote_state.js";
import type { BlockquoteStyles } from "../types/blockquote_styles.js";

export function Blockquote(props: BlockquoteProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();

  const hasAuthor = props.author !== undefined && props.author.length > 0;
  const hasCite = props.cite !== undefined && props.cite.length > 0;

  const [state, controller] = useMvcController<BlockquoteState, BlockquoteController>(
    () =>
      new BlockquoteController({
        tone: props.tone,
        collapsible: props.collapsible,
        collapsedLines: props.collapsedLines,
        defaultExpanded: props.defaultExpanded,
        expandLabel: props.expandLabel,
        collapseLabel: props.collapseLabel,
        hasAuthor,
        hasCite,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (activeController) => {
      activeController.syncOptions({
        tone: props.tone,
        collapsible: props.collapsible,
        collapsedLines: props.collapsedLines,
        defaultExpanded: props.defaultExpanded,
        expandLabel: props.expandLabel,
        collapseLabel: props.collapseLabel,
        hasAuthor,
        hasCite,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  const toggleMotion = usePressMotion({
    pressed: state.togglePressed,
    hovered: state.toggleHovered,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion: state.reducedMotion,
  });

  const styles = useMemo(
    (): BlockquoteStyles =>
      BlockquoteStyleResolver.resolve({ tokens, config, scheme, state, style: props.style }),
    [tokens, config, scheme, state, props.style],
  );

  const handleToggle = useCallback((): void => {
    controller.toggleExpanded();
  }, [controller]);

  return (
    <Box
      ariaLabel={props.ariaLabel}
      as="blockquote"
      id={props.id}
      style={styles.containerStyle}
      testId={props.testId}
    >
      {state.isCollapsible ? (
        <Box style={styles.collapsibleGridStyle}>
          <Box style={styles.collapsibleInnerStyle}>
            <TextPrimitive
              as="p"
              numberOfLines={state.clamped ? state.collapsedLines : undefined}
              style={styles.bodyStyle}
            >
              {props.children}
            </TextPrimitive>
          </Box>
        </Box>
      ) : (
        <TextPrimitive as="p" style={styles.bodyStyle}>
          {props.children}
        </TextPrimitive>
      )}
      {state.isCollapsible ? (
        <PressablePrimitive
          ariaExpanded={state.expanded}
          expandHitTarget
          onHoverIn={() => {
            controller.setToggleHovered(true);
          }}
          onHoverOut={() => {
            controller.setToggleHovered(false);
          }}
          onPress={handleToggle}
          onPressIn={() => {
            controller.setTogglePressed(true);
          }}
          onPressOut={() => {
            controller.setTogglePressed(false);
          }}
          style={styles.toggleButtonStyle}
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
            <TextPrimitive as="span" style={styles.toggleTextStyle}>
              {state.expanded ? state.collapseLabel : state.expandLabel}
            </TextPrimitive>
          </MotionView>
        </PressablePrimitive>
      ) : null}
      {state.hasAuthor || state.hasCite ? (
        <Box as="footer" style={styles.footerStyle}>
          {state.hasAuthor ? (
            <TextPrimitive
              as="span"
              style={styles.authorTextStyle}
              testId={props.testId !== undefined ? `${props.testId}-author` : undefined}
            >
              {`— ${props.author ?? ""}`}
            </TextPrimitive>
          ) : null}
          {state.hasAuthor && state.hasCite ? (
            <TextPrimitive as="span" style={styles.separatorTextStyle}>
              ,
            </TextPrimitive>
          ) : null}
          {state.hasCite ? (
            <TextPrimitive
              as="cite"
              style={styles.citeTextStyle}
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
