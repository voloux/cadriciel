import { useCallback, useMemo, useState } from "react";

import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/motion";
import {
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
  useClipboard,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveInlineCodeStyle } from "../styles/resolve-inline-code-style.js";

import type { ReactElement } from "react";

import type { SurfaceInteractionState } from "@voloux/surface";

import type { InlineCodeProps } from "../types/inline-code-props.js";

export function InlineCode(props: InlineCodeProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = config.motion.reducedMotion === "instant" || systemReducedMotion;
  const { copied, copy } = useClipboard();
  const haptics = useHaptics({
    enabled: config.interaction.haptics.enabled,
    intensity: config.interaction.haptics.intensity,
  });

  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: props.copyable !== true,
    pressScale: 0.96,
    hoverLift: 0,
    reducedMotion,
  });

  const tone = props.tone ?? "neutral";
  const size = props.size ?? "sm";
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  let surfaceState: SurfaceInteractionState | undefined;
  if (props.copyable === true) {
    if (pressed) {
      surfaceState = "press";
    } else if (hovered) {
      surfaceState = "hover";
    }
  }

  const codeStyle = useMemo(
    () => resolveInlineCodeStyle(tokens, config, scheme, { size, tone, style: props.style }),
    [tokens, config, scheme, size, tone, props.style],
  );

  const resolvedCopyValue =
    props.copyValue ?? (typeof props.children === "string" ? props.children : "");

  const handleCopy = useCallback((): void => {
    if (resolvedCopyValue.length === 0) {
      return;
    }
    const runCopy = async (): Promise<void> => {
      const didCopy = await copy(resolvedCopyValue);
      if (didCopy) {
        haptics.trigger("success");
      }
    };
    void runCopy();
  }, [copy, haptics, resolvedCopyValue]);

  const padX = tokens.spacing["1"] ?? 4;
  const padY = Math.max(1, Math.round((tokens.spacing["1"] ?? 4) / 2));
  const copiedLabel = props.copiedLabel ?? "Copied";

  const chipContent = (
    <SurfaceFrame
      as="span"
      emphasis="soft"
      id={props.copyable === true ? undefined : props.id}
      radius={tokens.radii.xs}
      state={surfaceState}
      style={{
        display: "inline-flex",
        alignItems: "baseline",
        gap: padX,
        paddingInline: padX + 2,
        paddingBlock: padY,
        verticalAlign: "baseline",
      }}
      testID={props.copyable === true ? undefined : props.testId}
      tier="recessed"
      tone={tone}
    >
      <TextPrimitive as="code" style={codeStyle}>
        {props.children}
      </TextPrimitive>
      {props.copyable === true && copied ? (
        <TextPrimitive
          as="span"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 2,
            fontSize: tokens.typography.xs.fontSize,
            lineHeight: tokens.typography.xs.lineHeight,
            color: schemeTokens.ramps.success.step11,
            animation: reducedMotion
              ? undefined
              : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both",
          }}
          testId={props.testId !== undefined ? `${props.testId}-copied` : undefined}
        >
          <StructuralIcon
            color={schemeTokens.ramps.success.step11}
            name="check"
            size={10}
            strokeWidth={config.icons.strokeWidth}
          />
          {copiedLabel}
        </TextPrimitive>
      ) : null}
    </SurfaceFrame>
  );

  if (props.copyable !== true) {
    return chipContent;
  }

  return (
    <PressablePrimitive
      ariaLabel={props.ariaLabel ?? (copied ? copiedLabel : `Copy ${resolvedCopyValue}`)}
      id={props.id}
      onHoverIn={() => {
        setHovered(true);
      }}
      onHoverOut={() => {
        setHovered(false);
      }}
      onPress={handleCopy}
      onPressIn={() => {
        setPressed(true);
      }}
      onPressOut={() => {
        setPressed(false);
      }}
      style={{
        display: "inline-flex",
        alignItems: "baseline",
        padding: 0,
        borderWidth: 0,
        backgroundColor: "transparent",
        cursor: "pointer",
      }}
      testId={props.testId}
      type="button"
    >
      <MotionView
        opacity={pressMotion.opacity}
        reducedMotion={config.motion.reducedMotion}
        scale={pressMotion.scale}
        style={{ display: "inline-flex" }}
        tier="micro"
      >
        {chipContent}
      </MotionView>
    </PressablePrimitive>
  );
}
