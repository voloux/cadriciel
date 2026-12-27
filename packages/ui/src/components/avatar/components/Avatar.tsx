import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, MediaPrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { PaintStyleResolver } from "../../../shared/index.js";
import { AvatarController } from "../controllers/avatar_controller.js";
import { AvatarStyleResolver } from "../styles/avatar_style_resolver.js";

import type { ReactElement } from "react";

import type { AvatarProps } from "../types/avatar_props.js";
import type { AvatarState } from "../types/avatar_state.js";

export function Avatar(props: AvatarProps): ReactElement {
  const {
    src,
    alt,
    name = "",
    size = "md",
    shape,
    tone,
    presence,
    pulse = false,
    storyRing = false,
    decorative = false,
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
  const resolvedShape = shape ?? config.defaults.avatar.shape;

  const [state, controller] = useMvcController<AvatarState, AvatarController>(
    () =>
      new AvatarController({
        src,
        alt,
        name,
        size,
        shape: resolvedShape,
        tone,
        presence,
        pulse,
        storyRing,
        decorative,
        ariaLabel,
        reducedMotion,
      }),
    (activeController) => {
      activeController.syncOptions({
        src,
        alt,
        name,
        size,
        shape: resolvedShape,
        tone,
        presence,
        pulse,
        storyRing,
        decorative,
        ariaLabel,
        reducedMotion,
      });
    },
  );

  const handleImageError = useCallback((): void => {
    controller.handleImageError();
  }, [controller]);

  const handleImageLoad = useCallback((): void => {
    controller.handleImageLoad();
  }, [controller]);

  const given = useMemo(() => PaintStyleResolver.split(style), [style]);
  const { foreground: fillInk } = useSurfaceContent({ fill: given.fill }).activeTokens;
  const styles = useMemo(
    () => AvatarStyleResolver.resolve({ tokens, config, scheme, state, given, fillInk }),
    [tokens, config, scheme, state, given, fillInk],
  );

  let fallbackContent: ReactElement | null = null;
  if (!state.showImage || !state.isImageLoaded) {
    fallbackContent = state.hasName ? (
      <TextPrimitive
        as="span"
        style={styles.initialsStyle}
        testId={!state.showImage && testId !== undefined ? `${testId}-initials` : undefined}
      >
        {state.initials}
      </TextPrimitive>
    ) : (
      <Icon
        color={styles.fallbackColor}
        name="person-fill"
        size={styles.fallbackIconSize}
        testId={!state.showImage && testId !== undefined ? `${testId}-fallback-icon` : undefined}
      />
    );
  }

  return (
    <Box
      ariaHidden={state.decorative ? true : undefined}
      ariaLabel={state.decorative ? undefined : state.resolvedLabel}
      id={id}
      onPointerEnter={() => {
        controller.setHovered(true);
      }}
      onPointerLeave={() => {
        controller.setHovered(false);
      }}
      ref={ref}
      role={state.decorative ? undefined : "img"}
      style={styles.rootStyle}
      testId={testId}
    >
      <Box style={styles.discStyle} testId={testId !== undefined ? `${testId}-disc` : undefined}>
        {fallbackContent}
        {state.showImage && src !== undefined ? (
          <MediaPrimitive
            alt={alt ?? name}
            decorative={state.decorative}
            height={styles.dimension}
            objectFit="cover"
            onError={handleImageError}
            onLoad={handleImageLoad}
            src={src}
            style={styles.imageStyle}
            testId={testId !== undefined ? `${testId}-image` : undefined}
            width={styles.dimension}
          />
        ) : null}
      </Box>

      {state.presence !== undefined && styles.presenceStyle !== undefined ? (
        <Box
          ariaLabel={`Status: ${state.presence}`}
          role="status"
          style={styles.presenceStyle}
          testId={testId !== undefined ? `${testId}-presence` : undefined}
        >
          {styles.pulseRingStyle !== undefined ? (
            <Box ariaHidden style={styles.pulseRingStyle} />
          ) : null}
        </Box>
      ) : null}
    </Box>
  );
}
