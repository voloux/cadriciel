import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import {
  AnchorLayerPrimitive,
  Box,
  Icon,
  PressablePrimitive,
  TextPrimitive,
  useClipboard,
} from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { readNodeText } from "../../../shared/index.js";
import { InlineCodeController } from "../controllers/inline_code_controller.js";
import { InlineCodeStyleResolver } from "../styles/inline_code_style_resolver.js";

import type { ReactElement } from "react";

import type { InlineCodeProps } from "../types/inline_code_props.js";
import type { InlineCodeState } from "../types/inline_code_state.js";
import type { InlineCodeStyles } from "../types/inline_code_styles.js";

export function InlineCode(props: InlineCodeProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const { copied, copy } = useClipboard();
  const haptics = useHaptics(config.interaction.haptics);

  const childrenText = typeof props.children === "string" ? props.children : undefined;

  const [state, controller] = useMvcController<InlineCodeState, InlineCodeController>(
    () =>
      new InlineCodeController({
        tone: props.tone,
        size: props.size,
        copyable: props.copyable,
        copyValue: props.copyValue,
        childrenText,
        copiedLabel: props.copiedLabel ?? messages.copied,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
      }),
    (activeController) => {
      activeController.syncOptions({
        tone: props.tone,
        size: props.size,
        copyable: props.copyable,
        copyValue: props.copyValue,
        childrenText,
        copiedLabel: props.copiedLabel ?? messages.copied,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
      });
    },
  );

  const pressMotion = usePressMotion({
    pressed: state.pressed,
    hovered: state.hovered,
    disabled: !state.copyable,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion: state.reducedMotion,
  });

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const text = readNodeText(props.children);
  const styles = useMemo(
    (): InlineCodeStyles =>
      InlineCodeStyleResolver.resolve({ tokens, config, scheme, state, style: props.style, text }),
    [tokens, config, scheme, state, props.style, text],
  );

  const handleCopy = useCallback((): void => {
    controller.copyCode(copy, () => {
      haptics.trigger("success");
    });
  }, [controller, copy, haptics]);

  const chipContent = (
    <Box
      as="span"
      id={state.copyable ? undefined : props.id}
      style={styles.chipStyle}
      testId={state.copyable ? undefined : props.testId}
    >
      <TextPrimitive as="code" dir="ltr" style={styles.codeStyle} translate="no">
        {props.children}
      </TextPrimitive>
      {state.copyable && copied ? (
        <AnchorLayerPrimitive passive>
          <Box
            as="span"
            style={styles.copiedBadgeStyle}
            testId={props.testId !== undefined ? `${props.testId}-copied` : undefined}
          >
            <Icon
              color={schemeTokens.ramps.success.step11}
              name="check-lg"
              size={TextScaleResolver.resolve(tokens, 10)}
            />
            <TextPrimitive as="span" style={styles.copiedTextStyle}>
              {state.copiedLabel}
            </TextPrimitive>
          </Box>
        </AnchorLayerPrimitive>
      ) : null}
    </Box>
  );

  if (!state.copyable) {
    return chipContent;
  }

  return (
    <>
      <PressablePrimitive
        ariaLabel={
          props.ariaLabel ?? (copied ? state.copiedLabel : `Copy ${state.resolvedCopyValue}`)
        }
        id={props.id}
        onHoverIn={() => {
          controller.setHovered(true);
        }}
        onHoverOut={() => {
          controller.setHovered(false);
        }}
        onPress={handleCopy}
        onPressIn={() => {
          controller.setPressed(true);
        }}
        onPressOut={() => {
          controller.setPressed(false);
        }}
        style={styles.buttonStyle}
        testId={props.testId}
        type="button"
      >
        <MotionView
          opacity={pressMotion.opacity}
          reducedMotion={config.motion.reducedMotion}
          scale={pressMotion.scale}
          style={styles.motionStyle}
          tier="micro"
        >
          {chipContent}
        </MotionView>
      </PressablePrimitive>
      {/* Always-mounted polite region so the copy confirmation is announced, not only shown. */}
      <Box ariaLive="polite" as="span" role="status" style={styles.srStatusStyle}>
        {copied ? state.copiedLabel : ""}
      </Box>
    </>
  );
}
