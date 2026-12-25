import { useCallback, useContext, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import {
  BorderStyleResolver,
  ComponentTokenOverrideResolver,
  FontWeightStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { Checkbox } from "../../checkbox/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { CheckboxGroupController } from "../controllers/checkbox_group_controller.js";
import { CheckboxCardItem } from "./CheckboxCardItem.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CheckboxGroupProps } from "../types/checkbox_group_props.js";
import type { CheckboxGroupState } from "../types/checkbox_group_state.js";

export function CheckboxGroup(props: CheckboxGroupProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const formField = useContext(FormFieldContext);

  const isControlled = props.value !== undefined;
  const variant = props.variant ?? "list";
  const orientation = props.orientation ?? "vertical";
  const tone = props.tone ?? "brand";
  const isGroupDisabled = props.disabled === true || formField?.disabled === true;

  const optionDescriptors = useMemo(
    () => props.options.map((option) => ({ value: option.value, disabled: option.disabled })),
    [props.options],
  );

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<CheckboxGroupState, CheckboxGroupController>(
    () =>
      new CheckboxGroupController({
        options: optionDescriptors,
        initialValues: props.value ?? props.defaultValue ?? [],
        controlled: isControlled,
        min: props.min,
        max: props.max,
        disabled: isGroupDisabled,
      }),
    (instance) => {
      instance.syncOptions({
        options: optionDescriptors,
        controlled: isControlled,
        value: props.value,
        min: props.min,
        max: props.max,
        disabled: isGroupDisabled,
        onChange,
      });
    },
  );

  const currentValues = state.values;
  useFormFieldValue(currentValues);
  const { selectAllState } = state;

  const handleToggleOption = useCallback(
    (optionValue: string): void => {
      controller.toggleOption(optionValue);
    },
    [controller],
  );

  const handleToggleSelectAll = useCallback((): void => {
    controller.toggleSelectAll();
  }, [controller]);

  const fieldsetStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      borderWidth: 0,
      padding: 0,
      margin: 0,
      minWidth: 0,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style, gap: 0 };
    }
    return base;
  }, [props.style]);

  // A `gap` does not reach a `legend`, so its margin sets the distance and the rest has a column.
  const labelGap =
    props.description === undefined ? (tokens.spacing["2.5"] ?? 10) : (tokens.spacing["1"] ?? 4);
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  return (
    <Box
      ariaDescribedBy={formField?.describedBy}
      ariaInvalid={formField?.invalid === true ? true : undefined}
      ariaLabel={props.ariaLabel}
      ariaLabelledBy={props.label === undefined ? formField?.labelId : undefined}
      as="fieldset"
      id={props.id ?? formField?.fieldId}
      ref={props.ref}
      style={fieldsetStyle}
      testId={props.testId}
    >
      {props.label !== undefined ? (
        <Box as="legend" style={{ padding: 0, marginBottom: labelGap }}>
          <TextPrimitive
            as="span"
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
        </Box>
      ) : null}

      <Box
        style={{
          display: "flex",
          flexDirection: "column",
          gap: props.style?.gap ?? tokens.spacing["3"] ?? 12,
        }}
      >
        {props.description !== undefined ? (
          <TextPrimitive
            as="p"
            style={{
              margin: 0,
              fontFamily,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
              color: schemeTokens.foregroundMuted,
            }}
          >
            {props.description}
          </TextPrimitive>
        ) : null}

        {/* The group is the control of the field, not its single boxes. */}
        <FormFieldContext value={undefined}>
          {props.selectAllLabel !== undefined ? (
            <Box
              style={{
                paddingBottom: tokens.spacing["2"] ?? 8,
                borderWidth: 0,
                borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
                borderStyle: "solid",
                borderBottomColor: schemeTokens.borderSubtle,
              }}
            >
              <Checkbox
                checked={selectAllState === "checked"}
                disabled={isGroupDisabled}
                indeterminate={selectAllState === "indeterminate"}
                label={props.selectAllLabel}
                onCheckedChange={handleToggleSelectAll}
                testId={props.testId !== undefined ? `${props.testId}-select-all` : undefined}
                tone={tone}
              />
            </Box>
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
            {props.options.map((option) => {
              const isChecked = currentValues.includes(option.value);
              const isItemDisabled = isGroupDisabled || option.disabled === true;
              const itemTestId =
                props.testId !== undefined ? `${props.testId}-option-${option.value}` : undefined;

              if (variant === "card") {
                return (
                  <CheckboxCardItem
                    isChecked={isChecked}
                    isItemDisabled={isItemDisabled}
                    itemTestId={itemTestId}
                    key={option.value}
                    onToggle={handleToggleOption}
                    option={option}
                    padding={tokens.spacing["3"] ?? 12}
                    pressOpacity={config.interaction.press.opacity}
                    pressScale={config.interaction.press.scale}
                    radius={ComponentTokenOverrideResolver.resolvePartRadius(
                      tokens,
                      "cardRadius",
                      "md",
                    )}
                    reducedMotion={reducedMotion}
                    tone={tone}
                    unselectedEmphasis={config.defaults.input.emphasis}
                  />
                );
              }

              return (
                <Checkbox
                  checked={isChecked}
                  description={option.description}
                  disabled={isItemDisabled}
                  key={option.value}
                  label={option.label}
                  onCheckedChange={() => {
                    handleToggleOption(option.value);
                  }}
                  style={{ alignItems: "flex-start" }}
                  testId={itemTestId}
                  tone={tone}
                />
              );
            })}
          </Box>
        </FormFieldContext>
      </Box>
    </Box>
  );
}
