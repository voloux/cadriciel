import { useCallback } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive, useClipboard } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  PillRadiusResolver,
  SurfaceEffectsResolver,
  TextSlot,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { KeyValueListController } from "../controllers/key_value_list_controller.js";
import { resolveKeyValueCopyText } from "../utils/resolve_key_value_copy_text.js";

import type { ReactElement } from "react";

import type { KeyValueListState } from "../types/key_value_list_state.js";
import type { KeyValueRowProps } from "../types/key_value_row_props.js";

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
  const [state, controller] = useMvcController<KeyValueListState, KeyValueListController>(
    () => new KeyValueListController({ itemCount: 1, dividers: showDivider }),
  );
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const copyText = resolveKeyValueCopyText(item.value, item.copyValue);
  const copyHovered = state.hoveredCopyKey === item.key;
  const copyFocused = state.focusedCopyKey === item.key;

  const handleCopy = useCallback((): void => {
    void controller.copyValue(item.key, copyText, copy, onCopy, haptics.trigger);
  }, [controller, item.key, copyText, copy, onCopy, haptics.trigger]);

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
          lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
          fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
          color: schemeTokens.foregroundMuted,
        }}
        testId={testIdPrefix !== undefined ? `${testIdPrefix}-dt-${item.key}` : undefined}
      >
        <TextSlot content={item.label} />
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
          lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
          fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
          fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
          color: schemeTokens.foreground,
        }}
        testId={testIdPrefix !== undefined ? `${testIdPrefix}-dd-${item.key}` : undefined}
      >
        <Box style={{ display: "inline-flex", alignItems: "center", minWidth: 0 }}>
          <TextSlot content={item.value} />
        </Box>

        {item.badge !== undefined && item.badge.length > 0 ? (
          <SurfaceFrame
            as="span"
            distinct
            emphasis="soft"
            radius={PillRadiusResolver.resolveBadge(tokens)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              paddingInline: tokens.spacing["2"] ?? 8,
              height: TextScaleResolver.resolveRoom(tokens, 20),
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
            }}
            tier="base"
            tone={item.badgeTone ?? "neutral"}
          >
            <TextPrimitive as="span" style={UiLabelStyleResolver.resolveBadge(config)}>
              {item.badge}
            </TextPrimitive>
          </SurfaceFrame>
        ) : null}

        {item.copyable === true && copyText.length > 0 ? (
          <PressablePrimitive
            ariaLabel={copied ? `Copied ${item.label}` : `Copy ${item.label}`}
            onBlur={() => {
              controller.handleCopyBlur();
            }}
            onFocus={() => {
              controller.handleCopyFocus(item.key, focusModality.shouldShowFocusRing());
            }}
            onHoverIn={() => {
              controller.handleCopyHoverIn(item.key);
            }}
            onHoverOut={() => {
              controller.handleCopyHoverOut();
            }}
            onPress={handleCopy}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: TextScaleResolver.resolveRoom(tokens, 24),
              height: TextScaleResolver.resolveRoom(tokens, 24),
              padding: 0,
              margin: 0,
              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
              ...BorderStyleResolver.resolve(
                tokens,
                schemeTokens,
                copyHovered ? schemeTokens.borderStrong : schemeTokens.borderSubtle,
              ),
              outlineStyle: "none",
              backgroundColor: copyHovered
                ? TonalFillResolver.resolve(schemeTokens)
                : "transparent",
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
              <Icon
                name={copied ? "check-lg" : "copy"}
                size={TextScaleResolver.resolve(tokens, 13)}
              />
            </Box>
          </PressablePrimitive>
        ) : null}
      </Box>
    </Box>
  );
}
