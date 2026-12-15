import { useCallback, useState } from "react";

import { useHaptics, useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
  useClipboard,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { renderTextSlot } from "../../../utils/render-text-slot.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { KeyValueRowProps } from "../types/key-value-row-props.js";

function resolveCopyText(
  value: KeyValueRowProps["item"]["value"],
  copyValue: string | undefined,
): string {
  if (copyValue !== undefined) {
    return copyValue;
  }
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  return "";
}

export function KeyValueRow(props: KeyValueRowProps): ReactElement {
  const { item, showDivider, onCopy, testIdPrefix } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const { copied, copy } = useClipboard(1600);
  const [hovered, setHovered] = useState(false);

  const fontFamily = config.typography.fontFamily.sans.join(", ");
  const copyText = resolveCopyText(item.value, item.copyValue);

  const handleCopy = useCallback((): void => {
    const run = async (): Promise<void> => {
      const ok = await copy(copyText);
      if (ok) {
        haptics.trigger("success");
        if (onCopy !== undefined) {
          onCopy(item.key, copyText);
        }
      }
    };
    void run();
  }, [copy, copyText, haptics, onCopy, item.key]);

  return (
    <Box
      onPointerEnter={() => {
        setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
      }}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["1"] ?? 4,
        paddingBlock: tokens.spacing["2.5"] ?? 10,
        paddingInline: tokens.spacing["1.5"] ?? 6,
        borderRadius: tokens.radii.sm,
        backgroundColor: hovered ? schemeTokens.ramps.neutral.step2 : "transparent",
        transition: reducedMotion
          ? undefined
          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        borderBottomWidth: showDivider ? 1 : 0,
        borderStyle: showDivider ? "solid" : undefined,
        borderBottomColor: schemeTokens.borderSubtle,
        minWidth: 0,
      }}
      testId={testIdPrefix !== undefined ? `${testIdPrefix}-row-${item.key}` : undefined}
    >
      <Box
        as="dt"
        style={{
          margin: 0,
          fontFamily,
          fontSize: tokens.typography.xs.fontSize,
          lineHeight: `${tokens.typography.xs.lineHeight}px`,
          fontWeight: resolveFontWeight(config.typography.weights.medium),
          color: schemeTokens.foregroundMuted,
        }}
        testId={testIdPrefix !== undefined ? `${testIdPrefix}-dt-${item.key}` : undefined}
      >
        {renderTextSlot(item.label)}
      </Box>

      <Box
        as="dd"
        style={{
          margin: 0,
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing["2"] ?? 8,
          flexWrap: "wrap",
          fontFamily,
          fontSize: tokens.typography.sm.fontSize,
          lineHeight: `${tokens.typography.sm.lineHeight}px`,
          fontWeight: resolveFontWeight(config.typography.weights.medium),
          color: schemeTokens.foreground,
        }}
        testId={testIdPrefix !== undefined ? `${testIdPrefix}-dd-${item.key}` : undefined}
      >
        <Box style={{ display: "inline-flex", alignItems: "center", minWidth: 0 }}>
          {renderTextSlot(item.value)}
        </Box>

        {item.badge !== undefined && item.badge.length > 0 ? (
          <SurfaceFrame
            as="span"
            emphasis="soft"
            radius={tokens.radii.full}
            style={{
              display: "inline-flex",
              alignItems: "center",
              paddingInline: 8,
              height: 20,
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
            }}
            tier="base"
            tone={item.badgeTone ?? "neutral"}
          >
            <TextPrimitive as="span">{item.badge}</TextPrimitive>
          </SurfaceFrame>
        ) : null}

        {item.copyable === true ? (
          <PressablePrimitive
            ariaLabel={copied ? `Copied ${item.label}` : `Copy ${item.label}`}
            onPress={handleCopy}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 24,
              height: 24,
              padding: 0,
              margin: 0,
              borderRadius: tokens.radii.sm,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.borderSubtle,
              backgroundColor: "transparent",
              color: copied ? schemeTokens.ramps.success.step11 : schemeTokens.foregroundMuted,
              transition: reducedMotion
                ? undefined
                : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={testIdPrefix !== undefined ? `${testIdPrefix}-copy-${item.key}` : undefined}
            type="button"
          >
            <Box
              ariaHidden
              key={copied ? "copied" : "copy"}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                animation:
                  copied && !reducedMotion
                    ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : undefined,
              }}
            >
              <StructuralIcon name={copied ? "check" : "copy"} size={13} />
            </Box>
          </PressablePrimitive>
        ) : null}
      </Box>
    </Box>
  );
}
