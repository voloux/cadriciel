import { useCallback, useContext, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive } from "@voloux/ui/primitives";
import {
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { BorderStyleResolver, SurfaceEffectsResolver } from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { RatingController } from "../controllers/rating_controller.js";

import type { ReactElement } from "react";

import type { RatingKeyEvent } from "../types/rating_key_event.js";
import type { RatingPointerEvent } from "../types/rating_pointer_event.js";
import type { RatingProps } from "../types/rating_props.js";
import type { RatingState } from "../types/rating_state.js";

export function Rating(props: RatingProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const formField = useContext(FormFieldContext);
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const isRtl = direction === "rtl";

  const max = props.max !== undefined && props.max > 0 ? Math.floor(props.max) : 5;
  const allowHalf = props.allowHalf === true;
  const isReadOnly = props.readOnly === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInteractive = !isReadOnly && !isDisabled;
  const isControlled = props.value !== undefined;
  const iconSize = props.size ?? 20;
  const tone = props.tone ?? "warning";
  const scrubEnabled = isInteractive && config.interaction.scrubbing.enabled;

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<RatingState, RatingController>(
    () =>
      new RatingController({
        initialValue: props.value ?? props.defaultValue ?? 0,
        controlled: isControlled,
        max,
        allowHalf,
        readOnly: isReadOnly,
        disabled: isDisabled,
      }),
    (instance) => {
      instance.syncOptions({
        controlled: isControlled,
        value: props.value,
        max,
        allowHalf,
        readOnly: isReadOnly,
        disabled: isDisabled,
        onChange,
      });
    },
  );

  const currentValue = state.value;
  useFormFieldValue(currentValue);
  const { renderIcon } = props;

  const triggerSelection = useCallback((): void => {
    tactile.trigger("selection");
  }, [tactile]);

  const handleRootPointerDown = useCallback(
    (event: RatingPointerEvent): void => {
      controller.handleRootPointerDown(event, scrubEnabled);
    },
    [controller, scrubEnabled],
  );

  const handleRootPointerMove = useCallback(
    (event: RatingPointerEvent): void => {
      controller.handleRootPointerMove(event, { scrubEnabled, isRtl, onTactile: triggerSelection });
    },
    [controller, scrubEnabled, isRtl, triggerSelection],
  );

  const handleRootPointerEnd = useCallback(
    (event: RatingPointerEvent): void => {
      controller.handleRootPointerEnd(event);
    },
    [controller],
  );

  const handleKeyDown = useCallback(
    (event: RatingKeyEvent): void => {
      // A key shows the ring after a press on a star.
      if (isInteractive && shouldShowFocusRing()) {
        controller.handleFocus(true);
      }
      controller.handleKeyDown(event, isRtl, triggerSelection);
    },
    [controller, isInteractive, isRtl, shouldShowFocusRing, triggerSelection],
  );

  const stars = useMemo(() => {
    const items: number[] = [];
    for (let i = 1; i <= max; i += 1) {
      items.push(i);
    }
    return items;
  }, [max]);

  const activeColor = schemeTokens.ramps[tone].step9;
  const emptyColor = BorderStyleResolver.resolveControlColor(tokens, schemeTokens);
  const displayValue = isInteractive && state.hoverValue !== null ? state.hoverValue : currentValue;

  return (
    <Box
      ariaDisabled={isDisabled}
      ariaLabel={props.ariaLabel ?? "Rating"}
      ariaValueMax={max}
      ariaValueMin={0}
      ariaValueNow={currentValue}
      ariaValueText={`${String(currentValue)} out of ${String(max)}`}
      onBlur={() => {
        controller.handleBlur();
        formField?.notifyBlur();
      }}
      onFocus={() => {
        controller.handleFocus(shouldShowFocusRing());
      }}
      onKeyDown={handleKeyDown}
      onLostPointerCapture={handleRootPointerEnd}
      onPointerCancel={handleRootPointerEnd}
      onPointerDown={handleRootPointerDown}
      onPointerLeave={() => {
        controller.handlePointerLeave();
      }}
      onPointerMove={handleRootPointerMove}
      onPointerUp={handleRootPointerEnd}
      ariaDescribedBy={formField?.describedBy}
      ariaInvalid={formField?.invalid === true ? true : undefined}
      ariaLabelledBy={formField?.labelId}
      ariaRequired={formField?.required === true ? true : undefined}
      id={props.id ?? formField?.fieldId}
      ref={props.ref}
      role="slider"
      style={{
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        width: "fit-content",
        gap: tokens.spacing["1"] ?? 4,
        padding: tokens.spacing["0.5"] ?? 2,
        borderRadius: tokens.radii.sm,
        opacity: isDisabled ? config.interaction.disabledOpacity : 1,
        touchAction: scrubEnabled ? "none" : undefined,
        userSelect: scrubEnabled ? "none" : undefined,
        outline: "none",
        ...props.style,
        boxShadow: SurfaceEffectsResolver.layerFocusRing(
          state.focused
            ? SurfaceEffectsResolver.resolveFocusRingShadow(
                config.interaction.focusRing,
                schemeTokens,
              )
            : undefined,
          props.style?.boxShadow,
        ),
      }}
      tabIndex={isInteractive ? 0 : -1}
      testId={props.testId}
    >
      {stars.map((starNumber) => {
        const fillState = RatingController.resolveFillState(displayValue, starNumber, allowHalf);
        let defaultIcon: ReactElement;
        if (fillState === "full") {
          defaultIcon = <Icon color={activeColor} name="star-fill" size={iconSize} />;
        } else if (fillState === "half") {
          defaultIcon = <Icon color={activeColor} mirrorInRtl name="star-half" size={iconSize} />;
        } else {
          defaultIcon = <Icon color={emptyColor} name="star" size={iconSize} />;
        }

        const iconContent =
          renderIcon !== undefined ? (
            renderIcon(fillState, starNumber)
          ) : (
            <Box
              as="span"
              style={{
                position: "relative",
                display: "inline-flex",
                width: iconSize,
                height: iconSize,
              }}
            >
              {defaultIcon}
            </Box>
          );

        if (!isInteractive) {
          return (
            <Box
              key={`star-${String(starNumber)}`}
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              testId={
                props.testId !== undefined
                  ? `${props.testId}-star-${String(starNumber)}`
                  : undefined
              }
            >
              {iconContent}
            </Box>
          );
        }

        const isHoverCascaded = state.hoverValue !== null && starNumber <= state.hoverValue;
        const isPopped = state.committedStar === starNumber && fillState !== "empty";

        return (
          <Box
            as="span"
            key={`star-${String(starNumber)}`}
            onPointerDown={(event) => {
              controller.handleStarPointerDown(event, starNumber, isRtl);
            }}
            onPointerMove={(event) => {
              controller.handleStarPointerMove(event, starNumber, isRtl);
            }}
            style={{ display: "inline-flex" }}
          >
            <PressablePrimitive
              ariaLabel={`Rate ${String(starNumber)} out of ${String(max)}`}
              disabled={isDisabled}
              onHoverIn={() => {
                controller.handleStarHoverIn(starNumber);
              }}
              onHoverOut={() => {
                controller.handleStarHoverOut(starNumber);
              }}
              onPress={() => {
                controller.handleStarPress(starNumber, triggerSelection);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: tokens.spacing["0.5"] ?? 2,
                borderWidth: 0,
                backgroundColor: "transparent",
                cursor: "pointer",
                transform: isHoverCascaded && !reducedMotion ? "scale(1.12)" : "scale(1)",
                transition: reducedMotion
                  ? undefined
                  : `transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) ${isHoverCascaded ? `${String((starNumber - 1) * 25)}ms` : "0ms"}`,
                animation:
                  isPopped && !reducedMotion
                    ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : undefined,
              }}
              suppressDefaultFocusRing
              tabIndex={-1}
              testId={
                props.testId !== undefined
                  ? `${props.testId}-star-${String(starNumber)}`
                  : undefined
              }
              type="button"
            >
              {iconContent}
            </PressablePrimitive>
          </Box>
        );
      })}
    </Box>
  );
}
