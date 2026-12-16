import { useCallback, useMemo, useState } from "react";

import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive, useClipboard } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveInlineCodeStyle } from "../styles/resolve-inline-code-style.js";

import type { ReactElement } from "react";

import type { InlineCodeProps } from "../types/inline-code-props.js";

export function InlineCode(props: InlineCodeProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = config.motion.reducedMotion === "instant" || systemReducedMotion;
  const { copied, copy } = useClipboard();
  const haptics = useHaptics(config.interaction.haptics);

  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: props.copyable !== true,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const tone = props.tone ?? "neutral";
  const size = props.size ?? "sm";
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const ramp = schemeTokens.ramps[tone];
  const pillBg = hovered && props.copyable === true ? ramp.step4 : ramp.step3;
  const pillBorder = tone === "neutral" ? schemeTokens.borderSubtle : ramp.step6;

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
    <Box
      as="span"
      id={props.copyable === true ? undefined : props.id}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "baseline",
        paddingInline: padX + 2,
        paddingBlock: padY,
        borderRadius: tokens.radii.xs,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: pillBorder,
        backgroundColor: pillBg,
        verticalAlign: "baseline",
        transition: reducedMotion
          ? undefined
          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      }}
      testId={props.copyable === true ? undefined : props.testId}
    >
      <TextPrimitive as="code" style={codeStyle}>
        {props.children}
      </TextPrimitive>
      {props.copyable === true && copied ? (
        <Box
          as="span"
          style={{
            position: "absolute",
            bottom: "calc(100% + 4px)",
            // Physical `left` on purpose: the -50% translate is physical, so a logical inset
            // would push the tooltip off-centre in RTL.
            left: "50%",
            transform: "translateX(-50%)",
            display: "inline-flex",
            alignItems: "center",
            gap: 2,
            paddingInline: 6,
            paddingBlock: 2,
            borderRadius: tokens.radii.xs,
            backgroundColor: schemeTokens.ramps.success.step3,
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: schemeTokens.ramps.success.step7,
            whiteSpace: "nowrap",
            pointerEvents: "none",
            zIndex: config.layout.zIndex.tooltip,
            animation: reducedMotion
              ? undefined
              : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-enter) both",
          }}
          testId={props.testId !== undefined ? `${props.testId}-copied` : undefined}
        >
          <Icon color={schemeTokens.ramps.success.step11} name="check-lg" size={10} />
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              color: schemeTokens.ramps.success.step11,
            }}
          >
            {copiedLabel}
          </TextPrimitive>
        </Box>
      ) : null}
    </Box>
  );

  if (props.copyable !== true) {
    return chipContent;
  }

  return (
    <>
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
      {/* Always-mounted polite region so the copy confirmation is announced, not only shown. */}
      <Box
        ariaLive="polite"
        as="span"
        role="status"
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          overflow: "hidden",
          opacity: 0,
          pointerEvents: "none",
        }}
      >
        {copied ? copiedLabel : ""}
      </Box>
    </>
  );
}
