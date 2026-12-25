import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { FontWeightStyleResolver, HeadingTextStyleResolver } from "../../../shared/index.js";
import { Button } from "../../button/index.js";

import type { ReactElement } from "react";

import type { CoachmarkCardProps } from "../types/coachmark_card_props.js";

export function CoachmarkCard(props: CoachmarkCardProps): ReactElement {
  const { steps, step, activeIndex, tone, testId } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const toneRamp = schemeTokens.ramps[tone];
  const uiFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const smallGap = tokens.spacing["2"] ?? 8;
  const padding = tokens.spacing["4"] ?? 16;
  const hasTargetLabel = step.targetLabel !== undefined && step.targetLabel.length > 0;
  const hasSeveralSteps = steps.length > 1;
  const isLast = activeIndex === steps.length - 1;

  return (
    <SurfaceFrame
      emphasis="soft"
      padding={padding}
      radius={props.radius}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["3"] ?? 12,
        width: "100%",
        maxWidth: 360,
        boxSizing: "border-box",
        ...props.style,
        position: "relative",
        overflow: "visible",
      }}
      tier="overlay"
      tone="neutral"
    >
      {props.children}
      {hasTargetLabel || hasSeveralSteps ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "baseline",
            flexShrink: 0,
            gap: smallGap,
          }}
        >
          {hasTargetLabel ? (
            <TextPrimitive
              as="span"
              style={{
                minWidth: 0,
                overflowWrap: "anywhere",
                fontFamily: uiFont,
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                color: toneRamp.step11,
              }}
              testId={testId !== undefined ? `${testId}-target` : undefined}
            >
              {step.targetLabel}
            </TextPrimitive>
          ) : null}
          {hasSeveralSteps ? (
            <TextPrimitive
              as="span"
              style={{
                flexShrink: 0,
                marginInlineStart: "auto",
                fontFamily: uiFont,
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                fontVariantNumeric: "tabular-nums",
                color: schemeTokens.foregroundMuted,
              }}
              testId={testId !== undefined ? `${testId}-counter` : undefined}
            >
              {`${String(activeIndex + 1)} / ${String(steps.length)}`}
            </TextPrimitive>
          ) : null}
        </Box>
      ) : null}

      <Box
        ariaLive="polite"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["1"] ?? 4,
          minHeight: 0,
          // Reaches to the edges of the card, so that a scrollbar does not lie on the text.
          marginInline: -padding,
          paddingInline: padding,
          overflowY: props.isScrolling ? "auto" : undefined,
        }}
      >
        <TextPrimitive
          as="span"
          style={{
            ...HeadingTextStyleResolver.resolve(config, tokens.typography.md),
            fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
            color: schemeTokens.foreground,
          }}
        >
          {step.title}
        </TextPrimitive>
        <TextPrimitive
          as="span"
          id={props.descriptionId}
          style={{
            fontFamily: uiFont,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
            color: schemeTokens.foregroundMuted,
            textWrap: config.typography.textWrapBody,
          }}
        >
          {step.description}
        </TextPrimitive>
      </Box>

      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          flexShrink: 0,
          gap: smallGap,
        }}
      >
        {hasSeveralSteps ? (
          <Box
            ariaLabel={`Step ${String(activeIndex + 1)} of ${String(steps.length)}`}
            role="group"
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              // The dots' press areas reach past what is drawn, without moving the layout.
              marginBlock: -8,
              marginInline: -4,
            }}
            testId={testId !== undefined ? `${testId}-dots` : undefined}
          >
            {steps.map((candidate, stepIndex) => {
              const isCurrent = stepIndex === activeIndex;
              return (
                <PressablePrimitive
                  ariaCurrent={isCurrent ? "step" : undefined}
                  ariaLabel={`Go to step ${String(stepIndex + 1)}: ${candidate.title}`}
                  key={candidate.id ?? `coachmark-step-${String(stepIndex)}`}
                  onPress={() => {
                    props.onSelectStep(stepIndex);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    height: 24,
                    paddingBlock: 0,
                    paddingInline: 4,
                    borderWidth: 0,
                    borderRadius: tokens.radii.full,
                    backgroundColor: "transparent",
                  }}
                  testId={testId !== undefined ? `${testId}-dot-${String(stepIndex)}` : undefined}
                  type="button"
                >
                  <Box
                    ariaHidden
                    as="span"
                    style={{
                      display: "block",
                      width: isCurrent ? 16 : 8,
                      height: 8,
                      borderRadius: tokens.radii.full,
                      backgroundColor: isCurrent ? toneRamp.step9 : schemeTokens.borderStrong,
                      transition: reducedMotion
                        ? undefined
                        : "width var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                    }}
                  />
                </PressablePrimitive>
              );
            })}
          </Box>
        ) : null}

        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: smallGap,
            maxWidth: "100%",
            marginInlineStart: "auto",
          }}
        >
          <Button
            emphasis="ghost"
            onPress={props.onSkip}
            size="xs"
            testId={testId !== undefined ? `${testId}-skip` : undefined}
          >
            {props.skipLabel ?? "Skip"}
          </Button>
          {activeIndex > 0 ? (
            <Button
              emphasis="outline"
              onPress={props.onBack}
              size="xs"
              testId={testId !== undefined ? `${testId}-back` : undefined}
            >
              {props.backLabel ?? messages.previous}
            </Button>
          ) : null}
          <Button
            emphasis={config.defaults.button.emphasis}
            onPress={props.onNext}
            ref={props.nextButtonRef}
            size="xs"
            testId={testId !== undefined ? `${testId}-next` : undefined}
            tone={tone}
          >
            {isLast ? (props.finishLabel ?? "Finish") : (props.nextLabel ?? messages.next)}
          </Button>
        </Box>
      </Box>
    </SurfaceFrame>
  );
}
