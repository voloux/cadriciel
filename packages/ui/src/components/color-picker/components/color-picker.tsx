import { useCallback, useMemo, useState } from "react";

import { useHaptics, useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextInputPrimitive,
  TextPrimitive,
  useClipboard,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";
import { ContrastGuard, oklchToSrgbHex, parseColorToOklch } from "@voloux/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { defaultColorSwatches } from "../constants/default-color-swatches.js";
import { isValidHexColor } from "../utils/is-valid-hex-color.js";

import type { ReactElement } from "react";

import type { OklchColor } from "@voloux/tokens";

import type { ColorPickerProps } from "../types/color-picker-props.js";

interface ChannelKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

interface ColorPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly getBoundingClientRect?: () => {
          readonly left: number;
          readonly top: number;
          readonly width: number;
          readonly height: number;
        };
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}

type DragChannel = "plane" | "hue" | "lightness" | "chroma" | "alpha";

type FocusableControl = DragChannel | "copy" | "eyedropper";

const CHECKERBOARD_IMAGE =
  "repeating-conic-gradient(rgba(128, 128, 128, 0.25) 0% 25%, transparent 0% 50%)";

function hasEyeDropperSupport(): boolean {
  return "EyeDropper" in globalThis && typeof Reflect.get(globalThis, "EyeDropper") === "function";
}

async function sampleEyeDropperColor(): Promise<string | null> {
  const ctor: unknown = Reflect.get(globalThis, "EyeDropper");
  if (typeof ctor !== "function") {
    return null;
  }
  try {
    const instance: unknown = Reflect.construct(ctor, []);
    if (typeof instance === "object" && instance !== null) {
      const openFn: unknown = Reflect.get(instance, "open");
      if (typeof openFn === "function") {
        const result: unknown = await Reflect.apply(openFn, instance, []);
        if (typeof result === "object" && result !== null) {
          const hex: unknown = Reflect.get(result, "sRGBHex");
          if (typeof hex === "string" && isValidHexColor(hex)) {
            return hex;
          }
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

function resolveHorizontalRatio(event: ColorPointerEvent): number | null {
  const rect = event.currentTarget?.getBoundingClientRect?.();
  if (rect === undefined || rect.width <= 0) {
    return null;
  }
  return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
}

function resolvePlaneRatios(
  event: ColorPointerEvent,
): { readonly x: number; readonly y: number } | null {
  const rect = event.currentTarget?.getBoundingClientRect?.();
  if (rect === undefined || rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  return {
    x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
  };
}

function resolveContrastRating(wcagRatio: number): string {
  if (wcagRatio >= 7) {
    return "AAA";
  }
  if (wcagRatio >= 4.5) {
    return "AA";
  }
  if (wcagRatio >= 3) {
    return "AA Large";
  }
  return "Fail";
}

function stepChannelValue(
  key: string,
  current: number,
  min: number,
  max: number,
  step: number,
): number | null {
  if (key === "ArrowRight" || key === "ArrowUp") {
    return Math.min(max, current + step);
  }
  if (key === "ArrowLeft" || key === "ArrowDown") {
    return Math.max(min, current - step);
  }
  if (key === "Home") {
    return min;
  }
  if (key === "End") {
    return max;
  }
  return null;
}

export function ColorPicker(props: ColorPickerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const isDisabled = props.disabled === true;
  const showAlpha = props.showAlpha === true;
  const isControlled = props.value !== undefined;
  const initialHex = props.defaultValue ?? schemeTokens.ramps.brand.step9;

  const [uncontrolledHex, setUncontrolledHex] = useState<string>(initialHex);
  const currentHex = isControlled ? (props.value ?? initialHex) : uncontrolledHex;
  const [hexDraft, setHexDraft] = useState<string>(currentHex);
  const [hexFocused, setHexFocused] = useState(false);
  const [draggingChannel, setDraggingChannel] = useState<DragChannel | null>(null);
  const [focusedControl, setFocusedControl] = useState<FocusableControl | null>(null);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const { copied, copy } = useClipboard();
  const supportsEyeDropper = hasEyeDropperSupport();

  const oklch = useMemo<OklchColor>(() => parseColorToOklch(currentHex), [currentHex]);
  const swatches = props.swatches ?? defaultColorSwatches;
  const contrastBackground = props.contrastBackground ?? schemeTokens.canvas;

  const contrastStats = useMemo(() => {
    const guard = new ContrastGuard(config.color.contrast);
    const wcagRatio = guard.computeWcagRatio(currentHex, contrastBackground);
    const apcaLc = guard.computeApcaLc(currentHex, contrastBackground);
    const rating = resolveContrastRating(wcagRatio);
    return { wcagRatio, apcaLc, rating };
  }, [config.color.contrast, currentHex, contrastBackground]);

  const { onChange } = props;

  const commitHex = useCallback(
    (nextHex: string): void => {
      if (isDisabled) {
        return;
      }
      const normalized = nextHex.toLowerCase();
      if (!isControlled) {
        setUncontrolledHex(normalized);
      }
      setHexDraft(normalized);
      haptics.trigger("selection");
      if (onChange !== undefined) {
        onChange(normalized);
      }
    },
    [isDisabled, isControlled, haptics, onChange],
  );

  const commitOklch = useCallback(
    (next: OklchColor): void => {
      const resolved = showAlpha ? next : { ...next, alpha: 1 };
      const hex = oklchToSrgbHex(resolved);
      commitHex(hex);
    },
    [showAlpha, commitHex],
  );

  const handleCopyHex = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    const run = async (): Promise<void> => {
      const ok = await copy(currentHex);
      if (ok) {
        haptics.trigger("success");
      }
    };
    void run();
  }, [isDisabled, copy, currentHex, haptics]);

  const handleEyeDropper = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    const run = async (): Promise<void> => {
      const sampled = await sampleEyeDropperColor();
      if (sampled !== null) {
        const parsed = parseColorToOklch(sampled);
        commitOklch({ ...parsed, alpha: showAlpha ? oklch.alpha : 1 });
      }
    };
    void run();
  }, [isDisabled, showAlpha, oklch.alpha, commitOklch]);

  const handlePlaneKeyDown = useCallback(
    (event: ChannelKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        commitOklch({ ...oklch, c: Math.min(0.4, oklch.c + 0.02) });
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        commitOklch({ ...oklch, c: Math.max(0, oklch.c - 0.02) });
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        commitOklch({ ...oklch, l: Math.min(1, oklch.l + 0.04) });
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        commitOklch({ ...oklch, l: Math.max(0, oklch.l - 0.04) });
      }
    },
    [isDisabled, oklch, commitOklch],
  );

  const handleAlphaKeyDown = useCallback(
    (event: ChannelKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      const currentPercent = Math.round(oklch.alpha * 100);
      const nextPercent = stepChannelValue(event.key, currentPercent, 0, 100, 5);
      if (nextPercent !== null) {
        event.preventDefault();
        commitOklch({ ...oklch, alpha: nextPercent / 100 });
      }
    },
    [isDisabled, oklch, commitOklch],
  );

  const handleHexChange = useCallback(
    (nextText: string): void => {
      setHexDraft(nextText);
      const trimmed = nextText.trim();
      if (isValidHexColor(trimmed)) {
        const parsed = parseColorToOklch(trimmed);
        commitOklch(parsed);
      }
    },
    [commitOklch],
  );

  const handleHueKeyDown = useCallback(
    (event: ChannelKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      const nextHue = stepChannelValue(event.key, Math.round(oklch.h), 0, 360, 5);
      if (nextHue !== null) {
        event.preventDefault();
        commitOklch({ ...oklch, h: nextHue });
      }
    },
    [isDisabled, oklch, commitOklch],
  );

  const handleLightnessKeyDown = useCallback(
    (event: ChannelKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      const currentPercent = Math.round(oklch.l * 100);
      const nextPercent = stepChannelValue(event.key, currentPercent, 0, 100, 2);
      if (nextPercent !== null) {
        event.preventDefault();
        commitOklch({ ...oklch, l: nextPercent / 100 });
      }
    },
    [isDisabled, oklch, commitOklch],
  );

  const handleChromaKeyDown = useCallback(
    (event: ChannelKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      const currentScaled = Math.round(oklch.c * 100);
      const nextScaled = stepChannelValue(event.key, currentScaled, 0, 40, 1);
      if (nextScaled !== null) {
        event.preventDefault();
        commitOklch({ ...oklch, c: nextScaled / 100 });
      }
    },
    [isDisabled, oklch, commitOklch],
  );

  const handleHexFocus = useCallback((): void => {
    setHexFocused(true);
    setHexDraft(currentHex);
  }, [currentHex]);

  const handleHexBlur = useCallback((): void => {
    setHexFocused(false);
    const trimmed = hexDraft.trim();
    if (isValidHexColor(trimmed)) {
      const parsed = parseColorToOklch(trimmed);
      commitOklch(parsed);
    } else {
      setHexDraft(currentHex);
    }
  }, [hexDraft, commitOklch, currentHex]);

  const applyChannelPointer = useCallback(
    (channel: DragChannel, event: ColorPointerEvent): void => {
      if (isDisabled) {
        return;
      }
      if (channel === "plane") {
        const ratios = resolvePlaneRatios(event);
        if (ratios !== null) {
          commitOklch({ ...oklch, c: ratios.x * 0.4, l: 1 - ratios.y });
        }
        return;
      }
      const ratio = resolveHorizontalRatio(event);
      if (ratio === null) {
        return;
      }
      if (channel === "hue") {
        commitOklch({ ...oklch, h: ratio * 360 });
        return;
      }
      if (channel === "lightness") {
        commitOklch({ ...oklch, l: ratio });
        return;
      }
      if (channel === "alpha") {
        commitOklch({ ...oklch, alpha: ratio });
        return;
      }
      commitOklch({ ...oklch, c: ratio * 0.4 });
    },
    [isDisabled, oklch, commitOklch],
  );

  const handleChannelPointerDown = useCallback(
    (channel: DragChannel, event: ColorPointerEvent): void => {
      if (isDisabled) {
        return;
      }
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
      setDraggingChannel(channel);
      applyChannelPointer(channel, event);
    },
    [isDisabled, applyChannelPointer],
  );

  const handleChannelPointerMove = useCallback(
    (channel: DragChannel, event: ColorPointerEvent): void => {
      if (draggingChannel !== channel || isDisabled) {
        return;
      }
      applyChannelPointer(channel, event);
    },
    [draggingChannel, isDisabled, applyChannelPointer],
  );

  const handleChannelPointerEnd = useCallback((event: ColorPointerEvent): void => {
    if (event.pointerId !== undefined) {
      event.currentTarget?.releasePointerCapture?.(event.pointerId);
    }
    setDraggingChannel(null);
  }, []);

  const pureHueHex = useMemo(
    () => oklchToSrgbHex({ l: 0.65, c: 0.25, h: oklch.h, alpha: 1 }),
    [oklch.h],
  );
  const opaqueCurrentHex = useMemo(() => oklchToSrgbHex({ ...oklch, alpha: 1 }), [oklch]);

  const huePercent = Math.max(0, Math.min(100, (oklch.h / 360) * 100));
  const lightnessPercent = Math.max(0, Math.min(100, oklch.l * 100));
  const chromaPercent = Math.max(0, Math.min(100, (oklch.c / 0.4) * 100));
  const alphaPercent = Math.max(0, Math.min(100, oklch.alpha * 100));
  const fontFamily = config.typography.fontFamily.sans.join(", ");
  const monoFontFamily = config.typography.fontFamily.mono.join(", ");
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  let contrastRamp = schemeTokens.ramps.danger;
  if (contrastStats.wcagRatio >= 4.5) {
    contrastRamp = schemeTokens.ramps.success;
  } else if (contrastStats.wcagRatio >= 3) {
    contrastRamp = schemeTokens.ramps.warning;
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
        gap: 12,
        padding: 12,
        width: "100%",
        boxSizing: "border-box",
        opacity: isDisabled ? 0.55 : 1,
        fontFamily,
        ...props.style,
      }}
      testID={props.testId}
      tier="raised"
      tone="neutral"
    >
      <Box
        ariaLabel={props.ariaLabel ?? "Color picker"}
        role="group"
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <Box style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Box
              style={{
                width: 36,
                height: 36,
                borderRadius: tokens.radii.md,
                backgroundImage: showAlpha ? CHECKERBOARD_IMAGE : undefined,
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
            <TextInputPrimitive
              ariaLabel="Hex color value"
              disabled={isDisabled}
              maxLength={showAlpha ? 9 : 7}
              onBlur={handleHexBlur}
              onChangeText={handleHexChange}
              onFocus={handleHexFocus}
              placeholder={showAlpha ? "#3b82f6ff" : "#3b82f6"}
              style={{
                width: showAlpha ? 108 : 96,
                paddingBlock: 6,
                paddingInline: 8,
                borderRadius: tokens.radii.sm,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderSubtle,
                backgroundColor: schemeTokens.canvas,
                color: schemeTokens.foreground,
                fontFamily: monoFontFamily,
                fontSize: tokens.typography.sm.fontSize,
              }}
              testId={props.testId !== undefined ? `${props.testId}-hex-input` : undefined}
              value={hexFocused ? hexDraft : currentHex}
            />
            <PressablePrimitive
              ariaLabel={copied ? "Hex color copied" : "Copy hex color"}
              disabled={isDisabled}
              onBlur={() => {
                setFocusedControl((prev) => (prev === "copy" ? null : prev));
              }}
              onFocus={() => {
                if (shouldShowFocusRing()) {
                  setFocusedControl("copy");
                }
              }}
              onPress={handleCopyHex}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 28,
                height: 28,
                padding: 0,
                borderRadius: tokens.radii.sm,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderSubtle,
                backgroundColor: schemeTokens.canvas,
                color: copied ? schemeTokens.ramps.success.step11 : schemeTokens.foregroundMuted,
                boxShadow: focusedControl === "copy" ? focusRingShadow : undefined,
                outline: "none",
                cursor: isDisabled ? "not-allowed" : "pointer",
              }}
              testId={props.testId !== undefined ? `${props.testId}-copy` : undefined}
              type="button"
            >
              <Box
                ariaHidden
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
                <StructuralIcon name={copied ? "check" : "copy"} size={14} />
              </Box>
            </PressablePrimitive>
            {supportsEyeDropper ? (
              <PressablePrimitive
                ariaLabel="Pick color from screen"
                disabled={isDisabled}
                onBlur={() => {
                  setFocusedControl((prev) => (prev === "eyedropper" ? null : prev));
                }}
                onFocus={() => {
                  if (shouldShowFocusRing()) {
                    setFocusedControl("eyedropper");
                  }
                }}
                onPress={handleEyeDropper}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 28,
                  height: 28,
                  padding: 0,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: schemeTokens.borderSubtle,
                  backgroundColor: schemeTokens.canvas,
                  color: schemeTokens.foregroundMuted,
                  boxShadow: focusedControl === "eyedropper" ? focusRingShadow : undefined,
                  outline: "none",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                }}
                testId={props.testId !== undefined ? `${props.testId}-eyedropper` : undefined}
                type="button"
              >
                <StructuralIcon name="pipette" size={14} />
              </PressablePrimitive>
            ) : null}
          </Box>

          <Box
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingBlock: 4,
              paddingInline: 8,
              borderRadius: tokens.radii.full,
              backgroundColor: contrastRamp.step3,
            }}
            testId={props.testId !== undefined ? `${props.testId}-contrast-badge` : undefined}
          >
            <TextPrimitive
              as="span"
              style={{
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: 600,
                color: contrastRamp.step11,
                whiteSpace: "nowrap",
              }}
            >
              {`${contrastStats.rating} · ${contrastStats.wcagRatio}:1 · Lc ${contrastStats.apcaLc}`}
            </TextPrimitive>
          </Box>
        </Box>

        <Box
          ariaDisabled={isDisabled}
          ariaLabel="Saturation and lightness plane"
          onBlur={() => {
            setFocusedControl((prev) => (prev === "plane" ? null : prev));
          }}
          onFocus={() => {
            if (shouldShowFocusRing()) {
              setFocusedControl("plane");
            }
          }}
          onKeyDown={handlePlaneKeyDown}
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
            backgroundImage: `linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, ${pureHueHex})`,
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: schemeTokens.borderSubtle,
            boxShadow: focusedControl === "plane" ? focusRingShadow : undefined,
            outline: "none",
            touchAction: "none",
            cursor: isDisabled ? "not-allowed" : "pointer",
            overflow: "hidden",
          }}
          tabIndex={isDisabled ? -1 : 0}
          testId={props.testId !== undefined ? `${props.testId}-plane` : undefined}
        >
          <Box
            style={{
              position: "absolute",
              left: `${chromaPercent}%`,
              top: `${100 - lightnessPercent}%`,
              width: 14,
              height: 14,
              transform:
                draggingChannel === "plane" && !reducedMotion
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

        <Box style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Box style={{ display: "flex", flexDirection: "column", gap: 4 }}>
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
                  color: schemeTokens.foreground,
                }}
              >
                {`${Math.round(oklch.h)}°`}
              </TextPrimitive>
            </Box>
            <Box
              ariaDisabled={isDisabled}
              ariaLabel="Hue"
              ariaValueMax={360}
              ariaValueMin={0}
              ariaValueNow={Math.round(oklch.h)}
              onBlur={() => {
                setFocusedControl((prev) => (prev === "hue" ? null : prev));
              }}
              onFocus={() => {
                if (shouldShowFocusRing()) {
                  setFocusedControl("hue");
                }
              }}
              onKeyDown={handleHueKeyDown}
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
                backgroundImage:
                  "linear-gradient(to right, #ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)",
                boxShadow: focusedControl === "hue" ? focusRingShadow : undefined,
                outline: "none",
                touchAction: "none",
                cursor: isDisabled ? "not-allowed" : "pointer",
              }}
              tabIndex={isDisabled ? -1 : 0}
              testId={props.testId !== undefined ? `${props.testId}-hue` : undefined}
            >
              <Box
                style={{
                  position: "absolute",
                  left: `${huePercent}%`,
                  top: "50%",
                  width: 14,
                  height: 14,
                  transform:
                    draggingChannel === "hue" && !reducedMotion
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

          <Box style={{ display: "flex", flexDirection: "column", gap: 4 }}>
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
                  color: schemeTokens.foreground,
                }}
              >
                {`${Math.round(oklch.l * 100)}%`}
              </TextPrimitive>
            </Box>
            <Box
              ariaDisabled={isDisabled}
              ariaLabel="Lightness"
              ariaValueMax={100}
              ariaValueMin={0}
              ariaValueNow={Math.round(oklch.l * 100)}
              onBlur={() => {
                setFocusedControl((prev) => (prev === "lightness" ? null : prev));
              }}
              onFocus={() => {
                if (shouldShowFocusRing()) {
                  setFocusedControl("lightness");
                }
              }}
              onKeyDown={handleLightnessKeyDown}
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
                backgroundImage: "linear-gradient(to right, #000000, #ffffff)",
                boxShadow: focusedControl === "lightness" ? focusRingShadow : undefined,
                outline: "none",
                touchAction: "none",
                cursor: isDisabled ? "not-allowed" : "pointer",
              }}
              tabIndex={isDisabled ? -1 : 0}
              testId={props.testId !== undefined ? `${props.testId}-lightness` : undefined}
            >
              <Box
                style={{
                  position: "absolute",
                  left: `${lightnessPercent}%`,
                  top: "50%",
                  width: 14,
                  height: 14,
                  transform:
                    draggingChannel === "lightness" && !reducedMotion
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

          <Box style={{ display: "flex", flexDirection: "column", gap: 4 }}>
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
                setFocusedControl((prev) => (prev === "chroma" ? null : prev));
              }}
              onFocus={() => {
                if (shouldShowFocusRing()) {
                  setFocusedControl("chroma");
                }
              }}
              onKeyDown={handleChromaKeyDown}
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
                backgroundImage: `linear-gradient(to right, #808080, ${opaqueCurrentHex})`,
                boxShadow: focusedControl === "chroma" ? focusRingShadow : undefined,
                outline: "none",
                touchAction: "none",
                cursor: isDisabled ? "not-allowed" : "pointer",
              }}
              tabIndex={isDisabled ? -1 : 0}
              testId={props.testId !== undefined ? `${props.testId}-chroma` : undefined}
            >
              <Box
                style={{
                  position: "absolute",
                  left: `${chromaPercent}%`,
                  top: "50%",
                  width: 14,
                  height: 14,
                  transform:
                    draggingChannel === "chroma" && !reducedMotion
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
            <Box style={{ display: "flex", flexDirection: "column", gap: 4 }}>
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
                    color: schemeTokens.foreground,
                  }}
                >
                  {`${Math.round(alphaPercent)}%`}
                </TextPrimitive>
              </Box>
              <Box
                ariaDisabled={isDisabled}
                ariaLabel="Alpha"
                ariaValueMax={100}
                ariaValueMin={0}
                ariaValueNow={Math.round(alphaPercent)}
                onBlur={() => {
                  setFocusedControl((prev) => (prev === "alpha" ? null : prev));
                }}
                onFocus={() => {
                  if (shouldShowFocusRing()) {
                    setFocusedControl("alpha");
                  }
                }}
                onKeyDown={handleAlphaKeyDown}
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
                  backgroundImage: `linear-gradient(to right, transparent, ${opaqueCurrentHex}), ${CHECKERBOARD_IMAGE}`,
                  backgroundSize: "100% 100%, 8px 8px",
                  boxShadow: focusedControl === "alpha" ? focusRingShadow : undefined,
                  outline: "none",
                  touchAction: "none",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                }}
                tabIndex={isDisabled ? -1 : 0}
                testId={props.testId !== undefined ? `${props.testId}-alpha` : undefined}
              >
                <Box
                  style={{
                    position: "absolute",
                    left: `${alphaPercent}%`,
                    top: "50%",
                    width: 14,
                    height: 14,
                    transform:
                      draggingChannel === "alpha" && !reducedMotion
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
            style={{ display: "flex", flexDirection: "row", flexWrap: "wrap", gap: 6 }}
            testId={props.testId !== undefined ? `${props.testId}-swatches` : undefined}
          >
            {swatches.map((swatchHex) => {
              const isSelected = swatchHex.toLowerCase() === currentHex.toLowerCase();
              return (
                <PressablePrimitive
                  ariaLabel={`Select color ${swatchHex}`}
                  ariaPressed={isSelected}
                  disabled={isDisabled}
                  key={swatchHex}
                  onPress={() => {
                    commitHex(swatchHex);
                  }}
                  style={{
                    width: 24,
                    height: 24,
                    padding: 0,
                    borderRadius: tokens.radii.sm,
                    backgroundColor: swatchHex,
                    borderWidth: isSelected ? 2 : 1,
                    borderStyle: "solid",
                    borderColor: isSelected ? schemeTokens.focusRing : schemeTokens.borderStrong,
                    boxShadow: isSelected ? `0 0 0 2px ${schemeTokens.focusRing}` : undefined,
                    cursor: isDisabled ? "not-allowed" : "pointer",
                    animation:
                      isSelected && !reducedMotion
                        ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                        : undefined,
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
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
