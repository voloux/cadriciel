import { Fragment, useMemo, useSyncExternalStore } from "react";

import { MotionView } from "@voloux/ui/motion";
import { Box, TextPrimitive, isApplePlatform } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveKbdStyle } from "../styles/resolve-kbd-style.js";
import { formatKbdSequence } from "../utils/format-kbd-sequence.js";

import type { ReactElement } from "react";

import type { KbdProps } from "../types/kbd-props.js";

function resolveIsApple(platform: KbdProps["platform"], detectedApple: boolean): boolean {
  if (platform === "mac" || platform === "ios") {
    return true;
  }
  if (platform === "windows" || platform === "linux" || platform === "android") {
    return false;
  }
  return detectedApple;
}

function subscribeToNothing(): () => void {
  return () => undefined;
}

function getServerIsApple(): boolean {
  return false;
}

export function Kbd(props: KbdProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();

  // Platform detection reads `navigator`, which the server cannot see. Going through
  // useSyncExternalStore keeps the server and hydration render identical (non-Apple glyphs) and
  // switches to the detected platform right after hydration instead of mismatching.
  const detectedApple = useSyncExternalStore(subscribeToNothing, isApplePlatform, getServerIsApple);
  const isApple = resolveIsApple(props.platform, detectedApple);
  const size = props.size ?? "sm";
  const pressed = props.pressed === true;

  const sequence = useMemo(() => formatKbdSequence(props.keys, isApple), [props.keys, isApple]);

  const resolvedStyle = useMemo(
    () => resolveKbdStyle(tokens, config, scheme, { size, pressed }),
    [tokens, config, scheme, size, pressed],
  );

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const accessibleLabel = props.ariaLabel ?? sequence.ariaLabel;

  return (
    <Box
      ariaLabel={accessibleLabel}
      id={props.id}
      role="img"
      style={{
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["1"] ?? 4,
        ...props.style,
      }}
      testId={props.testId}
    >
      {sequence.items.map((item, position) => (
        <Fragment key={item.id}>
          {position > 0 && props.separator !== undefined && props.separator.length > 0 ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {props.separator}
            </TextPrimitive>
          ) : null}
          <MotionView
            reducedMotion={config.motion.reducedMotion}
            scale={pressed ? 0.97 : 1}
            style={{ display: "inline-flex" }}
            tier="micro"
            translateY={pressed ? 2 : 0}
          >
            <SurfaceFrame
              as="span"
              emphasis="outline"
              radius={tokens.radii.xs}
              state={pressed ? "press" : "rest"}
              style={resolvedStyle.keycapStyle}
              tier="raised"
            >
              <TextPrimitive as="kbd" selectable={false} style={resolvedStyle.textStyle}>
                {item.label}
              </TextPrimitive>
            </SurfaceFrame>
          </MotionView>
        </Fragment>
      ))}
    </Box>
  );
}
