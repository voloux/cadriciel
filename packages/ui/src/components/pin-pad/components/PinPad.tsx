import { useCallback, useContext, useEffect, useMemo, useRef } from "react";

import { LocaleNumberParser, useMvcController, isBrowserShortcut } from "@voloux/ui/core";
import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { PinPadController } from "../controllers/pin_pad_controller.js";
import { buildPinPadDigits } from "../utils/build_pin_pad_digits.js";
import { PinPadDigitButton } from "./PinPadDigitButton.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PinPadProps } from "../types/pin_pad_props.js";
import type { PinPadState } from "../types/pin_pad_state.js";

export function PinPad(props: PinPadProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const formField = useContext(FormFieldContext);
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const length = Math.max(4, Math.min(8, Math.floor(props.length ?? 4)));
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isControlled = props.value !== undefined;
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

  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<PinPadState, PinPadController>(
    () => new PinPadController(props.value ?? props.defaultValue ?? "", length, isControlled),
    (instance) => {
      instance.syncOptions({
        controlled: isControlled,
        value: props.value,
        length,
        disabled: isDisabled,
        invalid: isInvalid,
        onChange,
        onComplete: props.onComplete,
        onBiometric: props.onBiometric,
      });
    },
  );

  const currentValue = state.value;
  const { hoveredKey, pressedKey, focusedKey } = state;
  const isBackspaceDisabled = isDisabled || currentValue.length === 0;
  useFormFieldValue(currentValue, currentValue.length < length);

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

  const dotSlots = useMemo(() => PinPadController.buildDotSlots(length), [length]);

  const handleDigitPress = useCallback(
    (digit: string): void => {
      const outcome = controller.handleDigitPress(digit);
      if (outcome === "complete") {
        tactile.trigger("impactLight");
        tactile.trigger("success");
      } else if (outcome === "step") {
        tactile.trigger("impactLight");
      }
    },
    [controller, tactile],
  );

  const handleBackspace = useCallback((): void => {
    if (controller.handleBackspace()) {
      tactile.trigger("impactLight");
    }
  }, [controller, tactile]);

  const handleClearAll = useCallback((): boolean => {
    const cleared = controller.handleClearAll();
    if (cleared) {
      tactile.trigger("impactLight");
    }
    return cleared;
  }, [controller, tactile]);

  const handleBiometricPress = useCallback((): void => {
    if (controller.handleBiometricPress()) {
      tactile.trigger("impactLight");
    }
  }, [controller, tactile]);

  useEffect(() => {
    const node = rootNodeRef.current;
    if (!PinPadController.isPasteTargetLike(node)) {
      return undefined;
    }
    const onPaste = (event: unknown): void => {
      const outcome = controller.handlePasteEvent(event);
      if (outcome === "complete") {
        tactile.trigger("impactLight");
        tactile.trigger("success");
      } else if (outcome === "step") {
        tactile.trigger("impactLight");
      }
    };
    node.addEventListener("paste", onPaste);
    return (): void => {
      node.removeEventListener("paste", onPaste);
    };
  }, [controller, tactile]);

  const handleRootKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (isDisabled || isBrowserShortcut(event)) {
        return;
      }
      const digit = LocaleNumberParser.normalizeUnicodeDigits(event.key);
      if (/^[0-9]$/.test(digit)) {
        event.preventDefault();
        handleDigitPress(digit);
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        handleBackspace();
        return;
      }
      if ((event.key === "Escape" || event.key === "Delete") && handleClearAll()) {
        event.preventDefault();
      }
    },
    [isDisabled, handleDigitPress, handleBackspace, handleClearAll],
  );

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
  const keyRadius = ButtonRadiusResolver.resolveRound(tokens, "lg");

  const dotActiveColor = isInvalid
    ? schemeTokens.ramps.danger.step9
    : schemeTokens.ramps.brand.step9;
  const dotEmptyColor = BorderStyleResolver.resolveControlColor(tokens, schemeTokens);
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );

  return (
    <Box
      ariaDescribedBy={formField?.describedBy}
      ariaInvalid={isInvalid ? true : undefined}
      ariaLabel={props.ariaLabel ?? "PIN keypad"}
      ariaLabelledBy={formField?.labelId}
      // Keypads look the same everywhere, and codes read from left to right.
      dir="ltr"
      id={props.id ?? formField?.fieldId}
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
              reducedMotion={config.motion.reducedMotion}
              scale={filled ? 1 : 0.75}
              spring={config.motion.springs.micro}
              tier="micro"
            >
              <Box
                style={{
                  width: 14,
                  height: 14,
                  boxSizing: "border-box",
                  borderRadius: tokens.radii.full,
                  borderWidth: 2,
                  borderStyle: "solid",
                  borderColor: filled ? dotActiveColor : dotEmptyColor,
                  backgroundColor: filled ? dotActiveColor : "transparent",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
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
          width: "max-content",
        }}
      >
        {topDigits.map((digit) => {
          const keyId = `digit-${digit}`;
          return (
            <PinPadDigitButton
              digit={digit}
              durationScale={config.motion.durationScale}
              focusRingShadow={focusRingShadow}
              fontSize={tokens.typography.lg.fontSize}
              fontWeight={FontWeightStyleResolver.resolve(config.typography.weights.semibold)}
              isDisabled={isDisabled}
              isFocused={focusedKey === keyId}
              isHovered={hoveredKey === keyId}
              isPressed={pressedKey === keyId}
              key={keyId}
              keyId={keyId}
              keySize={keySize}
              onDigitPress={handleDigitPress}
              onFocusChange={(next) => {
                controller.setFocusedKey(
                  keyId,
                  next !== null && shouldShowFocusRing() ? next : null,
                );
              }}
              onHoverChange={(next) => {
                controller.setHoveredKey(keyId, next);
              }}
              onPressChange={(next) => {
                controller.setPressedKey(keyId, next);
              }}
              pressOpacity={config.interaction.press.opacity}
              pressScale={config.interaction.press.scale}
              radius={keyRadius}
              reducedMotion={reducedMotion}
              reducedMotionMode={config.motion.reducedMotion}
              rippleColor={schemeTokens.ramps.brand.step6}
              surfaceState={controller.deriveKeyState(keyId, isDisabled)}
              testId={props.testId !== undefined ? `${props.testId}-key-${digit}` : undefined}
              textColor={schemeTokens.foreground}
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
                controller.setFocusedKey("biometric", null);
                controller.setPressedKey("biometric", null);
              }}
              onFocus={() => {
                controller.setFocusedKey("biometric", shouldShowFocusRing() ? "biometric" : null);
              }}
              onHoverIn={() => {
                if (!isDisabled) {
                  controller.setHoveredKey("biometric", "biometric");
                }
              }}
              onHoverOut={() => {
                controller.setHoveredKey("biometric", null);
                controller.setPressedKey("biometric", null);
              }}
              onPress={handleBiometricPress}
              onPressIn={() => {
                if (!isDisabled) {
                  controller.setPressedKey("biometric", "biometric");
                }
              }}
              onPressOut={() => {
                controller.setPressedKey("biometric", null);
              }}
              style={{
                padding: 0,
                margin: 0,
                borderWidth: 0,
                borderRadius: keyRadius,
                backgroundColor: "transparent",
                boxShadow: focusedKey === "biometric" ? focusRingShadow : undefined,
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
                radius={keyRadius}
                state={controller.deriveKeyState("biometric", isDisabled)}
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
                <Icon color={schemeTokens.ramps.brand.step11} name="fingerprint" size="lg" />
              </SurfaceFrame>
            </PressablePrimitive>
          </MotionView>
        ) : (
          <Box ariaHidden style={{ width: keySize, height: keySize }} />
        )}

        <PinPadDigitButton
          digit={lastDigit}
          durationScale={config.motion.durationScale}
          focusRingShadow={focusRingShadow}
          fontSize={tokens.typography.lg.fontSize}
          fontWeight={FontWeightStyleResolver.resolve(config.typography.weights.semibold)}
          isDisabled={isDisabled}
          isFocused={focusedKey === `digit-${lastDigit}`}
          isHovered={hoveredKey === `digit-${lastDigit}`}
          isPressed={pressedKey === `digit-${lastDigit}`}
          keyId={`digit-${lastDigit}`}
          keySize={keySize}
          onDigitPress={handleDigitPress}
          onFocusChange={(next) => {
            controller.setFocusedKey(
              `digit-${lastDigit}`,
              next !== null && shouldShowFocusRing() ? next : null,
            );
          }}
          onHoverChange={(next) => {
            controller.setHoveredKey(`digit-${lastDigit}`, next);
          }}
          onPressChange={(next) => {
            controller.setPressedKey(`digit-${lastDigit}`, next);
          }}
          pressOpacity={config.interaction.press.opacity}
          pressScale={config.interaction.press.scale}
          radius={keyRadius}
          reducedMotion={reducedMotion}
          reducedMotionMode={config.motion.reducedMotion}
          rippleColor={schemeTokens.ramps.brand.step6}
          surfaceState={controller.deriveKeyState(`digit-${lastDigit}`, isDisabled)}
          testId={props.testId !== undefined ? `${props.testId}-key-${lastDigit}` : undefined}
          textColor={schemeTokens.foreground}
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
              controller.setFocusedKey("backspace", null);
              controller.setPressedKey("backspace", null);
            }}
            onFocus={() => {
              controller.setFocusedKey("backspace", shouldShowFocusRing() ? "backspace" : null);
            }}
            onHoverIn={() => {
              if (!isBackspaceDisabled) {
                controller.setHoveredKey("backspace", "backspace");
              }
            }}
            onHoverOut={() => {
              controller.setHoveredKey("backspace", null);
              controller.setPressedKey("backspace", null);
            }}
            onLongPress={handleClearAll}
            onPress={handleBackspace}
            onPressIn={() => {
              if (!isBackspaceDisabled) {
                controller.setPressedKey("backspace", "backspace");
              }
            }}
            onPressOut={() => {
              controller.setPressedKey("backspace", null);
            }}
            style={{
              padding: 0,
              margin: 0,
              borderWidth: 0,
              borderRadius: keyRadius,
              backgroundColor: "transparent",
              boxShadow: focusedKey === "backspace" ? focusRingShadow : undefined,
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
              radius={keyRadius}
              state={controller.deriveKeyState("backspace", isBackspaceDisabled)}
              style={{
                width: keySize,
                height: keySize,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              tier="base"
            >
              <Icon mirrorInRtl={false} name="backspace" size="lg" />
            </SurfaceFrame>
          </PressablePrimitive>
        </MotionView>
      </Box>
    </Box>
  );
}
