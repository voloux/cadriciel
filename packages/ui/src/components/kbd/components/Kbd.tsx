import { Fragment, useMemo, useSyncExternalStore } from "react";

import { useMvcController } from "@voloux/ui/core";
import { MotionView } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { KbdController } from "../controllers/kbd_controller.js";
import { KbdStyleResolver } from "../styles/kbd_style_resolver.js";

import type { ReactElement } from "react";

import type { KbdProps } from "../types/kbd_props.js";
import type { KbdState } from "../types/kbd_state.js";
import type { KbdStyles } from "../types/kbd_styles.js";

export function Kbd(props: KbdProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();

  // Platform detection reads `navigator`, which the server cannot see. Going through
  // useSyncExternalStore keeps the server and hydration render identical (non-Apple glyphs) and
  // switches to the detected platform right after hydration instead of mismatching.
  const detectedApple = useSyncExternalStore(
    KbdController.subscribeToNothing,
    KbdController.getClientIsApple,
    KbdController.getServerIsApple,
  );

  const [state] = useMvcController<KbdState, KbdController>(
    () =>
      new KbdController({
        platform: props.platform,
        detectedApple,
        size: props.size,
        pressed: props.pressed,
      }),
    (controller) => {
      controller.syncOptions({
        platform: props.platform,
        detectedApple,
        size: props.size,
        pressed: props.pressed,
      });
    },
  );

  const sequence = useMemo(
    () => KbdController.formatSequence(props.keys, state.isApple),
    [props.keys, state.isApple],
  );

  const styles = useMemo(
    (): KbdStyles =>
      KbdStyleResolver.resolve({
        tokens,
        config,
        scheme,
        size: state.size,
        pressed: state.pressed,
        style: props.style,
      }),
    [tokens, config, scheme, state.size, state.pressed, props.style],
  );

  const accessibleLabel = props.ariaLabel ?? sequence.ariaLabel;

  return (
    <Box
      ariaLabel={accessibleLabel}
      dir="ltr"
      id={props.id}
      role="img"
      style={styles.containerStyle}
      testId={props.testId}
    >
      {sequence.items.map((item, position) => (
        <Fragment key={item.id}>
          {position > 0 && props.separator !== undefined && props.separator.length > 0 ? (
            <TextPrimitive as="span" style={styles.separatorStyle}>
              {props.separator}
            </TextPrimitive>
          ) : null}
          <MotionView
            reducedMotion={config.motion.reducedMotion}
            scale={state.pressed ? 0.97 : 1}
            style={{ display: "inline-flex" }}
            tier="micro"
            translateY={state.pressed ? 2 : 0}
          >
            <SurfaceFrame
              as="span"
              emphasis="outline"
              radius={tokens.radii.xs}
              state={state.pressed ? "press" : "rest"}
              style={styles.keycapStyle}
              tier="raised"
            >
              <TextPrimitive as="kbd" selectable={false} style={styles.textStyle} translate="no">
                {item.label}
              </TextPrimitive>
            </SurfaceFrame>
          </MotionView>
        </Fragment>
      ))}
    </Box>
  );
}
