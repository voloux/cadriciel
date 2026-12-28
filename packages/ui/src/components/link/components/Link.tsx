import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { FontWeightStyleResolver, SurfaceEffectsResolver } from "../../../shared/index.js";
import { LinkController } from "../controllers/link_controller.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { LinkProps } from "../types/link_props.js";

export function Link(props: LinkProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const tone = props.tone ?? config.defaults.link.tone;
  const underline = props.underline ?? config.defaults.link.underline;
  const isExternal = props.external === true;
  const isDisabled = props.disabled === true;
  const isRtl = useVolouxContext().direction === "rtl";

  const [interactionState, controller] = useMvcController<InteractionState, LinkController>(
    () => new LinkController({ disabled: isDisabled }),
    (instance) => {
      instance.syncDisabled(isDisabled);
    },
  );

  const { hovered, focusVisible: focused } = interactionState;

  const { onPress } = props;

  const handlePress = useCallback((): void => {
    if (!controller.canTriggerPress()) {
      return;
    }
    if (onPress !== undefined) {
      onPress();
    }
  }, [controller, onPress]);

  const handleHoverIn = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handleHoverOut = useCallback((): void => {
    controller.handleHoverOut();
  }, [controller]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus(shouldShowFocusRing());
  }, [controller, shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
  }, [controller]);

  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );
  const showUnderline = controller.shouldShowUnderline(underline);
  const linkColor = hovered ? schemeTokens.ramps[tone].step12 : schemeTokens.ramps[tone].step11;

  const computedStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline",
      // Has no effect on inline text, but keeps the link its own size as a flex or grid item.
      width: "fit-content",
      // For React Native, where text and icon are boxes: side by side, the icon on the last line.
      flexDirection: "row",
      alignItems: "flex-end",
      color: linkColor,
      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      textDecoration: underline === "none" ? "none" : "underline",
      textDecorationColor: showUnderline ? linkColor : "transparent",
      textDecorationThickness: "from-font",
      textUnderlineOffset: "0.18em",
      opacity: isDisabled ? config.interaction.disabledOpacity : 1,
      borderRadius: tokens.radii.xs,
      outline: "none",
      // A link that wraps gets a complete ring around each line.
      boxDecorationBreak: "clone",
      backgroundColor: "transparent",
      borderWidth: 0,
      padding: 0,
      // Whoever copies a sentence also gets the words of its links.
      userSelect: "auto",
      transition: reducedMotion
        ? undefined
        : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), text-decoration-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };

    return {
      ...base,
      ...props.style,
      boxShadow: SurfaceEffectsResolver.layerFocusRing(
        focused ? focusRingShadow : undefined,
        props.style?.boxShadow,
      ),
    };
  }, [
    tokens.radii.xs,
    linkColor,
    config.typography.weights.medium,
    config.interaction.disabledOpacity,
    focusRingShadow,
    underline,
    showUnderline,
    reducedMotion,
    isDisabled,
    focused,
    props.style,
  ]);

  return (
    <PressablePrimitive
      ariaCurrent={props.ariaCurrent}
      ariaLabel={props.ariaLabel}
      disabled={isDisabled}
      href={props.href}
      id={props.id}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPress={handlePress}
      ref={props.ref}
      rel={isExternal ? "noopener noreferrer" : undefined}
      style={computedStyle}
      suppressDefaultFocusRing
      target={isExternal ? "_blank" : undefined}
      testId={props.testId}
      type={props.href === undefined ? "button" : undefined}
    >
      <TextPrimitive
        as="span"
        style={{
          flexShrink: 1,
          color: linkColor,
          transition: reducedMotion
            ? undefined
            : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
      >
        {props.children}
      </TextPrimitive>
      {isExternal ? (
        // A browser may start a new line before an icon. The joiner keeps this one with the last word.
        <Box
          ariaHidden
          as="span"
          style={{
            flexDirection: "row",
            alignItems: "center",
            whiteSpace: "nowrap",
            userSelect: "none",
          }}
        >
          <TextPrimitive as="span">{"\u2060"}</TextPrimitive>
          <Icon
            color={linkColor}
            mirrorInRtl
            name="box-arrow-up-right"
            size="sm"
            style={{
              marginInlineStart: tokens.spacing["1"] ?? 4,
              verticalAlign: "middle",
              transform:
                hovered && !isDisabled && !reducedMotion
                  ? `translate(${isRtl ? "-2px" : "2px"}, -2px)`
                  : "translate(0px, 0px)",
              transition: reducedMotion
                ? undefined
                : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
          />
        </Box>
      ) : null}
    </PressablePrimitive>
  );
}
