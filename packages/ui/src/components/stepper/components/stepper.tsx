import { useCallback, useMemo } from "react";

import { useHaptics, useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveStepStatus } from "../utils/resolve-step-status.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { StepperItem } from "../types/stepper-item.js";
import type { StepperProps } from "../types/stepper-props.js";
import type { StepperStatus } from "../types/stepper-status.js";

const STEP_BADGE_SIZE = 28;

function resolveBadgeTone(status: StepperStatus): "brand" | "danger" | "neutral" {
  if (status === "error") {
    return "danger";
  }
  if (status === "completed" || status === "active") {
    return "brand";
  }
  return "neutral";
}

function resolveBadgeEmphasis(status: StepperStatus): "solid" | "soft" | "outline" {
  if (status === "completed" || status === "error") {
    return "solid";
  }
  if (status === "active") {
    return "soft";
  }
  return "outline";
}

function resolveLabelColor(
  status: StepperStatus,
  dangerColor: string,
  mutedColor: string,
  foregroundColor: string,
): string {
  if (status === "error") {
    return dangerColor;
  }
  if (status === "upcoming") {
    return mutedColor;
  }
  return foregroundColor;
}

function renderBadgeGraphic(
  status: StepperStatus,
  index: number,
  fontFamily: string,
  fontSize: number,
  fontWeight: ReturnType<typeof resolveFontWeight>,
  checkStrokeColor: string,
  isMotionReduced: boolean,
): ReactElement {
  if (status === "completed") {
    return (
      <VectorCanvas
        ariaHidden
        height={14}
        paths={[
          {
            d: "M4 12.5 L9.5 18 L20 6.5",
            fill: "none",
            stroke: checkStrokeColor,
            strokeWidth: 2.75,
            strokeLinecap: "round",
            strokeLinejoin: "round",
            strokeDasharray: 32,
            strokeDashoffset: isMotionReduced ? 0 : undefined,
            animation: isMotionReduced
              ? undefined
              : "vx-check-draw var(--vx-motion-duration-base) var(--vx-motion-ease-enter) forwards",
          },
        ]}
        viewBox="0 0 24 24"
        width={14}
      />
    );
  }
  if (status === "error") {
    return <StructuralIcon name="alert-circle" size={14} />;
  }
  return (
    <TextPrimitive as="span" style={{ fontFamily, fontSize, fontWeight }}>
      {String(index + 1)}
    </TextPrimitive>
  );
}

export function Stepper(props: StepperProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const orientation = props.orientation ?? "horizontal";
  const isVertical = orientation === "vertical";
  const isLinear = props.linear === true;
  const fontFamily = config.typography.fontFamily.sans.join(", ");

  const { onStepClick } = props;

  const handleStepPress = useCallback(
    (index: number, step: StepperItem): void => {
      if (onStepClick === undefined) {
        return;
      }
      if (step.disabled === true || (isLinear && index > props.activeStep)) {
        return;
      }
      haptics.trigger("selection");
      onStepClick(index, step);
    },
    [onStepClick, isLinear, props.activeStep, haptics],
  );

  const listStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: isVertical ? "column" : "row",
      alignItems: isVertical ? "stretch" : "flex-start",
      gap: 0,
      margin: 0,
      padding: 0,
      fontFamily,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [isVertical, fontFamily, props.style]);

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Progress steps"}
      as="ol"
      id={props.id}
      ref={props.ref}
      role="list"
      style={listStyle}
      testId={props.testId}
    >
      {props.steps.map((step, index) => {
        const status = resolveStepStatus(step, index, props.activeStep);
        const isLast = index === props.steps.length - 1;
        const isBlockedByLinear = isLinear && index > props.activeStep;
        const isStepDisabled = step.disabled === true || isBlockedByLinear;
        const isInteractive = onStepClick !== undefined;
        const badgeTone = resolveBadgeTone(status);
        const badgeEmphasis = resolveBadgeEmphasis(status);
        let connectorTransform: string;
        if (isVertical) {
          connectorTransform = status === "completed" ? "scaleY(1)" : "scaleY(0)";
        } else {
          connectorTransform = status === "completed" ? "scaleX(1)" : "scaleX(0)";
        }

        const stepContent = (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["2.5"] ?? 10,
            }}
          >
            <Box
              style={{
                position: "relative",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: STEP_BADGE_SIZE,
                height: STEP_BADGE_SIZE,
                flexShrink: 0,
              }}
            >
              {status === "active" && !isMotionReduced ? (
                <Box
                  ariaHidden
                  style={{
                    position: "absolute",
                    inset: -2,
                    borderRadius: tokens.radii.full,
                    borderWidth: 2,
                    borderStyle: "solid",
                    borderColor: schemeTokens.ramps.brand.step8,
                    pointerEvents: "none",
                    animation: "vx-pulse-ring 2s var(--vx-motion-ease-standard) infinite",
                  }}
                />
              ) : null}
              <SurfaceFrame
                as="span"
                emphasis={badgeEmphasis}
                radius={tokens.radii.full}
                state={isStepDisabled ? "disabled" : "rest"}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: STEP_BADGE_SIZE,
                  height: STEP_BADGE_SIZE,
                  flexShrink: 0,
                  boxSizing: "border-box",
                  animation:
                    (status === "completed" || status === "active") && !isMotionReduced
                      ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                  transition: !isMotionReduced
                    ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
                    : undefined,
                }}
                tier="base"
                tone={badgeTone}
              >
                {renderBadgeGraphic(
                  status,
                  index,
                  fontFamily,
                  tokens.typography.xs.fontSize,
                  resolveFontWeight(config.typography.weights.semibold),
                  schemeTokens.ramps.brand.onSolid,
                  isMotionReduced,
                )}
              </SurfaceFrame>
            </Box>

            <Box style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <TextPrimitive
                as="span"
                style={{
                  fontFamily,
                  fontSize: tokens.typography.sm.fontSize,
                  lineHeight: `${tokens.typography.sm.lineHeight}px`,
                  fontWeight: resolveFontWeight(
                    status === "active"
                      ? config.typography.weights.semibold
                      : config.typography.weights.medium,
                  ),
                  color: resolveLabelColor(
                    status,
                    schemeTokens.ramps.danger.step11,
                    schemeTokens.foregroundMuted,
                    schemeTokens.foreground,
                  ),
                }}
              >
                {step.label}
              </TextPrimitive>
              {step.description !== undefined ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${tokens.typography.xs.lineHeight}px`,
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {step.description}
                </TextPrimitive>
              ) : null}
            </Box>
          </Box>
        );

        return (
          <Box
            as="li"
            key={step.id}
            style={{
              display: "flex",
              flexDirection: isVertical ? "column" : "row",
              alignItems: isVertical ? "flex-start" : "center",
              flex: isVertical || isLast ? "0 0 auto" : "1 1 0%",
            }}
            testId={props.testId !== undefined ? `${props.testId}-item-${step.id}` : undefined}
          >
            {isInteractive ? (
              <PressablePrimitive
                ariaCurrent={status === "active" ? "step" : undefined}
                ariaLabel={step.label}
                disabled={isStepDisabled}
                onPress={() => {
                  handleStepPress(index, step);
                }}
                style={{
                  display: "inline-flex",
                  padding: tokens.spacing["1"] ?? 4,
                  margin: 0,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                  textAlign: "left",
                  opacity: isStepDisabled ? 0.55 : 1,
                }}
                testId={props.testId !== undefined ? `${props.testId}-step-${step.id}` : undefined}
                type="button"
              >
                {stepContent}
              </PressablePrimitive>
            ) : (
              <Box
                ariaCurrent={status === "active" ? "step" : undefined}
                style={{ display: "inline-flex", padding: tokens.spacing["1"] ?? 4 }}
                testId={props.testId !== undefined ? `${props.testId}-step-${step.id}` : undefined}
              >
                {stepContent}
              </Box>
            )}

            {!isLast ? (
              <Box
                ariaHidden
                style={
                  isVertical
                    ? {
                        position: "relative",
                        width: 2,
                        height: 24,
                        marginLeft: STEP_BADGE_SIZE / 2 + 3,
                        backgroundColor: schemeTokens.borderSubtle,
                        borderRadius: tokens.radii.full,
                        overflow: "hidden",
                      }
                    : {
                        position: "relative",
                        flex: 1,
                        height: 2,
                        minWidth: 24,
                        marginInline: tokens.spacing["2"] ?? 8,
                        backgroundColor: schemeTokens.borderSubtle,
                        borderRadius: tokens.radii.full,
                        overflow: "hidden",
                      }
                }
                testId={
                  props.testId !== undefined ? `${props.testId}-connector-${step.id}` : undefined
                }
              >
                <Box
                  ariaHidden
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                    backgroundColor: schemeTokens.ramps.brand.step9,
                    borderRadius: tokens.radii.full,
                    transformOrigin: isVertical ? "center top" : "left center",
                    transform: connectorTransform,
                    transition: !isMotionReduced
                      ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                      : undefined,
                  }}
                />
              </Box>
            ) : null}
          </Box>
        );
      })}
    </Box>
  );
}
