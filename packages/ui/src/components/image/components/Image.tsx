import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MediaPrimitive,
  PressablePrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { ImageController } from "../controllers/image_controller.js";
import { ImageStyleResolver } from "../styles/image_style_resolver.js";

import type { ReactElement } from "react";

import type { ImageProps } from "../types/image_props.js";
import type { ImageState } from "../types/image_state.js";

export function Image(props: ImageProps): ReactElement {
  const {
    src,
    alt,
    aspectRatio,
    fit = "cover",
    width = "100%",
    height,
    placeholderColor,
    radius,
    fallback,
    loading = "lazy",
    decorative = false,
    onPress,
    onLoad,
    onError,
    ariaLabel,
    id,
    testId,
    style,
    ref,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const [state, controller] = useMvcController<ImageState, ImageController>(
    () => new ImageController({ src, reducedMotion, interactive: onPress !== undefined }),
    (activeController) => {
      activeController.syncOptions({ src, reducedMotion, interactive: onPress !== undefined });
    },
  );

  const pressMotion = usePressMotion({
    pressed: state.pressed,
    hovered: state.hovered,
    disabled: onPress === undefined,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion: state.reducedMotion,
  });

  const handleLoad = useCallback((): void => {
    controller.handleLoad(onLoad);
  }, [controller, onLoad]);

  const handleError = useCallback((): void => {
    controller.handleError(onError);
  }, [controller, onError]);

  const styles = useMemo(
    () =>
      ImageStyleResolver.resolve({
        tokens,
        config,
        scheme,
        state,
        width,
        height,
        aspectRatio,
        placeholderColor,
        radius,
        style,
      }),
    [tokens, config, scheme, state, width, height, aspectRatio, placeholderColor, radius, style],
  );

  const boxElement = onPress !== undefined ? "span" : "div";
  const mediaNode = state.hasError ? (
    <Box
      as={boxElement}
      style={styles.fallbackWrapperStyle}
      testId={testId !== undefined ? `${testId}-fallback` : undefined}
    >
      {fallback !== undefined ? (
        fallback
      ) : (
        <Box
          ariaHidden={decorative ? true : undefined}
          as="span"
          style={styles.fallbackInnerStyle}
          testId={testId !== undefined ? `${testId}-fallback-default` : undefined}
        >
          <Icon color={styles.fallbackIconColor} name="image-alt" size="lg" />
          <TextPrimitive as="span" style={styles.fallbackTextStyle}>
            {alt.length > 0 ? alt : "Image unavailable"}
          </TextPrimitive>
        </Box>
      )}
    </Box>
  ) : (
    <MediaPrimitive
      alt={alt}
      decorative={decorative}
      height="100%"
      loading={loading}
      objectFit={fit}
      onError={handleError}
      onLoad={handleLoad}
      src={src}
      style={styles.mediaStyle}
      testId={testId !== undefined ? `${testId}-media` : undefined}
      width="100%"
    />
  );

  const content =
    styles.contentStyle === undefined || state.hasError ? (
      mediaNode
    ) : (
      <Box as={boxElement} style={styles.contentStyle}>
        {mediaNode}
      </Box>
    );

  if (onPress !== undefined) {
    return (
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        style={styles.motionContainerStyle}
        tier="micro"
        translateY={pressMotion.translateY}
      >
        <PressablePrimitive
          ariaLabel={ariaLabel ?? alt}
          id={id}
          onBlur={() => {
            controller.setFocused(false);
          }}
          onFocus={() => {
            controller.setFocused(shouldShowFocusRing());
          }}
          onHoverIn={() => {
            controller.setHovered(true);
          }}
          onHoverOut={() => {
            controller.setHovered(false);
            controller.setPressed(false);
          }}
          onPress={onPress}
          onPressIn={() => {
            controller.setPressed(true);
          }}
          onPressOut={() => {
            controller.setPressed(false);
          }}
          ref={ref}
          style={styles.pressableFrameStyle}
          testId={testId}
          type="button"
        >
          {content}
        </PressablePrimitive>
      </MotionView>
    );
  }

  return (
    <Box id={id} ref={ref} style={styles.frameStyle} testId={testId}>
      {content}
    </Box>
  );
}
