import { useCallback, useContext, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, TextInputPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import {
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  literalTextInput,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { OtpInputController } from "../controllers/otp_input_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { OtpInputProps } from "../types/otp_input_props.js";
import type { OtpInputState } from "../types/otp_input_state.js";
import type { OtpKeyEvent } from "../types/otp_key_event.js";

export function OtpInput(props: OtpInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const length = Math.max(4, Math.min(8, Math.floor(props.length ?? 6)));
  const isAlphanumeric = props.alphanumeric === true;
  const isMasked = props.masked === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isControlled = props.value !== undefined;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const emphasis = config.defaults.input.emphasis;
  const fieldFill = InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const describedBy = formField?.describedBy;

  const cellNodesRef = useRef<Map<number, unknown>>(new Map());

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<OtpInputState, OtpInputController>(
    () =>
      new OtpInputController(
        props.value ?? props.defaultValue ?? "",
        length,
        isAlphanumeric,
        isControlled,
      ),
    (instance) => {
      instance.syncOptions({
        controlled: isControlled,
        value: props.value,
        length,
        alphanumeric: isAlphanumeric,
        disabled: isDisabled,
        invalid: isInvalid,
        onChange,
        onComplete: props.onComplete,
      });
    },
  );

  const { cells, focusedIndex } = state;
  useFormFieldValue(state.value, focusedIndex !== null);

  const slots = useMemo(() => OtpInputController.buildSlots(length), [length]);

  const handleCellChange = useCallback(
    (index: number, rawInput: string): void => {
      controller.handleCellChange(index, rawInput, cellNodesRef.current);
    },
    [controller],
  );

  const handleCellPaste = useCallback(
    (index: number, pastedText: string): void => {
      controller.handleCellPaste(index, pastedText, cellNodesRef.current);
    },
    [controller],
  );

  const handleCellKeyDown = useCallback(
    (index: number, event: OtpKeyEvent): void => {
      controller.handleCellKeyDown(index, event, cellNodesRef.current);
    },
    [controller],
  );

  const monoFontFamily = config.typography.fontFamily.mono.join(", ");
  const cellFontSize = Math.round(18 * (config.typography.baseSize / 16) * 100) / 100;

  const cellSize = tokens.controlHeights.lg;
  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-grid",
      // Long codes get narrower cells in a narrow container.
      gridTemplateColumns: `repeat(${String(slots.length)}, minmax(0, ${String(cellSize)}px))`,
      alignItems: "center",
      gap: tokens.spacing["2"] ?? 8,
      maxWidth: "100%",
      fontFamily: monoFontFamily,
      animation: shakeAnimation,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [cellSize, monoFontFamily, props.style, shakeAnimation, slots.length, tokens.spacing]);

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Verification code"}
      ariaLabelledBy={props.ariaLabel === undefined ? formField?.labelId : undefined}
      // Codes are always read and typed left to right, also in RTL layouts; without this
      // the cells mirror and ArrowLeft/ArrowRight move against the visual order.
      dir="ltr"
      id={props.id}
      role="group"
      style={rootStyle}
      testId={props.testId}
    >
      {slots.map((slot) => {
        const cellValue = cells[slot.index] ?? "";
        const isFocused = focusedIndex === slot.index;
        const cellState = OtpInputController.deriveCellState(isDisabled, isFocused, isInvalid);
        const isBorderless = config.defaults.input.borderless && !isInvalid && !isFocused;

        return (
          <SurfaceFrame
            emphasis={emphasis}
            fill={fieldFill}
            focused={isFocused}
            invalid={isInvalid}
            key={slot.id}
            radius={InputSurfaceStyleResolver.resolveRadius(tokens, config.defaults.input.shape)}
            state={cellState}
            style={{
              height: cellSize,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxSizing: "border-box",
              borderWidth: isBorderless ? 0 : undefined,
              transition: reducedMotion
                ? undefined
                : "border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
                emphasis,
                state: cellState,
                invalid: isInvalid,
                borderless: isBorderless,
              }),
            }}
            tier="recessed"
            tone={isInvalid ? "danger" : "neutral"}
          >
            <TextInputPrimitive
              {...literalTextInput}
              ariaDescribedBy={describedBy}
              ariaErrorMessage={isInvalid ? formField?.errorId : undefined}
              ariaInvalid={isInvalid}
              ariaLabel={`${isAlphanumeric ? "Character" : "Digit"} ${String(slot.index + 1)} of ${String(length)}`}
              ariaRequired={formField?.required === true ? true : undefined}
              autoComplete={slot.index === 0 ? "one-time-code" : "off"}
              disabled={isDisabled}
              // Inside a FormField the label's htmlFor targets the first cell.
              id={slot.index === 0 && props.id === undefined ? formField?.fieldId : undefined}
              inputMode={isAlphanumeric ? "text" : "numeric"}
              onBlur={() => {
                controller.handleCellBlur(slot.index);
                formField?.notifyBlur();
              }}
              onChangeText={(nextText) => {
                handleCellChange(slot.index, nextText);
              }}
              onFocus={() => {
                controller.handleCellFocus(slot.index);
              }}
              onKeyDown={(event) => {
                handleCellKeyDown(slot.index, event);
              }}
              onPaste={(event) => {
                event.preventDefault();
                handleCellPaste(slot.index, event.pastedText);
              }}
              ref={(node) => {
                if (node === null) {
                  cellNodesRef.current.delete(slot.index);
                } else {
                  cellNodesRef.current.set(slot.index, node);
                }
              }}
              secureTextEntry={isMasked}
              style={{
                width: "100%",
                height: "100%",
                textAlign: "center",
                borderWidth: 0,
                outline: "none",
                backgroundColor: "transparent",
                fontFamily: monoFontFamily,
                fontSize: cellFontSize,
                fontVariantNumeric: "tabular-nums",
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                color: fieldTokens.foreground,
                animation:
                  cellValue.length > 0 && !reducedMotion
                    ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : undefined,
              }}
              testId={
                props.testId !== undefined
                  ? `${props.testId}-cell-${String(slot.index)}`
                  : undefined
              }
              value={cellValue}
            />
          </SurfaceFrame>
        );
      })}
    </Box>
  );
}
