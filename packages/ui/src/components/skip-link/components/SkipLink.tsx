import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import {
  ButtonRadiusResolver,
  PaintStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { SkipLinkController } from "../controllers/skip_link_controller.js";
import { SkipLinkStyleResolver } from "../styles/skip_link_style_resolver.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";

import type { SkipLinkProps } from "../types/skip_link_props.js";

export function SkipLink(props: SkipLinkProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const [interaction, controller] = useMvcController<InteractionState, SkipLinkController>(
    () => new SkipLinkController(),
  );

  const targetId = props.targetId ?? "main";
  const label = props.label ?? messages.skipToContent;
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const linkStyle = useMemo(
    () =>
      SkipLinkStyleResolver.resolveLinkStyle({
        focused: interaction.focused,
        isMotionReduced,
        config,
        tokens,
        schemeTokens,
        // The focus ring goes around the painted corners.
        style: { ...given.corners, ...given.outer },
      }),
    [interaction.focused, isMotionReduced, config, tokens, schemeTokens, given],
  );

  return (
    <PressablePrimitive
      href={`#${targetId}`}
      id={props.id}
      onBlur={() => {
        controller.handleBlur();
      }}
      onFocus={() => {
        if (shouldShowFocusRing()) {
          controller.handleFocus();
        }
      }}
      onPress={props.onPress}
      ref={props.ref}
      style={linkStyle}
      testId={props.testId}
    >
      <SurfaceFrame
        as="span"
        emphasis="solid"
        radius={ButtonRadiusResolver.resolve(tokens)}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          paddingInline: tokens.spacing["4"] ?? 16,
          paddingBlock: tokens.spacing["2.5"] ?? 10,
          ...given.paint,
        }}
        tier="floating"
        tone="brand"
      >
        <TextPrimitive
          as="span"
          style={{
            fontFamily,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${tokens.typography.sm.lineHeight}px`,
            fontWeight: SkipLinkStyleResolver.resolveSemiboldWeight(config),
            color: "inherit",
            ...UiLabelStyleResolver.resolveButton(config),
          }}
        >
          {label}
        </TextPrimitive>
      </SurfaceFrame>
    </PressablePrimitive>
  );
}
