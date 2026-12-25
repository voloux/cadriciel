import { useCallback, useContext, useId, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import {
  BorderStyleResolver,
  FirstLineStyleResolver,
  FontWeightStyleResolver,
} from "../../../shared/index.js";
import {
  FormFieldContext,
  mergeDescribedBy,
  useFormFieldChange,
  useFormFieldValue,
} from "../../form-field/index.js";
import { CheckboxController } from "../controllers/checkbox_controller.js";
import { CheckboxStyleResolver } from "../styles/checkbox_style_resolver.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CheckboxProps } from "../types/checkbox_props.js";
import type { CheckboxState } from "../types/checkbox_state.js";

export function Checkbox(props: CheckboxProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const generatedDescriptionId = useId();
  const formField = useContext(FormFieldContext);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const isControlled = props.checked !== undefined;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const isRequired = formField?.required === true;
  const isIndeterminate = props.indeterminate === true;
  const tone = props.tone ?? "brand";
  const size = props.size ?? "md";

  const onCheckedChange = useFormFieldChange(props.onCheckedChange);
  const [state, controller] = useMvcController<CheckboxState, CheckboxController>(
    () => new CheckboxController(props.checked ?? props.defaultChecked === true, isControlled),
    (instance) => {
      instance.syncOptions({
        controlled: isControlled,
        checked: props.checked,
        indeterminate: isIndeterminate,
        disabled: isDisabled,
        onCheckedChange,
      });
    },
  );

  const isChecked = state.checked;
  useFormFieldValue(isChecked);
  const isFilled = controller.isFilled();
  const { indicatorSize, iconSize } = CheckboxStyleResolver.resolveMetrics(tokens, size);
  const typo = tokens.typography[size];
  const firstLineHeight =
    props.label === undefined ? tokens.typography.sm.lineHeight : typo.lineHeight;

  const pressMotion = usePressMotion({
    pressed: state.pressed,
    hovered: state.hovered,
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const surfaceState = controller.deriveSurfaceState();

  const handlePress = useCallback((): void => {
    controller.handlePress(() => {
      haptics.trigger("selection");
    });
  }, [controller, haptics]);

  const handlePressIn = useCallback((): void => {
    controller.handlePressIn();
  }, [controller]);

  const handlePressOut = useCallback((): void => {
    controller.handlePressOut();
  }, [controller]);

  const handleHoverIn = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handleHoverOut = useCallback((): void => {
    controller.handleHoverOut();
  }, [controller]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus(shouldShowFocusRing());
  }, [controller, shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
  }, [controller]);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: props.description !== undefined ? "flex-start" : "center",
      gap: tokens.spacing["2.5"] ?? 10,
      padding: 0,
      margin: 0,
      borderWidth: 0,
      backgroundColor: "transparent",
      textAlign: "start",
      opacity: isDisabled ? config.interaction.disabledOpacity : 1,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    config.interaction.disabledOpacity,
    props.description,
    props.style,
    tokens.spacing,
    isDisabled,
  ]);

  const descriptionId = mergeDescribedBy(
    props.ariaDescribedBy ?? (props.description !== undefined ? generatedDescriptionId : undefined),
    formField?.describedBy,
  );
  const ariaChecked: boolean | "mixed" = isIndeterminate ? "mixed" : isChecked;
  const indicatorRadius = Math.min(tokens.radii.xs, Math.round(indicatorSize * 0.25));
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  return (
    <PressablePrimitive
      ariaChecked={ariaChecked}
      ariaDescribedBy={descriptionId}
      ariaErrorMessage={isInvalid ? formField.errorId : undefined}
      ariaInvalid={isInvalid ? true : undefined}
      ariaLabel={props.ariaLabel}
      ariaRequired={isRequired ? true : undefined}
      disabled={isDisabled}
      expandHitTarget={props.label === undefined && props.description === undefined}
      id={props.id ?? formField?.fieldId}
      onBlur={() => {
        handleBlur();
        formField?.notifyBlur();
      }}
      onFocus={handleFocus}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      ref={props.ref}
      role="checkbox"
      style={rootStyle}
      suppressDefaultFocusRing
      testId={props.testId}
      type="button"
    >
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        style={{
          display: "inline-flex",
          flexShrink: 0,
          ...(props.label !== undefined || props.description !== undefined
            ? FirstLineStyleResolver.resolveShape(firstLineHeight, indicatorSize)
            : undefined),
        }}
        tier="micro"
      >
        <SurfaceFrame
          as="span"
          emphasis={isFilled ? "solid" : "outline"}
          focused={state.focused}
          radius={indicatorRadius}
          state={surfaceState}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: indicatorSize,
            height: indicatorSize,
            boxSizing: "border-box",
            borderWidth: BorderStyleResolver.capFrameWidth(tokens, indicatorSize),
            borderColor: isFilled
              ? undefined
              : BorderStyleResolver.resolveControlColor(tokens, schemeTokens, "step7"),
            // The whole control is already faded when disabled.
            opacity: 1,
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            animation:
              isFilled && !reducedMotion
                ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                : undefined,
          }}
          suppressTransform
          tier={isFilled ? "raised" : "recessed"}
          tone={isFilled ? tone : "neutral"}
        >
          {isIndeterminate ? (
            <Icon color={schemeTokens.ramps[tone].onSolid} name="dash-lg" size={iconSize} />
          ) : null}
          {!isIndeterminate && isChecked ? (
            <VectorCanvas
              ariaHidden
              height={iconSize}
              paths={[
                {
                  d: "M4 12.5 L9.5 18 L20 6.5",
                  fill: "none",
                  stroke: schemeTokens.ramps[tone].onSolid,
                  strokeWidth: config.icons.strokeWidth,
                  strokeLinecap: config.icons.lineCap,
                  strokeLinejoin: config.icons.lineCap === "square" ? "miter" : "round",
                  strokeDasharray: 32,
                  strokeDashoffset: reducedMotion ? 0 : undefined,
                  animation: reducedMotion
                    ? undefined
                    : "vx-check-draw var(--vx-motion-duration-base) var(--vx-motion-ease-enter) forwards",
                },
              ]}
              viewBox="0 0 24 24"
              width={iconSize}
            />
          ) : null}
        </SurfaceFrame>
      </MotionView>

      {props.label !== undefined || props.description !== undefined ? (
        <Box
          as="span"
          style={{
            display: "flex",
            flexDirection: "column",
            flexShrink: 1,
            gap: tokens.spacing["0.5"] ?? 2,
            ...(props.description !== undefined
              ? FirstLineStyleResolver.resolveText(firstLineHeight, indicatorSize)
              : undefined),
          }}
        >
          {props.label !== undefined ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily,
                fontSize: typo.fontSize,
                lineHeight: `${String(typo.lineHeight)}px`,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                color: schemeTokens.foreground,
              }}
            >
              {props.label}
            </TextPrimitive>
          ) : null}
          {props.description !== undefined ? (
            <TextPrimitive
              as="span"
              id={generatedDescriptionId}
              style={{
                fontFamily,
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {props.description}
            </TextPrimitive>
          ) : null}
        </Box>
      ) : null}
    </PressablePrimitive>
  );
}
