import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { usePressRipple } from "../../../hooks/use-press-ripple.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { buildPinPadDigits } from "../utils/build-pin-pad-digits.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { PinPadProps } from "../types/pin-pad-props.js";

function resolveKeyStateChange(
  prev: string | null,
  keyId: string,
  next: string | null,
): string | null {
  if (next !== null) {
    return next;
  }
  return prev === keyId ? null : prev;
}

interface PasteTargetLike {
  readonly addEventListener: (type: string, listener: (event: unknown) => void) => void;
  readonly removeEventListener: (type: string, listener: (event: unknown) => void) => void;
}

function isPasteTargetLike(value: unknown): value is PasteTargetLike {
  return (
    typeof value === "object" &&
    value !== null &&
    "addEventListener" in value &&
    typeof value.addEventListener === "function" &&
    "removeEventListener" in value &&
    typeof value.removeEventListener === "function"
  );
}

function extractPastedText(event: unknown): string {
  if (typeof event !== "object" || event === null || !("clipboardData" in event)) {
    return "";
  }
  const clipboard: unknown = Reflect.get(event, "clipboardData");
  if (typeof clipboard !== "object" || clipboard === null) {
    return "";
  }
  const getDataFn: unknown = Reflect.get(clipboard, "getData");
  if (typeof getDataFn !== "function") {
    return "";
  }
  const text: unknown = Reflect.apply(getDataFn, clipboard, ["text"]);
  return typeof text === "string" ? text : "";
}

interface PinDotSlot {
  readonly id: string;
  readonly index: number;
}

interface PinPadDigitButtonProps {
  readonly digit: string;
  readonly keyId: string;
  readonly keySize: number;
  readonly isDisabled: boolean;
  readonly isHovered: boolean;
  readonly isPressed: boolean;
  readonly isFocused: boolean;
  readonly surfaceState: SurfaceInteractionState;
  readonly focusRingShadow: string | undefined;
  readonly radiusFull: number;
  readonly fontSize: number;
  readonly fontWeight: PrimitiveStyle["fontWeight"];
  readonly textColor: string;
  readonly rippleColor: string;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly durationScale: number;
  readonly reducedMotionMode: "system" | "fade" | "instant";
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onDigitPress: (digit: string) => void;
  readonly onHoverChange: (keyId: string | null) => void;
  readonly onPressChange: (keyId: string | null) => void;
  readonly onFocusChange: (keyId: string | null) => void;
}

function PinPadDigitButton(props: PinPadDigitButtonProps): ReactElement {
  const pressMotion = usePressMotion({
    pressed: props.isPressed,
    hovered: props.isHovered,
    disabled: props.isDisabled,
    pressScale: props.pressScale,
    pressOpacity: props.pressOpacity,
    hoverLift: 0,
    reducedMotion: props.reducedMotion,
  });
  const { ripples, triggerRipple } = usePressRipple(!props.isDisabled, props.reducedMotion);

  return (
    <MotionView
      durationScale={props.durationScale}
      opacity={pressMotion.opacity}
      reducedMotion={props.reducedMotionMode}
      scale={pressMotion.scale}
      style={{ display: "inline-flex" }}
      tier="micro"
    >
      <PressablePrimitive
        ariaLabel={`Digit ${props.digit}`}
        disabled={props.isDisabled}
        onBlur={() => {
          props.onFocusChange(null);
          props.onPressChange(null);
        }}
        onFocus={() => {
          props.onFocusChange(props.keyId);
        }}
        onHoverIn={() => {
          if (!props.isDisabled) {
            props.onHoverChange(props.keyId);
          }
        }}
        onHoverOut={() => {
          props.onHoverChange(null);
          props.onPressChange(null);
        }}
        onPress={() => {
          props.onDigitPress(props.digit);
        }}
        onPressIn={() => {
          if (!props.isDisabled) {
            props.onPressChange(props.keyId);
            triggerRipple();
          }
        }}
        onPressOut={() => {
          props.onPressChange(null);
        }}
        style={{
          padding: 0,
          margin: 0,
          borderWidth: 0,
          borderRadius: props.radiusFull,
          backgroundColor: "transparent",
          boxShadow: props.isFocused ? props.focusRingShadow : undefined,
          outline: "none",
          cursor: props.isDisabled ? "not-allowed" : "pointer",
        }}
        suppressDefaultFocusRing
        testId={props.testId}
        type="button"
      >
        <SurfaceFrame
          as="span"
          emphasis="soft"
          radius={props.radiusFull}
          state={props.surfaceState}
          style={{
            position: "relative",
            overflow: "hidden",
            width: props.keySize,
            height: props.keySize,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          tier="raised"
        >
          {ripples.map((ripple) => (
            <TextPrimitive
              as="span"
              key={ripple.id}
              style={{
                position: "absolute",
                left: ripple.centered === true ? "50%" : ripple.x - ripple.size / 2,
                top: ripple.centered === true ? "50%" : ripple.y - ripple.size / 2,
                marginLeft: ripple.centered === true ? -ripple.size / 2 : undefined,
                marginTop: ripple.centered === true ? -ripple.size / 2 : undefined,
                width: ripple.size,
                height: ripple.size,
                borderRadius: 9999,
                backgroundColor: props.rippleColor,
                pointerEvents: "none",
                animation:
                  "vx-ripple var(--vx-motion-spring-standard-duration) var(--vx-motion-ease-standard) forwards",
              }}
            />
          ))}
          <TextPrimitive
            as="span"
            style={{
              fontSize: props.fontSize,
              fontWeight: props.fontWeight,
              fontVariantNumeric: "tabular-nums",
              color: props.textColor,
            }}
          >
            {props.digit}
          </TextPrimitive>
        </SurfaceFrame>
      </PressablePrimitive>
    </MotionView>
  );
}

export function PinPad(props: PinPadProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const length = Math.max(4, Math.min(8, Math.floor(props.length ?? 4)));
  const isDisabled = props.disabled === true;
  const isInvalid = props.invalid === true;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const isScrambled = props.scrambled === true;
  const showBiometric = props.showBiometric === true;
  const rootNodeRef = useRef<unknown>(null);
  const prevInvalidRef = useRef(isInvalid);

  useEffect(() => {
    if (isInvalid && !prevInvalidRef.current) {
      tactile.trigger("warningError");
    }
    prevInvalidRef.current = isInvalid;
  }, [isInvalid, tactile]);

  const [internalValue, setInternalValue] = useState(
    (props.defaultValue ?? "").replaceAll(/\D/g, "").slice(0, length),
  );
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const currentValue = (props.value ?? internalValue).replaceAll(/\D/g, "").slice(0, length);
  const isBackspaceDisabled = isDisabled || currentValue.length === 0;

  const biometricPressMotion = usePressMotion({
    pressed: pressedKey === "biometric",
    hovered: hoveredKey === "biometric",
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const backspacePressMotion = usePressMotion({
    pressed: pressedKey === "backspace",
    hovered: hoveredKey === "backspace",
    disabled: isBackspaceDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const digits = useMemo(
    () => buildPinPadDigits(isScrambled, props.scrambleSeed),
    [isScrambled, props.scrambleSeed],
  );

  const dotSlots = useMemo((): readonly PinDotSlot[] => {
    const result: PinDotSlot[] = [];
    for (let index = 0; index < length; index += 1) {
      result.push({ id: `pin-dot-${String(index)}`, index });
    }
    return result;
  }, [length]);

  const updateValue = useCallback(
    (nextValue: string): void => {
      if (props.value === undefined) {
        setInternalValue(nextValue);
      }
      props.onChange?.(nextValue);
      if (nextValue.length === length) {
        tactile.trigger("success");
        props.onComplete?.(nextValue);
      }
    },
    [props, length, tactile],
  );

  const handleDigitPress = useCallback(
    (digit: string): void => {
      if (isDisabled || currentValue.length >= length) {
        return;
      }
      tactile.trigger("impactLight");
      updateValue(`${currentValue}${digit}`);
    },
    [isDisabled, currentValue, length, tactile, updateValue],
  );

  const handleBackspace = useCallback((): void => {
    if (isDisabled || currentValue.length === 0) {
      return;
    }
    tactile.trigger("impactLight");
    updateValue(currentValue.slice(0, -1));
  }, [isDisabled, currentValue, tactile, updateValue]);

  const handleClearAll = useCallback((): void => {
    if (isDisabled || currentValue.length === 0) {
      return;
    }
    tactile.trigger("impactLight");
    updateValue("");
  }, [isDisabled, currentValue, tactile, updateValue]);

  const handleBiometricPress = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    tactile.trigger("impactLight");
    props.onBiometric?.();
  }, [isDisabled, tactile, props]);

  useEffect(() => {
    const node = rootNodeRef.current;
    if (!isPasteTargetLike(node)) {
      return undefined;
    }
    const onPaste = (event: unknown): void => {
      if (isDisabled) {
        return;
      }
      const digitsOnly = extractPastedText(event).replaceAll(/\D/g, "").slice(0, length);
      if (digitsOnly.length === 0) {
        return;
      }
      if (typeof event === "object" && event !== null) {
        const preventDefaultFn: unknown = Reflect.get(event, "preventDefault");
        if (typeof preventDefaultFn === "function") {
          Reflect.apply(preventDefaultFn, event, []);
        }
      }
      tactile.trigger("impactLight");
      updateValue(digitsOnly);
    };
    node.addEventListener("paste", onPaste);
    return (): void => {
      node.removeEventListener("paste", onPaste);
    };
  }, [isDisabled, length, tactile, updateValue]);

  const handleRootKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (isDisabled) {
        return;
      }
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        handleDigitPress(event.key);
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        handleBackspace();
        return;
      }
      if (event.key === "Escape" || event.key === "Delete") {
        event.preventDefault();
        handleClearAll();
      }
    },
    [isDisabled, handleDigitPress, handleBackspace, handleClearAll],
  );

  const deriveKeyState = (keyId: string, keyDisabled: boolean): SurfaceInteractionState => {
    if (keyDisabled) {
      return "disabled";
    }
    if (pressedKey === keyId) {
      return "press";
    }
    if (focusedKey === keyId) {
      return "focus";
    }
    if (hoveredKey === keyId) {
      return "hover";
    }
    return "rest";
  };

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "column",
      alignItems: "center",
      gap: tokens.spacing["5"] ?? 20,
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [config.typography.fontFamily, config.typography.roles.ui, props.style, tokens.spacing]);

  const topDigits = digits.slice(0, 9);
  const lastDigit = digits[9] ?? "0";
  const keySize = tokens.controlHeights.xl;

  const dotActiveColor = isInvalid
    ? schemeTokens.ramps.danger.step9
    : schemeTokens.ramps.brand.step9;

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "PIN keypad"}
      id={props.id}
      onKeyDown={handleRootKeyDown}
      ref={rootNodeRef}
      role="group"
      style={rootStyle}
      tabIndex={isDisabled ? undefined : 0}
      testId={props.testId}
    >
      <Box
        ariaLive="polite"
        role="status"
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing["3"] ?? 12,
          animation: shakeAnimation,
        }}
        testId={props.testId !== undefined ? `${props.testId}-dots` : undefined}
      >
        {/* Live regions announce text changes, not aria-label changes, so the progress
            has to be real (visually hidden) text for it to be spoken. */}
        <TextPrimitive
          as="span"
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            overflow: "hidden",
            opacity: 0,
            pointerEvents: "none",
          }}
        >
          {`${String(currentValue.length)} of ${String(length)} digits entered`}
        </TextPrimitive>
        {dotSlots.map((slot) => {
          const filled = slot.index < currentValue.length;
          return (
            <MotionView
              durationScale={config.motion.durationScale}
              key={slot.id}
              opacity={filled ? 1 : 0.4}
              reducedMotion={config.motion.reducedMotion}
              scale={filled ? 1 : 0.75}
              spring={config.motion.springs.micro}
              tier="micro"
            >
              <Box
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: tokens.radii.full,
                  backgroundColor: filled ? dotActiveColor : schemeTokens.ramps.neutral.step5,
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
                }}
                testId={
                  props.testId !== undefined
                    ? `${props.testId}-dot-${String(slot.index)}`
                    : undefined
                }
              />
            </MotionView>
          );
        })}
      </Box>

      <Box
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: tokens.spacing["3"] ?? 12,
        }}
      >
        {topDigits.map((digit) => {
          const keyId = `digit-${digit}`;
          return (
            <PinPadDigitButton
              digit={digit}
              durationScale={config.motion.durationScale}
              focusRingShadow={resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)}
              fontSize={tokens.typography.lg.fontSize}
              fontWeight={resolveFontWeight(config.typography.weights.semibold)}
              isDisabled={isDisabled}
              isFocused={focusedKey === keyId}
              isHovered={hoveredKey === keyId}
              isPressed={pressedKey === keyId}
              key={keyId}
              keyId={keyId}
              keySize={keySize}
              onDigitPress={handleDigitPress}
              onFocusChange={(next) => {
                setFocusedKey((prev) =>
                  resolveKeyStateChange(
                    prev,
                    keyId,
                    next !== null && shouldShowFocusRing() ? next : null,
                  ),
                );
              }}
              onHoverChange={(next) => {
                setHoveredKey((prev) => resolveKeyStateChange(prev, keyId, next));
              }}
              onPressChange={(next) => {
                setPressedKey((prev) => resolveKeyStateChange(prev, keyId, next));
              }}
              pressOpacity={config.interaction.press.opacity}
              pressScale={config.interaction.press.scale}
              radiusFull={tokens.radii.full}
              reducedMotion={reducedMotion}
              reducedMotionMode={config.motion.reducedMotion}
              rippleColor={schemeTokens.ramps.brand.step6}
              surfaceState={deriveKeyState(keyId, isDisabled)}
              testId={props.testId !== undefined ? `${props.testId}-key-${digit}` : undefined}
              textColor={schemeTokens.ramps.neutral.step12}
            />
          );
        })}

        {showBiometric ? (
          <MotionView
            durationScale={config.motion.durationScale}
            opacity={biometricPressMotion.opacity}
            reducedMotion={config.motion.reducedMotion}
            scale={biometricPressMotion.scale}
            style={{ display: "inline-flex" }}
            tier="micro"
          >
            <PressablePrimitive
              ariaLabel={props.biometricLabel ?? "Use biometrics"}
              disabled={isDisabled}
              onBlur={() => {
                setFocusedKey((prev) => (prev === "biometric" ? null : prev));
                setPressedKey((prev) => (prev === "biometric" ? null : prev));
              }}
              onFocus={() => {
                setFocusedKey(shouldShowFocusRing() ? "biometric" : null);
              }}
              onHoverIn={() => {
                if (!isDisabled) {
                  setHoveredKey("biometric");
                }
              }}
              onHoverOut={() => {
                setHoveredKey((prev) => (prev === "biometric" ? null : prev));
                setPressedKey((prev) => (prev === "biometric" ? null : prev));
              }}
              onPress={handleBiometricPress}
              onPressIn={() => {
                if (!isDisabled) {
                  setPressedKey("biometric");
                }
              }}
              onPressOut={() => {
                setPressedKey((prev) => (prev === "biometric" ? null : prev));
              }}
              style={{
                padding: 0,
                margin: 0,
                borderWidth: 0,
                borderRadius: tokens.radii.full,
                backgroundColor: "transparent",
                boxShadow:
                  focusedKey === "biometric"
                    ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                    : undefined,
                outline: "none",
                cursor: isDisabled ? "not-allowed" : "pointer",
              }}
              suppressDefaultFocusRing
              testId={props.testId !== undefined ? `${props.testId}-biometric` : undefined}
              type="button"
            >
              <SurfaceFrame
                as="span"
                emphasis="ghost"
                radius={tokens.radii.full}
                state={deriveKeyState("biometric", isDisabled)}
                style={{
                  position: "relative",
                  width: keySize,
                  height: keySize,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                tier="base"
              >
                <Icon color={schemeTokens.ramps.brand.step11} name="fingerprint" size={20} />
              </SurfaceFrame>
            </PressablePrimitive>
          </MotionView>
        ) : (
          <Box ariaHidden style={{ width: keySize, height: keySize }} />
        )}

        <PinPadDigitButton
          digit={lastDigit}
          durationScale={config.motion.durationScale}
          focusRingShadow={resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)}
          fontSize={tokens.typography.lg.fontSize}
          fontWeight={resolveFontWeight(config.typography.weights.semibold)}
          isDisabled={isDisabled}
          isFocused={focusedKey === `digit-${lastDigit}`}
          isHovered={hoveredKey === `digit-${lastDigit}`}
          isPressed={pressedKey === `digit-${lastDigit}`}
          keyId={`digit-${lastDigit}`}
          keySize={keySize}
          onDigitPress={handleDigitPress}
          onFocusChange={(next) => {
            setFocusedKey((prev) =>
              resolveKeyStateChange(
                prev,
                `digit-${lastDigit}`,
                next !== null && shouldShowFocusRing() ? next : null,
              ),
            );
          }}
          onHoverChange={(next) => {
            setHoveredKey((prev) => resolveKeyStateChange(prev, `digit-${lastDigit}`, next));
          }}
          onPressChange={(next) => {
            setPressedKey((prev) => resolveKeyStateChange(prev, `digit-${lastDigit}`, next));
          }}
          pressOpacity={config.interaction.press.opacity}
          pressScale={config.interaction.press.scale}
          radiusFull={tokens.radii.full}
          reducedMotion={reducedMotion}
          reducedMotionMode={config.motion.reducedMotion}
          rippleColor={schemeTokens.ramps.brand.step6}
          surfaceState={deriveKeyState(`digit-${lastDigit}`, isDisabled)}
          testId={props.testId !== undefined ? `${props.testId}-key-${lastDigit}` : undefined}
          textColor={schemeTokens.ramps.neutral.step12}
        />

        <MotionView
          durationScale={config.motion.durationScale}
          opacity={backspacePressMotion.opacity}
          reducedMotion={config.motion.reducedMotion}
          scale={backspacePressMotion.scale}
          style={{ display: "inline-flex" }}
          tier="micro"
        >
          <PressablePrimitive
            ariaLabel="Backspace"
            disabled={isBackspaceDisabled}
            onBlur={() => {
              setFocusedKey((prev) => (prev === "backspace" ? null : prev));
              setPressedKey((prev) => (prev === "backspace" ? null : prev));
            }}
            onFocus={() => {
              setFocusedKey(shouldShowFocusRing() ? "backspace" : null);
            }}
            onHoverIn={() => {
              if (!isBackspaceDisabled) {
                setHoveredKey("backspace");
              }
            }}
            onHoverOut={() => {
              setHoveredKey((prev) => (prev === "backspace" ? null : prev));
              setPressedKey((prev) => (prev === "backspace" ? null : prev));
            }}
            onLongPress={handleClearAll}
            onPress={handleBackspace}
            onPressIn={() => {
              if (!isBackspaceDisabled) {
                setPressedKey("backspace");
              }
            }}
            onPressOut={() => {
              setPressedKey((prev) => (prev === "backspace" ? null : prev));
            }}
            style={{
              padding: 0,
              margin: 0,
              borderWidth: 0,
              borderRadius: tokens.radii.full,
              backgroundColor: "transparent",
              boxShadow:
                focusedKey === "backspace"
                  ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                  : undefined,
              outline: "none",
              cursor: isBackspaceDisabled ? "not-allowed" : "pointer",
            }}
            suppressDefaultFocusRing
            testId={props.testId !== undefined ? `${props.testId}-backspace` : undefined}
            type="button"
          >
            <SurfaceFrame
              as="span"
              emphasis="ghost"
              radius={tokens.radii.full}
              state={deriveKeyState("backspace", isBackspaceDisabled)}
              style={{
                width: keySize,
                height: keySize,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              tier="base"
            >
              <Icon mirrorInRtl name="backspace" size={20} />
            </SurfaceFrame>
          </PressablePrimitive>
        </MotionView>
      </Box>
    </Box>
  );
}
