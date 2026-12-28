import { useContext, useId, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useHaptics, useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import {
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import {
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { RadioGroupController } from "../controllers/radio_group_controller.js";
import { RadioOptionItem } from "./RadioOptionItem.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { RadioGroupProps } from "../types/radio_group_props.js";
import type { RadioGroupState } from "../types/radio_group_state.js";

export function RadioGroup<TValue extends string = string>(
  props: RadioGroupProps<TValue>,
): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const formField = useContext(FormFieldContext);
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const labelId = useId();
  const itemRefs = useRef<unknown[]>([]);

  const isControlled = props.value !== undefined;
  const orientation = props.orientation ?? "vertical";
  const variant = props.variant ?? "list";
  const tone = props.tone ?? "brand";
  const isGroupDisabled = props.disabled === true || formField?.disabled === true;
  const isRtl = direction === "rtl";

  const optionDescriptors = useMemo(
    () => props.options.map((option) => ({ value: option.value, disabled: option.disabled })),
    [props.options],
  );

  const { onChange, options: propOptions } = props;

  const handleValueChange = useFormFieldChange((nextValue: string): void => {
    const matched = propOptions.find((option) => option.value === nextValue);
    if (matched !== undefined) {
      onChange?.(matched.value);
    }
  });

  const [state, controller] = useMvcController<RadioGroupState, RadioGroupController>(
    () =>
      new RadioGroupController({
        options: optionDescriptors,
        initialValue: props.value ?? props.defaultValue,
        controlled: isControlled,
        disabled: isGroupDisabled,
      }),
    (instance) => {
      instance.syncOptions({
        options: optionDescriptors,
        controlled: isControlled,
        value: props.value,
        disabled: isGroupDisabled,
        onChange: handleValueChange,
      });
    },
  );
  useFormFieldValue(state.selectedValue);

  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["2.5"] ?? 10,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, props.style]);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );

  return (
    <Box
      ariaDescribedBy={formField?.describedBy}
      ariaInvalid={formField?.invalid === true ? true : undefined}
      ariaLabel={props.ariaLabel}
      ariaLabelledBy={props.label !== undefined ? labelId : formField?.labelId}
      ariaRequired={formField?.required === true ? true : undefined}
      id={props.id ?? formField?.fieldId}
      ref={props.ref}
      role="radiogroup"
      style={wrapperStyle}
      testId={props.testId}
    >
      {props.label !== undefined ? (
        <TextPrimitive
          as="span"
          id={labelId}
          style={{
            fontFamily,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
            fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
            color: schemeTokens.foreground,
            ...UiLabelStyleResolver.resolve(config),
          }}
        >
          {props.label}
        </TextPrimitive>
      ) : null}

      <Box
        style={{
          display: "flex",
          flexDirection: orientation === "horizontal" ? "row" : "column",
          flexWrap: orientation === "horizontal" ? "wrap" : "nowrap",
          gap: variant === "card" ? (tokens.spacing["2.5"] ?? 10) : (tokens.spacing["2"] ?? 8),
          // Side by side, options must sit further apart than a box and its own label.
          columnGap:
            variant === "card" ? (tokens.spacing["2.5"] ?? 10) : (tokens.spacing["5"] ?? 20),
        }}
      >
        {props.options.map((option, idx) => {
          const isSelected = option.value === state.selectedValue;
          const isItemDisabled = isGroupDisabled || option.disabled === true;
          const isTabTarget = idx === state.activeTabIndex;
          const isHovered = state.hoveredIndex === idx;
          const isPressed = state.pressedIndex === idx;
          const isFocused = state.focusedIndex === idx;
          const itemTestId =
            props.testId !== undefined ? `${props.testId}-option-${option.value}` : undefined;

          return (
            <RadioOptionItem
              focusRingShadow={focusRingShadow}
              isFocused={isFocused}
              isHovered={isHovered}
              isItemDisabled={isItemDisabled}
              isPressed={isPressed}
              isSelected={isSelected}
              isTabTarget={isTabTarget}
              itemTestId={itemTestId}
              key={option.value}
              onBlur={() => {
                controller.handleItemBlur(idx);
              }}
              onFocus={() => {
                controller.handleItemFocus(idx, shouldShowFocusRing());
              }}
              onHoverIn={() => {
                controller.handleItemHoverIn(idx, isItemDisabled);
              }}
              onHoverOut={() => {
                controller.handleItemHoverOut(idx);
              }}
              onKeyDown={(event) => {
                controller.handleKeyDown(idx, event, {
                  isRtl,
                  itemNodes: itemRefs.current,
                  onSelectionFeedback: () => {
                    haptics.trigger("selection");
                  },
                });
              }}
              onPress={() => {
                controller.selectOption(option.value, () => {
                  haptics.trigger("selection");
                });
              }}
              onPressIn={() => {
                controller.handleItemPressIn(idx, isItemDisabled);
              }}
              onPressOut={() => {
                controller.handleItemPressOut(idx);
              }}
              option={option}
              reducedMotion={reducedMotion}
              setItemRef={(node) => {
                itemRefs.current[idx] = node;
              }}
              tone={tone}
              variant={variant}
            />
          );
        })}
      </Box>
    </Box>
  );
}
