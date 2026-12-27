import { useCallback, useContext, useRef, useSyncExternalStore } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useClipboard,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  NoJitterLabel,
  SurfaceEffectsResolver,
  getUniqueKeys,
  literalTextInput,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { defaultColorSwatches } from "../constants/default_color_swatches.js";
import { hueTrack } from "../constants/hue_track.js";
import { ColorPickerController } from "../controllers/color_picker_controller.js";
import { resolveChromaTrack } from "../utils/resolve_chroma_track.js";
import { toHexColor } from "../utils/to_hex_color.js";

import type { ReactElement } from "react";

import type { ColorChannelKeyEvent } from "../types/color_channel_key_event.js";
import type { ColorDragChannel } from "../types/color_drag_channel.js";
import type { ColorPickerProps } from "../types/color_picker_props.js";
import type { ColorPickerState } from "../types/color_picker_state.js";
import type { ColorPointerEvent } from "../types/color_pointer_event.js";

export function ColorPicker(props: ColorPickerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const fieldFill = InputSurfaceStyleResolver.resolveFill(config, config.defaults.input.emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis: config.defaults.input.emphasis,
    tone: "neutral",
    fill: fieldFill,
  });
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const { copied, copy } = useClipboard();
  const formField = useContext(FormFieldContext);

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const showAlpha = props.showAlpha === true;
  const isControlled = props.value !== undefined;
  const brandHex = schemeTokens.ramps.brand.step9;
  const initialHex = toHexColor(props.defaultValue ?? brandHex) ?? brandHex;
  // An empty form field hands over an empty text.
  const value = isControlled ? (toHexColor(props.value) ?? initialHex) : undefined;
  const swatches = props.swatches ?? defaultColorSwatches;
  const swatchKeys = getUniqueKeys(swatches);
  const contrastBackground = toHexColor(props.contrastBackground ?? "") ?? schemeTokens.canvas;
  const swatchRefs = useRef<unknown[]>([]);
  const hexInputRef = useRef<unknown>(null);

  const supportsEyeDropper = useSyncExternalStore(
    ColorPickerController.subscribeNoop,
    ColorPickerController.hasEyeDropperSupport,
    ColorPickerController.getServerEyeDropperSupport,
  );

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<ColorPickerState, ColorPickerController>(
    () =>
      new ColorPickerController({
        initialHex: value ?? initialHex,
        controlled: isControlled,
        showAlpha,
        disabled: isDisabled,
        contrastBackground,
        contrastMode: config.color.contrast,
      }),
    (instance) => {
      instance.syncOptions({
        controlled: isControlled,
        value,
        fallbackHex: initialHex,
        showAlpha,
        disabled: isDisabled,
        contrastBackground,
        contrastMode: config.color.contrast,
        onChange,
      });
    },
  );
  useFormFieldValue(state.currentHex, state.hexFocused || state.draggingChannel !== null);

  const triggerSelection = useCallback((): void => {
    tactile.trigger("selection");
  }, [tactile]);

  const handleCopyHex = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    const run = async (): Promise<void> => {
      const ok = await copy(state.currentHex);
      if (ok) {
        tactile.trigger("success");
      }
    };
    void run();
  }, [isDisabled, copy, state.currentHex, tactile]);

  const handleEyeDropper = useCallback((): void => {
    controller.handleEyeDropper(triggerSelection);
  }, [controller, triggerSelection]);

  const showFocusRingForKey = useCallback(
    (channel: ColorDragChannel): void => {
      // A key shows the ring of a slider that a press has focused.
      if (!isDisabled && shouldShowFocusRing()) {
        controller.handleControlFocus(channel, true);
      }
    },
    [controller, isDisabled, shouldShowFocusRing],
  );

  const handlePlaneKeyDown = useCallback(
    (event: ColorChannelKeyEvent): void => {
      showFocusRingForKey("plane");
      controller.handlePlaneKeyDown(event, triggerSelection);
    },
    [controller, showFocusRingForKey, triggerSelection],
  );

  const handleAlphaKeyDown = useCallback(
    (event: ColorChannelKeyEvent): void => {
      showFocusRingForKey("alpha");
      controller.handleAlphaKeyDown(event, triggerSelection);
    },
    [controller, showFocusRingForKey, triggerSelection],
  );

  const handleHexChange = useCallback(
    (nextText: string): void => {
      controller.handleHexChange(nextText, triggerSelection);
    },
    [controller, triggerSelection],
  );

  const handleHueKeyDown = useCallback(
    (event: ColorChannelKeyEvent): void => {
      showFocusRingForKey("hue");
      controller.handleHueKeyDown(event, triggerSelection);
    },
    [controller, showFocusRingForKey, triggerSelection],
  );

  const handleLightnessKeyDown = useCallback(
    (event: ColorChannelKeyEvent): void => {
      showFocusRingForKey("lightness");
      controller.handleLightnessKeyDown(event, triggerSelection);
    },
    [controller, showFocusRingForKey, triggerSelection],
  );

  const handleChromaKeyDown = useCallback(
    (event: ColorChannelKeyEvent): void => {
      showFocusRingForKey("chroma");
      controller.handleChromaKeyDown(event, triggerSelection);
    },
    [controller, showFocusRingForKey, triggerSelection],
  );

  const handleHexFocus = useCallback((): void => {
    controller.handleHexFocus(shouldShowFocusRing());
  }, [controller, shouldShowFocusRing]);

  const handleHexBlur = useCallback((): void => {
    controller.handleHexBlur(triggerSelection, hexInputRef.current);
  }, [controller, triggerSelection]);

  const handleChannelPointerDown = useCallback(
    (channel: ColorDragChannel, event: ColorPointerEvent): void => {
      controller.handleChannelPointerDown(channel, event, triggerSelection);
    },
    [controller, triggerSelection],
  );

  const handleChannelPointerMove = useCallback(
    (channel: ColorDragChannel, event: ColorPointerEvent): void => {
      controller.handleChannelPointerMove(channel, event, triggerSelection);
    },
    [controller, triggerSelection],
  );

  const handleChannelPointerEnd = useCallback(
    (event: ColorPointerEvent): void => {
      controller.handleChannelPointerEnd(event);
    },
    [controller],
  );

  const { oklch, hsv, currentHex, pureHueHex, opaqueCurrentHex } = state;
  const selectedSwatchIndex = swatches.findIndex((swatch) => toHexColor(swatch) === currentHex);
  const planeXPercent = Math.round(Math.max(0, Math.min(100, hsv.s * 100)) * 100) / 100;
  const planeYPercent = Math.round(Math.max(0, Math.min(100, (1 - hsv.v) * 100)) * 100) / 100;
  const huePercent = Math.round(Math.max(0, Math.min(100, (oklch.h / 360) * 100)) * 100) / 100;
  const lightnessPercent = Math.round(Math.max(0, Math.min(100, oklch.l * 100)) * 100) / 100;
  const chromaPercent = Math.round(Math.max(0, Math.min(100, (oklch.c / 0.4) * 100)) * 100) / 100;
  const alphaPercent = Math.round(Math.max(0, Math.min(100, oklch.alpha * 100)) * 100) / 100;
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const monoFontFamily = config.typography.fontFamily.mono.join(", ");
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );

  let contrastRamp = schemeTokens.ramps.danger;
  if (state.contrastWcagRatio >= 4.5) {
    contrastRamp = schemeTokens.ramps.success;
  } else if (state.contrastWcagRatio >= 3) {
    contrastRamp = schemeTokens.ramps.warning;
  }

  // Hex digits are all equally wide, so the field only has to grow with the text size.
  const hexFieldWidth = Math.round(
    (showAlpha ? 112 : 96) * Math.max(1, tokens.typography.sm.fontSize / 14),
  );
  let hexInputState: "disabled" | "focus" | "rest" = "rest";
  if (isDisabled) {
    hexInputState = "disabled";
  } else if (state.hexFocused) {
    hexInputState = "focus";
  }

  return (
    <SurfaceFrame
      emphasis="outline"
      id={props.id}
      radius={tokens.radii.lg}
      ref={props.ref}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["3"] ?? 12,
        padding: tokens.spacing["3"] ?? 12,
        width: "100%",
        boxSizing: "border-box",
        opacity: isDisabled ? config.interaction.disabledOpacity : 1,
        fontFamily,
        ...props.style,
      }}
      testID={props.testId}
      tier="raised"
      tone="neutral"
    >
      <Box
        ariaDescribedBy={formField?.describedBy}
        ariaInvalid={formField?.invalid === true ? true : undefined}
        ariaLabel={props.ariaLabel ?? "Color picker"}
        ariaLabelledBy={formField?.labelId}
        role="group"
        style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["3"] ?? 12 }}
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing["2.5"] ?? 10,
          }}
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
              minWidth: 0,
            }}
          >
            <Box
              style={{
                flexShrink: 0,
                width: 36,
                height: 36,
                borderRadius: tokens.radii.md,
                backgroundImage: showAlpha ? ColorPickerController.CHECKERBOARD_IMAGE : undefined,
                backgroundSize: showAlpha ? "10px 10px" : undefined,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderStrong,
                overflow: "hidden",
                position: "relative",
              }}
              testId={props.testId !== undefined ? `${props.testId}-preview` : undefined}
            >
              <Box
                ariaHidden
                style={{ position: "absolute", inset: 0, backgroundColor: currentHex }}
              />
            </Box>
            <SurfaceFrame
              emphasis={config.defaults.input.emphasis}
              fill={fieldFill}
              focused={state.hexFocusVisible}
              radius={tokens.radii.sm}
              state={hexInputState}
              style={{
                display: "inline-flex",
                alignItems: "center",
                width: hexFieldWidth,
                flexShrink: 1,
                minWidth: 0,
                boxSizing: "border-box",
                ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
                  emphasis: config.defaults.input.emphasis,
                  state: hexInputState,
                  invalid: false,
                  borderless: false,
                }),
                // The whole picker is already faded when disabled.
                opacity: 1,
              }}
              tier="recessed"
              tone="neutral"
            >
              <TextInputPrimitive
                {...literalTextInput}
                ariaLabel="Hex color value"
                dir="ltr"
                disabled={isDisabled}
                enterKeyHint="done"
                maxLength={showAlpha ? 9 : 7}
                onBlur={handleHexBlur}
                onChangeText={handleHexChange}
                onFocus={handleHexFocus}
                placeholder={showAlpha ? "#3b82f6ff" : "#3b82f6"}
                ref={hexInputRef}
                style={{
                  width: "100%",
                  paddingBlock: tokens.spacing["1.5"] ?? 6,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  borderWidth: 0,
                  outline: "none",
                  backgroundColor: "transparent",
                  color: fieldTokens.foreground,
                  fontFamily: monoFontFamily,
                  fontSize: tokens.typography.sm.fontSize,
                }}
                testId={props.testId !== undefined ? `${props.testId}-hex-input` : undefined}
                value={state.hexFocused ? state.hexDraft : currentHex}
              />
            </SurfaceFrame>
            <PressablePrimitive
              ariaLabel={copied ? "Hex color copied" : "Copy hex color"}
              disabled={isDisabled}
              onBlur={() => {
                controller.handleControlBlur("copy");
              }}
              onFocus={() => {
                controller.handleControlFocus("copy", shouldShowFocusRing());
              }}
              onPress={handleCopyHex}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: TextScaleResolver.resolveRoom(tokens, 28),
                height: TextScaleResolver.resolveRoom(tokens, 28),
                padding: 0,
                borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.borderSubtle),
                backgroundColor: schemeTokens.canvas,
                color: copied ? schemeTokens.ramps.success.step11 : schemeTokens.foregroundMuted,
                boxShadow: state.focusedControl === "copy" ? focusRingShadow : undefined,
                outline: "none",
                cursor: isDisabled ? "not-allowed" : "pointer",
              }}
              testId={props.testId !== undefined ? `${props.testId}-copy` : undefined}
              type="button"
            >
              <Box
                ariaHidden
                as="span"
                key={copied ? "copied" : "copy"}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  animation:
                    copied && !reducedMotion
                      ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                }}
              >
                <Icon name={copied ? "check-lg" : "copy"} size="sm" />
              </Box>
            </PressablePrimitive>
            {supportsEyeDropper ? (
              <PressablePrimitive
                ariaLabel="Pick color from screen"
                disabled={isDisabled}
                onBlur={() => {
                  controller.handleControlBlur("eyedropper");
                }}
                onFocus={() => {
                  controller.handleControlFocus("eyedropper", shouldShowFocusRing());
                }}
                onPress={handleEyeDropper}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: TextScaleResolver.resolveRoom(tokens, 28),
                  height: TextScaleResolver.resolveRoom(tokens, 28),
                  padding: 0,
                  borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                  ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.borderSubtle),
                  backgroundColor: schemeTokens.canvas,
                  color: schemeTokens.foregroundMuted,
                  boxShadow: state.focusedControl === "eyedropper" ? focusRingShadow : undefined,
                  outline: "none",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                }}
                testId={props.testId !== undefined ? `${props.testId}-eyedropper` : undefined}
                type="button"
              >
                <Icon name="eyedropper" size="sm" />
              </PressablePrimitive>
            ) : null}
          </Box>

          <Box
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1.5"] ?? 6,
              paddingBlock: tokens.spacing["1"] ?? 4,
              paddingInline: tokens.spacing["2"] ?? 8,
              borderRadius: tokens.radii.full,
              backgroundColor: contrastRamp.step3,
            }}
            testId={props.testId !== undefined ? `${props.testId}-contrast-badge` : undefined}
          >
            <NoJitterLabel
              active
              label={`${state.contrastRating} · ${String(state.contrastWcagRatio)}:1 · Lc ${String(state.contrastApcaLc)}`}
              numberOfLines={1}
              reserveLabel={ColorPickerController.WIDEST_CONTRAST_LABEL}
              reserveWeight={FontWeightStyleResolver.resolve(config.typography.weights.semibold)}
              style={{
                fontSize: tokens.typography.xs.fontSize,
                fontVariantNumeric: "tabular-nums",
                color: contrastRamp.step11,
                whiteSpace: "nowrap",
              }}
            />
          </Box>
        </Box>

        <Box
          ariaDisabled={isDisabled}
          ariaLabel="Saturation and lightness plane"
          ariaValueMax={100}
          ariaValueMin={0}
          ariaValueNow={Math.round(lightnessPercent)}
          ariaValueText={`Lightness ${String(Math.round(lightnessPercent))}%, Chroma ${oklch.c.toFixed(2)}`}
          onBlur={() => {
            controller.handleControlBlur("plane");
          }}
          onFocus={() => {
            controller.handleControlFocus("plane", shouldShowFocusRing());
          }}
          onKeyDown={handlePlaneKeyDown}
          onLostPointerCapture={handleChannelPointerEnd}
          onPointerCancel={handleChannelPointerEnd}
          onPointerDown={(event) => {
            handleChannelPointerDown("plane", event);
          }}
          onPointerMove={(event) => {
            handleChannelPointerMove("plane", event);
          }}
          onPointerUp={handleChannelPointerEnd}
          role="slider"
          style={{
            position: "relative",
            width: "100%",
            height: 120,
            borderRadius: tokens.radii.md,
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: schemeTokens.borderSubtle,
            boxShadow: state.focusedControl === "plane" ? focusRingShadow : undefined,
            outline: "none",
            touchAction: "none",
            cursor: isDisabled ? "not-allowed" : "pointer",
            boxSizing: "border-box",
          }}
          tabIndex={isDisabled ? -1 : 0}
          testId={props.testId !== undefined ? `${props.testId}-plane` : undefined}
        >
          <Box
            ariaHidden
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: Math.max(0, tokens.radii.md - 1),
              backgroundImage: `linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, ${pureHueHex})`,
              overflow: "hidden",
              pointerEvents: "none",
            }}
          />
          <Box
            style={{
              position: "absolute",
              left: `${String(planeXPercent)}%`,
              top: `${String(planeYPercent)}%`,
              width: 14,
              height: 14,
              transform:
                state.draggingChannel === "plane" && !reducedMotion
                  ? "translate(-50%, -50%) scale(1.25)"
                  : "translate(-50%, -50%)",
              borderRadius: tokens.radii.full,
              backgroundColor: currentHex,
              borderWidth: 2,
              borderStyle: "solid",
              borderColor: schemeTokens.canvas,
              boxShadow: `0 0 0 1px ${schemeTokens.foreground}`,
              pointerEvents: "none",
              transition: reducedMotion
                ? undefined
                : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
          />
        </Box>

        <Box style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["2"] ?? 8 }}>
          <Box style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["1"] ?? 4 }}>
            <Box style={{ display: "flex", flexDirection: "row", justifyContent: "space-between" }}>
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  color: schemeTokens.foregroundMuted,
                }}
              >
                Hue
              </TextPrimitive>
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  fontFamily: monoFontFamily,
                  fontVariantNumeric: "tabular-nums",
                  color: schemeTokens.foreground,
                }}
              >
                {`${String(Math.round(oklch.h))}°`}
              </TextPrimitive>
            </Box>
            <Box
              ariaDisabled={isDisabled}
              ariaLabel="Hue"
              ariaValueMax={360}
              ariaValueMin={0}
              ariaValueNow={Math.round(oklch.h)}
              onBlur={() => {
                controller.handleControlBlur("hue");
              }}
              onFocus={() => {
                controller.handleControlFocus("hue", shouldShowFocusRing());
              }}
              onKeyDown={handleHueKeyDown}
              onLostPointerCapture={handleChannelPointerEnd}
              onPointerCancel={handleChannelPointerEnd}
              onPointerDown={(event) => {
                handleChannelPointerDown("hue", event);
              }}
              onPointerMove={(event) => {
                handleChannelPointerMove("hue", event);
              }}
              onPointerUp={handleChannelPointerEnd}
              role="slider"
              style={{
                position: "relative",
                height: 12,
                borderRadius: tokens.radii.full,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderSubtle,
                boxSizing: "border-box",
                backgroundOrigin: "border-box",
                backgroundImage: hueTrack,
                boxShadow: state.focusedControl === "hue" ? focusRingShadow : undefined,
                outline: "none",
                touchAction: "pan-y",
                cursor: isDisabled ? "not-allowed" : "pointer",
              }}
              tabIndex={isDisabled ? -1 : 0}
              testId={props.testId !== undefined ? `${props.testId}-hue` : undefined}
            >
              <Box
                style={{
                  position: "absolute",
                  left: `${String(huePercent)}%`,
                  top: "50%",
                  width: 14,
                  height: 14,
                  transform:
                    state.draggingChannel === "hue" && !reducedMotion
                      ? "translate(-50%, -50%) scale(1.25)"
                      : "translate(-50%, -50%)",
                  borderRadius: tokens.radii.full,
                  backgroundColor: schemeTokens.canvas,
                  borderWidth: 2,
                  borderStyle: "solid",
                  borderColor: schemeTokens.foreground,
                  pointerEvents: "none",
                  transition: reducedMotion
                    ? undefined
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                }}
              />
            </Box>
          </Box>

          <Box style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["1"] ?? 4 }}>
            <Box style={{ display: "flex", flexDirection: "row", justifyContent: "space-between" }}>
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  color: schemeTokens.foregroundMuted,
                }}
              >
                Lightness
              </TextPrimitive>
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  fontFamily: monoFontFamily,
                  fontVariantNumeric: "tabular-nums",
                  color: schemeTokens.foreground,
                }}
              >
                {`${String(Math.round(oklch.l * 100))}%`}
              </TextPrimitive>
            </Box>
            <Box
              ariaDisabled={isDisabled}
              ariaLabel="Lightness"
              ariaValueMax={100}
              ariaValueMin={0}
              ariaValueNow={Math.round(oklch.l * 100)}
              onBlur={() => {
                controller.handleControlBlur("lightness");
              }}
              onFocus={() => {
                controller.handleControlFocus("lightness", shouldShowFocusRing());
              }}
              onKeyDown={handleLightnessKeyDown}
              onLostPointerCapture={handleChannelPointerEnd}
              onPointerCancel={handleChannelPointerEnd}
              onPointerDown={(event) => {
                handleChannelPointerDown("lightness", event);
              }}
              onPointerMove={(event) => {
                handleChannelPointerMove("lightness", event);
              }}
              onPointerUp={handleChannelPointerEnd}
              role="slider"
              style={{
                position: "relative",
                height: 12,
                borderRadius: tokens.radii.full,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderSubtle,
                boxSizing: "border-box",
                backgroundOrigin: "border-box",
                backgroundImage: "linear-gradient(to right, #000000, #ffffff)",
                boxShadow: state.focusedControl === "lightness" ? focusRingShadow : undefined,
                outline: "none",
                touchAction: "pan-y",
                cursor: isDisabled ? "not-allowed" : "pointer",
              }}
              tabIndex={isDisabled ? -1 : 0}
              testId={props.testId !== undefined ? `${props.testId}-lightness` : undefined}
            >
              <Box
                style={{
                  position: "absolute",
                  left: `${String(lightnessPercent)}%`,
                  top: "50%",
                  width: 14,
                  height: 14,
                  transform:
                    state.draggingChannel === "lightness" && !reducedMotion
                      ? "translate(-50%, -50%) scale(1.25)"
                      : "translate(-50%, -50%)",
                  borderRadius: tokens.radii.full,
                  backgroundColor: schemeTokens.canvas,
                  borderWidth: 2,
                  borderStyle: "solid",
                  borderColor: schemeTokens.foreground,
                  pointerEvents: "none",
                  transition: reducedMotion
                    ? undefined
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                }}
              />
            </Box>
          </Box>

          <Box style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["1"] ?? 4 }}>
            <Box style={{ display: "flex", flexDirection: "row", justifyContent: "space-between" }}>
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  color: schemeTokens.foregroundMuted,
                }}
              >
                Chroma
              </TextPrimitive>
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  fontFamily: monoFontFamily,
                  fontVariantNumeric: "tabular-nums",
                  color: schemeTokens.foreground,
                }}
              >
                {oklch.c.toFixed(2)}
              </TextPrimitive>
            </Box>
            <Box
              ariaDisabled={isDisabled}
              ariaLabel="Chroma"
              ariaValueMax={40}
              ariaValueMin={0}
              ariaValueNow={Math.round(oklch.c * 100)}
              onBlur={() => {
                controller.handleControlBlur("chroma");
              }}
              onFocus={() => {
                controller.handleControlFocus("chroma", shouldShowFocusRing());
              }}
              onKeyDown={handleChromaKeyDown}
              onLostPointerCapture={handleChannelPointerEnd}
              onPointerCancel={handleChannelPointerEnd}
              onPointerDown={(event) => {
                handleChannelPointerDown("chroma", event);
              }}
              onPointerMove={(event) => {
                handleChannelPointerMove("chroma", event);
              }}
              onPointerUp={handleChannelPointerEnd}
              role="slider"
              style={{
                position: "relative",
                height: 12,
                borderRadius: tokens.radii.full,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderSubtle,
                boxSizing: "border-box",
                backgroundOrigin: "border-box",
                backgroundImage: resolveChromaTrack(oklch, 0.4),
                boxShadow: state.focusedControl === "chroma" ? focusRingShadow : undefined,
                outline: "none",
                touchAction: "pan-y",
                cursor: isDisabled ? "not-allowed" : "pointer",
              }}
              tabIndex={isDisabled ? -1 : 0}
              testId={props.testId !== undefined ? `${props.testId}-chroma` : undefined}
            >
              <Box
                style={{
                  position: "absolute",
                  left: `${String(chromaPercent)}%`,
                  top: "50%",
                  width: 14,
                  height: 14,
                  transform:
                    state.draggingChannel === "chroma" && !reducedMotion
                      ? "translate(-50%, -50%) scale(1.25)"
                      : "translate(-50%, -50%)",
                  borderRadius: tokens.radii.full,
                  backgroundColor: schemeTokens.canvas,
                  borderWidth: 2,
                  borderStyle: "solid",
                  borderColor: schemeTokens.foreground,
                  pointerEvents: "none",
                  transition: reducedMotion
                    ? undefined
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                }}
              />
            </Box>
          </Box>

          {showAlpha ? (
            <Box
              style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["1"] ?? 4 }}
            >
              <Box
                style={{ display: "flex", flexDirection: "row", justifyContent: "space-between" }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  Alpha
                </TextPrimitive>
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    fontFamily: monoFontFamily,
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.foreground,
                  }}
                >
                  {`${String(Math.round(alphaPercent))}%`}
                </TextPrimitive>
              </Box>
              <Box
                ariaDisabled={isDisabled}
                ariaLabel="Alpha"
                ariaValueMax={100}
                ariaValueMin={0}
                ariaValueNow={Math.round(alphaPercent)}
                onBlur={() => {
                  controller.handleControlBlur("alpha");
                }}
                onFocus={() => {
                  controller.handleControlFocus("alpha", shouldShowFocusRing());
                }}
                onKeyDown={handleAlphaKeyDown}
                onLostPointerCapture={handleChannelPointerEnd}
                onPointerCancel={handleChannelPointerEnd}
                onPointerDown={(event) => {
                  handleChannelPointerDown("alpha", event);
                }}
                onPointerMove={(event) => {
                  handleChannelPointerMove("alpha", event);
                }}
                onPointerUp={handleChannelPointerEnd}
                role="slider"
                style={{
                  position: "relative",
                  height: 12,
                  borderRadius: tokens.radii.full,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: schemeTokens.borderSubtle,
                  boxSizing: "border-box",
                  backgroundOrigin: "border-box",
                  backgroundImage: `linear-gradient(to right, transparent, ${opaqueCurrentHex}), ${ColorPickerController.CHECKERBOARD_IMAGE}`,
                  backgroundSize: "100% 100%, 8px 8px",
                  boxShadow: state.focusedControl === "alpha" ? focusRingShadow : undefined,
                  outline: "none",
                  touchAction: "pan-y",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                }}
                tabIndex={isDisabled ? -1 : 0}
                testId={props.testId !== undefined ? `${props.testId}-alpha` : undefined}
              >
                <Box
                  style={{
                    position: "absolute",
                    left: `${String(alphaPercent)}%`,
                    top: "50%",
                    width: 14,
                    height: 14,
                    transform:
                      state.draggingChannel === "alpha" && !reducedMotion
                        ? "translate(-50%, -50%) scale(1.25)"
                        : "translate(-50%, -50%)",
                    borderRadius: tokens.radii.full,
                    backgroundColor: schemeTokens.canvas,
                    borderWidth: 2,
                    borderStyle: "solid",
                    borderColor: schemeTokens.foreground,
                    pointerEvents: "none",
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  }}
                />
              </Box>
            </Box>
          ) : null}
        </Box>

        {swatches.length > 0 ? (
          <Box
            ariaLabel="Color swatches"
            role="group"
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
              gap: tokens.spacing["1.5"] ?? 6,
            }}
            testId={props.testId !== undefined ? `${props.testId}-swatches` : undefined}
          >
            {swatches.map((swatchHex, swatchIdx) => {
              const isSelected = toHexColor(swatchHex) === currentHex;
              const activeTabIndex = state.focusedSwatchIndex ?? Math.max(selectedSwatchIndex, 0);
              const isTabTarget = swatchIdx === activeTabIndex;
              const swatchTabIndex = !isDisabled && isTabTarget ? 0 : -1;
              return (
                <PressablePrimitive
                  ariaLabel={`Select color ${swatchHex}`}
                  ariaPressed={isSelected}
                  disabled={isDisabled}
                  key={swatchKeys[swatchIdx]}
                  onBlur={() => {
                    controller.handleSwatchBlur(swatchIdx);
                  }}
                  onFocus={() => {
                    controller.handleSwatchFocus(swatchIdx);
                  }}
                  onKeyDown={(event) => {
                    controller.handleSwatchKeyDown(
                      swatchIdx,
                      event,
                      swatches.length,
                      swatchRefs.current,
                    );
                  }}
                  onPress={() => {
                    controller.commitHex(swatchHex, triggerSelection);
                  }}
                  ref={(node) => {
                    swatchRefs.current[swatchIdx] = node;
                  }}
                  style={{
                    width: 24,
                    height: 24,
                    padding: 0,
                    borderRadius: tokens.radii.sm,
                    backgroundColor: swatchHex,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: schemeTokens.borderStrong,
                    boxShadow: isSelected
                      ? `0 0 0 2px ${schemeTokens.canvas}, 0 0 0 4px ${schemeTokens.ramps.brand.step9}`
                      : undefined,
                    cursor: isDisabled ? "not-allowed" : "pointer",
                    animation:
                      isSelected && !reducedMotion
                        ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                        : undefined,
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  tabIndex={swatchTabIndex}
                  testId={
                    props.testId !== undefined
                      ? `${props.testId}-swatch-${swatchHex.replace("#", "")}`
                      : undefined
                  }
                  type="button"
                />
              );
            })}
          </Box>
        ) : null}
      </Box>
    </SurfaceFrame>
  );
}
