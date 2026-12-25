import { Fragment, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useHaptics, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PlatformDetectorController,
  PressablePrimitive,
  TextPrimitive,
  VisuallyHidden,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useOverflowMeasure } from "../../../hooks/use-overflow-measure/index.js";
import { StepperController } from "../controllers/stepper_controller.js";
import { StepperStyleResolver } from "../styles/stepper_style_resolver.js";
import { resolveStepStatus } from "../utils/resolve_step_status.js";
import { StepperBadgeGraphic } from "./StepperBadgeGraphic.js";

import type { ReactElement } from "react";

import type { StepperProps } from "../types/stepper_props.js";
import type { StepperState } from "../types/stepper_state.js";

export function Stepper(props: StepperProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const orientation = props.orientation ?? "horizontal";
  const isVertical = orientation === "vertical";
  const isRtl = direction === "rtl";
  const isLinear = props.linear === true;
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const weights = StepperStyleResolver.resolveFontWeights(config);

  const modelOptions = { steps: props.steps, activeStep: props.activeStep, linear: props.linear };

  const [state, controller] = useMvcController<StepperState, StepperController>(
    () => new StepperController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );

  const { onStepClick } = props;

  const badgeSize = StepperStyleResolver.resolveBadgeSize(tokens);
  const connectorMargin = tokens.spacing["1"] ?? 4;
  const itemKeys = props.steps.map((step) =>
    [step.id, step.label, step.description, tokens.typography.sm.fontSize].join(":"),
  );
  const { visibleCount, measureContainer, measureItem } = useOverflowMeasure({
    itemKeys,
    gap: StepperStyleResolver.CONNECTOR_WIDTH + connectorMargin * 2,
    overflowButtonWidth: 0,
  });
  // Without room for all labels, only the current step keeps its own.
  const isCompact = !isVertical && visibleCount < props.steps.length;
  // Labels wrap before that. React Native would break their words to make them fit.
  const canWrapLabels = isCompact || PlatformDetectorController.getPlatformKind() !== "native";

  const listStyle = useMemo(
    () =>
      StepperStyleResolver.resolveListStyle({
        isVertical,
        isCompact,
        fontFamily,
        style: props.style,
      }),
    [isVertical, isCompact, fontFamily, props.style],
  );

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
      {isVertical ? null : (
        <Box
          ariaHidden
          as="li"
          style={{
            display: "block",
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 0,
            // The list may have a padding, inside of which there is less room.
            paddingInline: "inherit",
          }}
        >
          <MeasuredView onMeasure={measureContainer} style={{ width: "100%", height: 0 }} />
        </Box>
      )}
      {props.steps.map((step, index) => {
        const status = state.statuses[index] ?? resolveStepStatus(step, index, props.activeStep);
        const isLast = index === props.steps.length - 1;
        const isBlockedByLinear = isLinear && index > props.activeStep;
        const isStepDisabled = step.disabled === true || isBlockedByLinear;
        const isInteractive = onStepClick !== undefined;
        const showsLabel = !isCompact || index === props.activeStep;
        const badgeTone = StepperStyleResolver.resolveBadgeTone(status);
        const badgeEmphasis = StepperStyleResolver.resolveBadgeEmphasis(status);

        let connectorTransform: string;
        if (isVertical) {
          connectorTransform = status === "completed" ? "scaleY(1)" : "scaleY(0)";
        } else {
          connectorTransform = status === "completed" ? "scaleX(1)" : "scaleX(0)";
        }

        let connectorOrigin: string;
        if (isVertical) {
          connectorOrigin = "center top";
        } else {
          connectorOrigin = isRtl ? "right center" : "left center";
        }

        const stepContent = (
          <TextPrimitive
            as="span"
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              flexShrink: 1,
              gap: tokens.spacing["2.5"] ?? 10,
            }}
          >
            <TextPrimitive
              as="span"
              style={{
                position: "relative",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: badgeSize,
                height: badgeSize,
                flexShrink: 0,
              }}
            >
              <SurfaceFrame
                as="span"
                distinct
                emphasis={badgeEmphasis}
                radius={tokens.radii.full}
                state={isStepDisabled ? "disabled" : "rest"}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: badgeSize,
                  height: badgeSize,
                  flexShrink: 0,
                  boxSizing: "border-box",
                  boxShadow:
                    status === "active"
                      ? `0 0 0 3px ${TonalFillResolver.resolve(schemeTokens, "subtle", "brand")}`
                      : undefined,
                  animation:
                    (status === "completed" || status === "active") && !isMotionReduced
                      ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                  transition: !isMotionReduced
                    ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
                    : undefined,
                }}
                tier="base"
                tone={badgeTone}
              >
                <StepperBadgeGraphic
                  checkStrokeColor={schemeTokens.ramps.brand.onSolid}
                  fontFamily={fontFamily}
                  fontSize={tokens.typography.xs.fontSize}
                  fontWeight={weights.semibold}
                  index={index}
                  isMotionReduced={isMotionReduced}
                  status={status}
                />
              </SurfaceFrame>
            </TextPrimitive>

            {showsLabel ? (
              <TextPrimitive
                as="span"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: tokens.spacing["0.5"] ?? 2,
                  flexShrink: 1,
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${tokens.typography.sm.lineHeight}px`,
                    fontWeight: status === "active" ? weights.semibold : weights.medium,
                    color: StepperStyleResolver.resolveLabelColor(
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
              </TextPrimitive>
            ) : null}
          </TextPrimitive>
        );
        const stepItem = isInteractive ? (
          <PressablePrimitive
            ariaCurrent={status === "active" ? "step" : undefined}
            ariaLabel={step.label}
            disabled={isStepDisabled}
            onPress={() => {
              controller.handleStepPress(index, step, { onStepClick, onHaptic: haptics.trigger });
            }}
            style={{
              display: "inline-flex",
              flexShrink: 1,
              padding: tokens.spacing["1"] ?? 4,
              margin: 0,
              borderWidth: 0,
              backgroundColor: "transparent",
              textAlign: "start",
              opacity: isStepDisabled ? config.interaction.disabledOpacity : 1,
            }}
            testId={props.testId !== undefined ? `${props.testId}-step-${step.id}` : undefined}
            type="button"
          >
            {stepContent}
          </PressablePrimitive>
        ) : (
          <Box
            ariaCurrent={status === "active" ? "step" : undefined}
            style={{ display: "inline-flex", flexShrink: 1, padding: tokens.spacing["1"] ?? 4 }}
            testId={props.testId !== undefined ? `${props.testId}-step-${step.id}` : undefined}
          >
            {stepContent}
            {showsLabel ? null : <VisuallyHidden>{step.label}</VisuallyHidden>}
          </Box>
        );

        return (
          <Fragment key={step.id}>
            <Box
              as="li"
              style={{ display: "flex", flexDirection: "row", flexShrink: canWrapLabels ? 1 : 0 }}
              testId={props.testId !== undefined ? `${props.testId}-item-${step.id}` : undefined}
            >
              {isVertical ? (
                stepItem
              ) : (
                <MeasuredView
                  measureKey={itemKeys[index]}
                  onMeasure={(rect) => {
                    // The width that a hidden label needs is known from before.
                    if (!isCompact) {
                      measureItem(itemKeys[index] ?? step.id, rect);
                    }
                  }}
                  style={{ display: "flex", flexDirection: "row", flexShrink: 1 }}
                >
                  {stepItem}
                </MeasuredView>
              )}
            </Box>
            {!isLast ? (
              <Box
                ariaHidden
                as="li"
                style={
                  isVertical
                    ? {
                        display: "block",
                        position: "relative",
                        width: 2,
                        height: 24,
                        marginInlineStart: badgeSize / 2 + 3,
                        backgroundColor: TonalFillResolver.resolve(schemeTokens, "medium"),
                        borderRadius: tokens.radii.full,
                        overflow: "hidden",
                      }
                    : {
                        display: "block",
                        position: "relative",
                        flex: 1,
                        height: 2,
                        minWidth: isCompact
                          ? StepperStyleResolver.COMPACT_CONNECTOR_WIDTH
                          : StepperStyleResolver.CONNECTOR_WIDTH,
                        marginInline: connectorMargin,
                        backgroundColor: TonalFillResolver.resolve(schemeTokens, "medium"),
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
                    transformOrigin: connectorOrigin,
                    transform: connectorTransform,
                    transition: !isMotionReduced
                      ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                      : undefined,
                  }}
                />
              </Box>
            ) : null}
          </Fragment>
        );
      })}
    </Box>
  );
}
