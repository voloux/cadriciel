import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useHaptics, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive, useClipboard } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { HeadingController } from "../controllers/heading_controller.js";
import { HeadingStyleResolver } from "../styles/heading_style_resolver.js";

import type { ReactElement } from "react";

import type { HeadingProps } from "../types/heading_props.js";
import type { HeadingState } from "../types/heading_state.js";
import type { HeadingStyles } from "../types/heading_styles.js";

export function Heading(props: HeadingProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const { copied, copy } = useClipboard();
  const haptics = useHaptics(config.interaction.haptics);

  const [state, controller] = useMvcController<HeadingState, HeadingController>(
    () =>
      new HeadingController({
        level: props.level,
        id: props.id,
        anchorId: props.anchorId,
        anchorHref: props.anchorHref,
        copyAnchorLabel: props.copyAnchorLabel,
        copiedAnchorLabel: props.copiedAnchorLabel ?? messages.copied,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (activeController) => {
      activeController.syncOptions({
        level: props.level,
        id: props.id,
        anchorId: props.anchorId,
        anchorHref: props.anchorHref,
        copyAnchorLabel: props.copyAnchorLabel,
        copiedAnchorLabel: props.copiedAnchorLabel ?? messages.copied,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  const anchorVisible = state.headingHovered || state.anchorFocused || copied;

  const styles = useMemo(
    (): HeadingStyles =>
      HeadingStyleResolver.resolve({
        tokens,
        config,
        scheme,
        level: state.level,
        size: props.size,
        tone: props.tone,
        align: props.align,
        style: props.style,
        anchorVisible,
        copied,
        reducedMotion: state.reducedMotion,
      }),
    [
      tokens,
      config,
      scheme,
      state.level,
      props.size,
      props.tone,
      props.align,
      props.style,
      anchorVisible,
      copied,
      state.reducedMotion,
    ],
  );

  const handleCopyAnchor = useCallback((): void => {
    controller.copyAnchor(copy, () => {
      haptics.trigger("success");
    });
  }, [controller, copy, haptics]);

  if (!state.hasAnchor) {
    return (
      <TextPrimitive
        ariaLabel={props.ariaLabel}
        as={state.tag}
        id={state.resolvedId}
        numberOfLines={props.numberOfLines}
        selectable={props.selectable}
        style={styles.headingStyle}
        testId={props.testId}
      >
        {props.children}
      </TextPrimitive>
    );
  }

  return (
    <Box
      onPointerEnter={() => {
        controller.setHeadingHovered(true);
      }}
      onPointerLeave={() => {
        controller.setHeadingHovered(false);
      }}
      style={styles.anchorRowStyle}
    >
      <TextPrimitive
        ariaLabel={props.ariaLabel}
        as={state.tag}
        id={state.resolvedId}
        numberOfLines={props.numberOfLines}
        selectable={props.selectable}
        style={styles.headingStyle}
        testId={props.testId}
      >
        {props.children}
      </TextPrimitive>
      <PressablePrimitive
        ariaLabel={copied ? state.copiedLabel : state.copyLabel}
        onBlur={() => {
          controller.setAnchorFocused(false);
        }}
        onFocus={() => {
          controller.setAnchorFocused(true);
        }}
        onPress={handleCopyAnchor}
        style={styles.anchorButtonStyle}
        testId={props.testId !== undefined ? `${props.testId}-anchor` : undefined}
        type="button"
      >
        <Icon color={styles.anchorColor} name={copied ? "check-lg" : "link-45deg"} size={14} />
        {copied ? (
          <TextPrimitive as="span" style={styles.copiedTextStyle}>
            {state.copiedLabel}
          </TextPrimitive>
        ) : null}
      </PressablePrimitive>
    </Box>
  );
}
