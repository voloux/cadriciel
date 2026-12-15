import { useCallback, useContext, useMemo, useRef, useState } from "react";

import { createOtpController } from "@voloux/core";
import { useReducedMotion } from "@voloux/motion";
import { Box, TextInputPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { focusOtpCell } from "../utils/focus-otp-cell.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { OtpInputProps } from "../types/otp-input-props.js";

interface OtpCellSlot {
  readonly id: string;
  readonly index: number;
}

interface OtpKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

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
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const emphasis = config.defaults.input.emphasis;
  const describedBy = formField?.describedBy;

  const cellNodesRef = useRef<Map<number, unknown>>(new Map());
  const [internalValue, setInternalValue] = useState(props.defaultValue ?? "");
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const activeValue = props.value ?? internalValue;

  const controller = useMemo(
    () => createOtpController({ length, alphanumeric: isAlphanumeric, initialValue: activeValue }),
    [length, isAlphanumeric, activeValue],
  );

  const cells = controller.getCells();

  const slots = useMemo((): readonly OtpCellSlot[] => {
    const result: OtpCellSlot[] = [];
    for (let index = 0; index < length; index += 1) {
      result.push({ id: `otp-slot-${String(index)}`, index });
    }
    return result;
  }, [length]);

  const syncFromResult = useCallback(
    (
      nextValue: string,
      nextActiveIndex: number,
      wasComplete: boolean,
      nowComplete: boolean,
    ): void => {
      if (props.value === undefined) {
        setInternalValue(nextValue);
      }
      props.onChange?.(nextValue);
      if (nowComplete && !wasComplete) {
        props.onComplete?.(nextValue);
      }
      focusOtpCell(cellNodesRef.current.get(nextActiveIndex));
    },
    [props],
  );

  const handleCellChange = useCallback(
    (index: number, rawInput: string): void => {
      if (isDisabled) {
        return;
      }
      const nextController = createOtpController({
        length,
        alphanumeric: isAlphanumeric,
        initialValue: activeValue,
      });
      const wasComplete = nextController.isComplete();
      const result = nextController.setCell(index, rawInput);
      syncFromResult(result.value, result.activeIndex, wasComplete, nextController.isComplete());
    },
    [activeValue, isAlphanumeric, isDisabled, length, syncFromResult],
  );

  const handleCellKeyDown = useCallback(
    (index: number, event: OtpKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        const nextController = createOtpController({
          length,
          alphanumeric: isAlphanumeric,
          initialValue: activeValue,
        });
        const wasComplete = nextController.isComplete();
        const result = nextController.backspace(index);
        syncFromResult(result.value, result.activeIndex, wasComplete, nextController.isComplete());
        return;
      }
      if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        focusOtpCell(cellNodesRef.current.get(index - 1));
        return;
      }
      if (event.key === "ArrowRight" && index < length - 1) {
        event.preventDefault();
        focusOtpCell(cellNodesRef.current.get(index + 1));
      }
    },
    [activeValue, isAlphanumeric, isDisabled, length, syncFromResult],
  );

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      fontFamily: config.typography.fontFamily.mono.join(", "),
      animation: shakeAnimation,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [config.typography.fontFamily.mono, props.style, shakeAnimation]);

  const cellSize = tokens.controlHeights.lg;

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Verification code"}
      id={props.id}
      role="group"
      style={rootStyle}
      testId={props.testId}
    >
      {slots.map((slot) => {
        const cellValue = cells[slot.index] ?? "";
        const isFocused = focusedIndex === slot.index;
        let state: SurfaceInteractionState = "rest";
        if (isDisabled) {
          state = "disabled";
        } else if (isFocused) {
          state = "focus";
        } else if (isInvalid) {
          state = "invalid";
        }

        let borderColor = schemeTokens.ramps.neutral.step6;
        if (isInvalid) {
          borderColor = schemeTokens.ramps.danger.step8;
        } else if (isFocused) {
          borderColor = schemeTokens.ramps.brand.step8;
        }

        return (
          <SurfaceFrame
            emphasis={emphasis}
            key={slot.id}
            radius={tokens.radii.md}
            state={state}
            style={{
              width: cellSize,
              height: cellSize,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxSizing: "border-box",
              borderWidth: 1,
              borderStyle: "solid",
              borderColor,
              boxShadow: isFocused ? `inset 0 0 0 1px ${borderColor}` : undefined,
              transition: reducedMotion
                ? undefined
                : "border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            tier="recessed"
            tone={isInvalid ? "danger" : "neutral"}
          >
            <TextInputPrimitive
              ariaDescribedBy={describedBy}
              ariaInvalid={isInvalid}
              ariaLabel={`Digit ${String(slot.index + 1)} of ${String(length)}`}
              ariaRequired={formField?.required === true ? true : undefined}
              autoComplete={slot.index === 0 ? "one-time-code" : "off"}
              disabled={isDisabled}
              inputMode={isAlphanumeric ? "text" : "numeric"}
              onBlur={() => {
                setFocusedIndex((prev) => (prev === slot.index ? null : prev));
              }}
              onChangeText={(nextText) => {
                handleCellChange(slot.index, nextText);
              }}
              onFocus={() => {
                setFocusedIndex(slot.index);
              }}
              onKeyDown={(event) => {
                handleCellKeyDown(slot.index, event);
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
                fontSize: tokens.typography.lg.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.semibold),
                color: schemeTokens.ramps.neutral.step12,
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
