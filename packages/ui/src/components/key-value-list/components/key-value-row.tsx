import { useCallback, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive, useClipboard } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { renderTextSlot } from "../../../utils/render-text-slot.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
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
  const haptics = useTactileFeedback();
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const { copied, copy } = useClipboard(1600);
  const [copyHovered, setCopyHovered] = useState(false);
  const [copyFocused, setCopyFocused] = useState(false);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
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
      style={{
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["1"] ?? 4,
        paddingBlock: tokens.spacing["2.5"] ?? 10,
        paddingInline: tokens.spacing["1.5"] ?? 6,
        borderWidth: 0,
        borderBottomWidth: showDivider ? Math.max(1, config.surface.border.width) : 0,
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
          fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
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

        {/* Nothing to copy when the value is not text and no copyValue was given. */}
        {item.copyable === true && copyText.length > 0 ? (
          <PressablePrimitive
            ariaLabel={copied ? `Copied ${item.label}` : `Copy ${item.label}`}
            onBlur={() => {
              setCopyFocused(false);
            }}
            onFocus={() => {
              setCopyFocused(focusModality.shouldShowFocusRing());
            }}
            onHoverIn={() => {
              setCopyHovered(true);
            }}
            onHoverOut={() => {
              setCopyHovered(false);
            }}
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
              borderColor: copyHovered ? schemeTokens.borderStrong : schemeTokens.borderSubtle,
              outlineStyle: "none",
              backgroundColor: copyHovered ? schemeTokens.ramps.neutral.step3 : "transparent",
              boxShadow: copyFocused ? focusRingShadow : undefined,
              color: copied ? schemeTokens.ramps.success.step11 : schemeTokens.foregroundMuted,
              transition: reducedMotion
                ? undefined
                : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={testIdPrefix !== undefined ? `${testIdPrefix}-copy-${item.key}` : undefined}
            type="button"
          >
            <Box
              ariaHidden
              as="span"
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
              <Icon name={copied ? "check-lg" : "copy"} size={13} />
            </Box>
          </PressablePrimitive>
        ) : null}
      </Box>
    </Box>
  );
}
