import { useCallback, useMemo, useState } from "react";

import { createSelectionMachine } from "@voloux/ui/core";
import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { Checkbox } from "../../checkbox/components/checkbox.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis, SurfaceInteractionState } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { CheckboxGroupOption } from "../types/checkbox-group-option.js";
import type { CheckboxGroupProps } from "../types/checkbox-group-props.js";

interface CheckboxCardItemProps {
  readonly option: CheckboxGroupOption;
  readonly isChecked: boolean;
  readonly isItemDisabled: boolean;
  readonly itemTestId: string | undefined;
  readonly tone: SemanticTone;
  readonly unselectedEmphasis: SurfaceEmphasis;
  readonly padding: number;
  readonly radius: number;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onToggle: (value: string) => void;
}

function CheckboxCardItem(cardProps: CheckboxCardItemProps): ReactElement {
  const {
    option,
    isChecked,
    isItemDisabled,
    itemTestId,
    tone,
    unselectedEmphasis,
    padding,
    radius,
    pressScale,
    pressOpacity,
    reducedMotion,
    onToggle,
  } = cardProps;
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: isItemDisabled,
    pressScale,
    pressOpacity,
    hoverLift: 1,
    reducedMotion,
  });

  let cardState: SurfaceInteractionState = "rest";
  if (isItemDisabled) {
    cardState = "disabled";
  } else if (pressed) {
    cardState = "press";
  } else if (isChecked) {
    cardState = "selected";
  } else if (hovered) {
    cardState = "hover";
  }

  return (
    <Box
      onPointerCancel={() => {
        setPressed(false);
      }}
      onPointerDown={() => {
        if (!isItemDisabled) {
          setPressed(true);
        }
      }}
      onPointerEnter={() => {
        if (!isItemDisabled) {
          setHovered(true);
        }
      }}
      onPointerLeave={() => {
        setHovered(false);
        setPressed(false);
      }}
      onPointerUp={() => {
        setPressed(false);
      }}
    >
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        tier="micro"
        translateY={pressMotion.translateY}
      >
        <SurfaceFrame
          emphasis={isChecked ? "soft" : unselectedEmphasis}
          padding={0}
          radius={radius}
          state={cardState}
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          tier="raised"
          tone={isChecked ? tone : "neutral"}
        >
          <Checkbox
            checked={isChecked}
            description={option.description}
            disabled={isItemDisabled}
            label={option.label}
            onCheckedChange={() => {
              onToggle(option.value);
            }}
            style={{ width: "100%", padding, boxSizing: "border-box" }}
            testId={itemTestId}
            tone={tone}
          />
        </SurfaceFrame>
      </MotionView>
    </Box>
  );
}

export function CheckboxGroup(props: CheckboxGroupProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();

  const [uncontrolledValues, setUncontrolledValues] = useState<readonly string[]>(
    () => props.defaultValue ?? [],
  );

  const isControlled = props.value !== undefined;
  const currentValues = props.value ?? uncontrolledValues;
  const variant = props.variant ?? "list";
  const orientation = props.orientation ?? "vertical";
  const tone = props.tone ?? "brand";
  const isGroupDisabled = props.disabled === true;

  const enabledItemValues = useMemo(() => {
    const items: string[] = [];
    for (const option of props.options) {
      if (option.disabled !== true) {
        items.push(option.value);
      }
    }
    return items;
  }, [props.options]);

  // The selection machine only knows enabled options; values held by disabled options are
  // locked in place and must survive every toggle / select-all / clear.
  const lockedValues = useMemo(() => {
    const disabledValues = new Set<string>();
    for (const option of props.options) {
      if (option.disabled === true) {
        disabledValues.add(option.value);
      }
    }
    return currentValues.filter((value) => disabledValues.has(value));
  }, [props.options, currentValues]);
  const machineMin =
    props.min === undefined ? undefined : Math.max(0, props.min - lockedValues.length);
  const machineMax =
    props.max === undefined ? undefined : Math.max(0, props.max - lockedValues.length);

  const machine = useMemo(
    () =>
      createSelectionMachine({
        items: enabledItemValues,
        mode: "multiple",
        initialSelected: currentValues,
        minSelected: machineMin,
        maxSelected: machineMax,
      }),
    [enabledItemValues, currentValues, machineMin, machineMax],
  );

  const selectAllState = machine.getSelectAllState();
  const { onChange } = props;

  const commitSelection = useCallback(
    (nextValues: readonly string[]): void => {
      if (!isControlled) {
        setUncontrolledValues(nextValues);
      }
      if (onChange !== undefined) {
        onChange(nextValues);
      }
    },
    [isControlled, onChange],
  );

  const handleToggleOption = useCallback(
    (optionValue: string): void => {
      if (isGroupDisabled) {
        return;
      }
      const freshMachine = createSelectionMachine({
        items: enabledItemValues,
        mode: "multiple",
        initialSelected: currentValues,
        minSelected: machineMin,
        maxSelected: machineMax,
      });
      const next = freshMachine.toggle(optionValue);
      commitSelection([...lockedValues, ...next]);
    },
    [
      isGroupDisabled,
      enabledItemValues,
      currentValues,
      machineMin,
      machineMax,
      lockedValues,
      commitSelection,
    ],
  );

  const handleToggleSelectAll = useCallback((): void => {
    if (isGroupDisabled) {
      return;
    }
    const freshMachine = createSelectionMachine({
      items: enabledItemValues,
      mode: "multiple",
      initialSelected: currentValues,
      minSelected: machineMin,
      maxSelected: machineMax,
    });
    const next =
      freshMachine.getSelectAllState() === "checked"
        ? freshMachine.clearAll()
        : freshMachine.selectAll();
    commitSelection([...lockedValues, ...next]);
  }, [
    isGroupDisabled,
    enabledItemValues,
    currentValues,
    machineMin,
    machineMax,
    lockedValues,
    commitSelection,
  ]);

  const fieldsetStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["3"] ?? 12,
      borderWidth: 0,
      padding: 0,
      margin: 0,
      minWidth: 0,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, props.style]);

  return (
    <Box
      ariaLabel={props.ariaLabel}
      as="fieldset"
      id={props.id}
      ref={props.ref}
      style={fieldsetStyle}
      testId={props.testId}
    >
      {props.label !== undefined ? (
        <Box as="legend" style={{ padding: 0, marginBottom: tokens.spacing["1"] ?? 4 }}>
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${tokens.typography.sm.lineHeight}px`,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              color: schemeTokens.foreground,
            }}
          >
            {props.label}
          </TextPrimitive>
        </Box>
      ) : null}

      {props.description !== undefined ? (
        <TextPrimitive
          as="p"
          style={{
            margin: 0,
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${tokens.typography.sm.lineHeight}px`,
            color: schemeTokens.foregroundMuted,
          }}
        >
          {props.description}
        </TextPrimitive>
      ) : null}

      {props.selectAllLabel !== undefined ? (
        <Box
          style={{
            paddingBottom: tokens.spacing["2"] ?? 8,
            borderWidth: 0,
            borderBottomWidth: 1,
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
                radius={tokens.radii.md}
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
              testId={itemTestId}
              tone={tone}
            />
          );
        })}
      </Box>
    </Box>
  );
}
