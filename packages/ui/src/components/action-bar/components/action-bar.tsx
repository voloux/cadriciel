import { useCallback, useMemo, useState } from "react";

import { MotionView, useHaptics, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  PressablePrimitive,
  SafeAreaPrimitive,
  Icon,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  InteractiveSurface,
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ActionBarItem } from "../types/action-bar-item.js";
import type { ActionBarProps } from "../types/action-bar-props.js";

interface ActionBarKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface ActionBarButtonProps {
  readonly action: ActionBarItem;
  readonly index: number;
  readonly durationScale: number;
  readonly reducedMotion: boolean;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: ReturnType<typeof resolveFontWeight>;
  readonly minHeight: number;
  readonly paddingInline: number;
  readonly gap: number;
  readonly radiusFull: number;
  readonly testId: string | undefined;
  readonly onSelect: (action: ActionBarItem) => void;
}

function ActionBarButton(props: ActionBarButtonProps): ReactElement {
  const {
    action,
    index,
    durationScale,
    reducedMotion,
    fontFamily,
    fontSize,
    lineHeight,
    fontWeight,
    minHeight,
    paddingInline,
    gap,
    radiusFull,
    testId,
    onSelect,
  } = props;

  const staggerDelay = useStaggerDelay(index, { stepMs: 40, durationScale, reducedMotion });

  return (
    <Box
      style={{
        display: "inline-flex",
        animation: reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both",
        animationDelay: staggerDelay,
      }}
    >
      <InteractiveSurface
        accessibilityLabel={action.label}
        disabled={action.disabled}
        emphasis="soft"
        onPress={() => {
          onSelect(action);
        }}
        radius={radiusFull}
        style={{
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          gap,
          minHeight,
          paddingInline,
        }}
        testID={testId}
        tier="raised"
        tone={action.tone ?? "neutral"}
      >
        {action.icon !== undefined ? (
          <TextPrimitive as="span" style={{ display: "inline-flex", alignItems: "center" }}>
            {action.icon}
          </TextPrimitive>
        ) : null}
        <TextPrimitive
          as="span"
          style={{
            fontFamily,
            fontSize,
            lineHeight: `${lineHeight}px`,
            fontWeight,
            whiteSpace: "nowrap",
          }}
        >
          {action.label}
        </TextPrimitive>
      </InteractiveSurface>
    </Box>
  );
}

export function ActionBar(props: ActionBarProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  const [clearHovered, setClearHovered] = useState(false);
  const [clearFocused, setClearFocused] = useState(false);

  const { onClear } = props;

  const handleClear = useCallback((): void => {
    haptics.trigger("selection");
    onClear();
  }, [haptics, onClear]);

  const handleSelectAction = useCallback(
    (action: ActionBarItem): void => {
      haptics.trigger("impactLight");
      action.onPress();
    },
    [haptics],
  );

  const handleKeyDown = useCallback(
    (event: ActionBarKeyEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        haptics.trigger("selection");
        onClear();
      }
    },
    [haptics, onClear],
  );

  const containerStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "fixed",
      bottom: tokens.spacing["5"] ?? 20,
      left: "50%",
      transform: "translateX(-50%)",
      zIndex: config.layout.zIndex.overlay,
      display: "flex",
      justifyContent: "center",
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, config.layout.zIndex.overlay, props.style]);

  if (props.selectedCount <= 0) {
    return null;
  }

  const emphasis = props.emphasis ?? "glass";
  const tone = props.tone ?? "neutral";
  const countText =
    props.selectionLabel !== undefined
      ? props.selectionLabel(props.selectedCount)
      : `${props.selectedCount} selected`;

  const safeAreaEdges: ReadonlyArray<"bottom"> =
    config.layout.safeArea === "none" ? [] : ["bottom"];

  return (
    <SafeAreaPrimitive edges={safeAreaEdges} style={containerStyle}>
      <MotionView
        style={{
          display: "inline-flex",
          animation: reducedMotion
            ? undefined
            : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
        }}
        tier="standard"
      >
        <Box
          ariaLabel={props.ariaLabel ?? "Bulk actions"}
          id={props.id}
          onKeyDown={handleKeyDown}
          role="toolbar"
          tabIndex={-1}
          testId={props.testId}
        >
          <SurfaceFrame
            emphasis={emphasis}
            radius={tokens.radii.full}
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
              paddingInline: tokens.spacing["3.5"] ?? 14,
              paddingBlock: tokens.spacing["2"] ?? 8,
            }}
            tier="floating"
            tone={tone}
          >
            {/* Stable live region around the keyed (re-mounting) count so a changed
                selection size is announced, not only animated. */}
            <Box ariaLive="polite" role="status" style={{ display: "inline-flex" }}>
              <Box
                key={props.selectedCount}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  animation: reducedMotion
                    ? undefined
                    : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both",
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${tokens.typography.sm.lineHeight}px`,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.foreground,
                    whiteSpace: "nowrap",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-count` : undefined}
                >
                  {countText}
                </TextPrimitive>
              </Box>
            </Box>

            <Box
              ariaHidden
              style={{ width: 1, height: 18, backgroundColor: schemeTokens.borderSubtle }}
            />

            <Box
              style={{
                display: "inline-flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["1.5"] ?? 6,
              }}
            >
              {props.actions.map((action, index) => (
                <ActionBarButton
                  action={action}
                  durationScale={config.motion.durationScale}
                  fontFamily={config.typography.fontFamily[config.typography.roles.ui].join(", ")}
                  fontSize={tokens.typography.sm.fontSize}
                  fontWeight={resolveFontWeight(config.typography.weights.medium)}
                  gap={tokens.spacing["1.5"] ?? 6}
                  index={index}
                  key={action.id}
                  lineHeight={tokens.typography.sm.lineHeight}
                  minHeight={tokens.controlHeights.sm}
                  onSelect={handleSelectAction}
                  paddingInline={tokens.spacing["3"] ?? 12}
                  radiusFull={tokens.radii.full}
                  reducedMotion={reducedMotion}
                  testId={
                    props.testId !== undefined ? `${props.testId}-action-${action.id}` : undefined
                  }
                />
              ))}
            </Box>

            <PressablePrimitive
              ariaLabel={props.clearLabel ?? "Clear selection"}
              onBlur={() => {
                setClearFocused(false);
              }}
              onFocus={() => {
                setClearFocused(shouldShowFocusRing());
              }}
              onHoverIn={() => {
                setClearHovered(true);
              }}
              onHoverOut={() => {
                setClearHovered(false);
              }}
              onPress={handleClear}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: tokens.controlHeights.sm,
                height: tokens.controlHeights.sm,
                borderRadius: tokens.radii.full,
                borderWidth: 0,
                backgroundColor: clearHovered ? schemeTokens.ramps.neutral.step4 : "transparent",
                boxShadow: clearFocused ? focusRingShadow : undefined,
                outline: "none",
                color: clearHovered ? schemeTokens.foreground : schemeTokens.foregroundMuted,
              }}
              suppressDefaultFocusRing
              testId={props.testId !== undefined ? `${props.testId}-clear` : undefined}
              type="button"
            >
              <Icon
                color={clearHovered ? schemeTokens.foreground : schemeTokens.foregroundMuted}
                name="x-lg"
                size={16}
              />
            </PressablePrimitive>
          </SurfaceFrame>
        </Box>
      </MotionView>
    </SafeAreaPrimitive>
  );
}
