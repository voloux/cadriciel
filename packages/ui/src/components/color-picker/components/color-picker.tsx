import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { createRovingFocusController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  PressablePrimitive,
  Icon,
  TextInputPrimitive,
  TextPrimitive,
  useClipboard,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { ContrastGuard, oklchToSrgbHex, parseColorToOklch } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { defaultColorSwatches } from "../constants/default-color-swatches.js";
import { isValidHexColor } from "../utils/is-valid-hex-color.js";

import type { ReactElement } from "react";

import type { OklchColor } from "@voloux/ui/tokens";

import type { ColorPickerProps } from "../types/color-picker-props.js";

interface ChannelKeyEvent {
  readonly key: string;
  readonly shiftKey?: boolean | undefined;
  readonly preventDefault: () => void;
}

type SwatchRovingKey = "ArrowRight" | "ArrowLeft" | "ArrowUp" | "ArrowDown" | "Home" | "End";

function isSwatchRovingKey(key: string): key is SwatchRovingKey {
  return (
    key === "ArrowRight" ||
    key === "ArrowLeft" ||
    key === "ArrowUp" ||
    key === "ArrowDown" ||
    key === "Home" ||
    key === "End"
  );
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

interface HsvColor {
  readonly h: number;
  readonly s: number;
  readonly v: number;
}

function parseHexToHsv(hex: string): HsvColor {
  const clean = hex.trim().replace(/^#/, "");
  let r = 0;
  let g = 0;
  let b = 0;
  if (clean.length === 3 || clean.length === 4) {
    r = Number.parseInt((clean[0] ?? "0").repeat(2), 16) / 255;
    g = Number.parseInt((clean[1] ?? "0").repeat(2), 16) / 255;
    b = Number.parseInt((clean[2] ?? "0").repeat(2), 16) / 255;
  } else if (clean.length >= 6) {
    r = Number.parseInt(clean.slice(0, 2), 16) / 255;
    g = Number.parseInt(clean.slice(2, 4), 16) / 255;
    b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  }
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta > 0) {
    if (max === r) {
      h = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
      h = 60 * ((b - r) / delta + 2);
    } else {
      h = 60 * ((r - g) / delta + 4);
    }
  }
  if (h < 0) {
    h += 360;
  }
  const s = max === 0 ? 0 : delta / max;
  return { h, s, v: max };
}

function channelToHexByte(value: number): string {
  const clamped = Math.max(0, Math.min(255, Math.round(value * 255)));
  return clamped.toString(16).padStart(2, "0");
}

function hsvToHex(h: number, s: number, v: number, alpha?: number): string {
  const normalizedH = ((h % 360) + 360) % 360;
  const clampedS = Math.max(0, Math.min(1, s));
  const clampedV = Math.max(0, Math.min(1, v));
  const c = clampedV * clampedS;
  const x = c * (1 - Math.abs(((normalizedH / 60) % 2) - 1));
  const m = clampedV - c;
  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;
  if (normalizedH < 60) {
    rPrime = c;
    gPrime = x;
  } else if (normalizedH < 120) {
    rPrime = x;
    gPrime = c;
  } else if (normalizedH < 180) {
    gPrime = c;
    bPrime = x;
  } else if (normalizedH < 240) {
    gPrime = x;
    bPrime = c;
  } else if (normalizedH < 300) {
    rPrime = x;
    bPrime = c;
  } else {
    rPrime = c;
    bPrime = x;
  }
  const baseHex = `#${channelToHexByte(rPrime + m)}${channelToHexByte(gPrime + m)}${channelToHexByte(bPrime + m)}`;
  if (alpha !== undefined && alpha < 1) {
    return `${baseHex}${channelToHexByte(alpha)}`;
  }
  return baseHex;
}

function subscribeNoop(): () => void {
  return () => {};
}

function getServerEyeDropperSupport(): boolean {
  return false;
}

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
  const tactile = useTactileFeedback();

  const isDisabled = props.disabled === true;
  const showAlpha = props.showAlpha === true;
  const isControlled = props.value !== undefined;
  const initialHex = props.defaultValue ?? schemeTokens.ramps.brand.step9;

  const [uncontrolledHex, setUncontrolledHex] = useState<string>(initialHex);
  const currentHex = isControlled ? (props.value ?? initialHex) : uncontrolledHex;
  const [hexDraft, setHexDraft] = useState<string>(currentHex);
  const [hexFocused, setHexFocused] = useState(false);
  const [hexFocusVisible, setHexFocusVisible] = useState(false);
  const [draggingChannel, setDraggingChannel] = useState<DragChannel | null>(null);
  const [focusedControl, setFocusedControl] = useState<FocusableControl | null>(null);
  const [focusedSwatchIndex, setFocusedSwatchIndex] = useState<number | null>(null);
  const swatchRefs = useRef<unknown[]>([]);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const { copied, copy } = useClipboard();
  // The server has no EyeDropper: hydrate with "unsupported" and switch after hydration, so the
  // hydrated markup matches the server markup in browsers that do support it.
  const supportsEyeDropper = useSyncExternalStore(
    subscribeNoop,
    hasEyeDropperSupport,
    getServerEyeDropperSupport,
  );
  const committedHexDraftRef = useRef<string | null>(null);

  const oklch = useMemo<OklchColor>(() => parseColorToOklch(currentHex), [currentHex]);
  const hsv = useMemo<HsvColor>(() => parseHexToHsv(currentHex), [currentHex]);
  const planeHue = hsv.s > 0.001 && hsv.v > 0.001 ? hsv.h : oklch.h;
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
      tactile.trigger("selection");
      if (onChange !== undefined) {
        onChange(normalized);
      }
    },
    [isDisabled, isControlled, tactile, onChange],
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
        tactile.trigger("success");
      }
    };
    void run();
  }, [isDisabled, copy, currentHex, tactile]);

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
      const alphaChannel = showAlpha ? oklch.alpha : undefined;
      const stepDelta = event.shiftKey === true ? 0.01 : 0.04;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        commitHex(hsvToHex(planeHue, Math.min(1, hsv.s + stepDelta), hsv.v, alphaChannel));
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        commitHex(hsvToHex(planeHue, Math.max(0, hsv.s - stepDelta), hsv.v, alphaChannel));
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        commitHex(hsvToHex(planeHue, hsv.s, Math.min(1, hsv.v + stepDelta), alphaChannel));
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        commitHex(hsvToHex(planeHue, hsv.s, Math.max(0, hsv.v - stepDelta), alphaChannel));
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        commitHex(hsvToHex(planeHue, 0, 0, alphaChannel));
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        commitHex(hsvToHex(planeHue, 1, 1, alphaChannel));
      }
    },
    [isDisabled, showAlpha, oklch.alpha, planeHue, hsv.s, hsv.v, commitHex],
  );

  const handleAlphaKeyDown = useCallback(
    (event: ChannelKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      const currentPercent = Math.round(oklch.alpha * 100);
      const stepSize = event.shiftKey === true ? 1 : 5;
      const nextPercent = stepChannelValue(event.key, currentPercent, 0, 100, stepSize);
      if (nextPercent !== null) {
        event.preventDefault();
        commitOklch({ ...oklch, alpha: nextPercent / 100 });
      }
    },
    [isDisabled, oklch, commitOklch],
  );

  const handleHexChange = useCallback(
    (nextText: string): void => {
      const trimmed = nextText.trim();
      // Short forms (#abc / #abcd) are prefixes of the long forms and only commit on blur:
      // committing them here rewrote the field to the expanded value while the user was typing.
      const digitCount = trimmed.length - 1;
      if ((digitCount === 6 || digitCount === 8) && isValidHexColor(trimmed)) {
        committedHexDraftRef.current = trimmed;
        commitOklch(parseColorToOklch(trimmed));
      }
      // After the commit, so the field keeps exactly what was typed (commitHex normalizes it).
      setHexDraft(nextText);
    },
    [commitOklch],
  );

  const handleHueKeyDown = useCallback(
    (event: ChannelKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      const stepSize = event.shiftKey === true ? 1 : 5;
      const nextHue = stepChannelValue(event.key, Math.round(oklch.h), 0, 360, stepSize);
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
      const stepSize = event.shiftKey === true ? 1 : 2;
      const nextPercent = stepChannelValue(event.key, currentPercent, 0, 100, stepSize);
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
      const currentScaled = Number((oklch.c * 100).toFixed(2));
      const stepSize = event.shiftKey === true ? 0.25 : 1;
      const nextScaled = stepChannelValue(event.key, currentScaled, 0, 40, stepSize);
      if (nextScaled !== null) {
        event.preventDefault();
        commitOklch({ ...oklch, c: nextScaled / 100 });
      }
    },
    [isDisabled, oklch, commitOklch],
  );

  const handleSwatchKeyDown = useCallback(
    (currentIndex: number, event: ChannelKeyEvent): void => {
      if (isDisabled || swatches.length === 0 || !isSwatchRovingKey(event.key)) {
        return;
      }
      const controller = createRovingFocusController({
        count: swatches.length,
        orientation: "grid",
        wrap: true,
        initialIndex: currentIndex,
      });
      const nextIndex = controller.move(event.key);
      if (nextIndex >= 0 && nextIndex !== currentIndex) {
        event.preventDefault();
        setFocusedSwatchIndex(nextIndex);
        focusDomElement(swatchRefs.current[nextIndex]);
      }
    },
    [isDisabled, swatches.length],
  );

  const handleHexFocus = useCallback((): void => {
    setHexFocused(true);
    setHexFocusVisible(shouldShowFocusRing());
    setHexDraft(currentHex);
    committedHexDraftRef.current = null;
  }, [currentHex, shouldShowFocusRing]);

  const handleHexBlur = useCallback((): void => {
    setHexFocused(false);
    setHexFocusVisible(false);
    const trimmed = hexDraft.trim();
    // Only commit text the user actually changed and that was not committed while typing;
    // otherwise merely tabbing through the field fired onChange.
    const isUnchanged =
      trimmed.toLowerCase() === currentHex.toLowerCase() ||
      trimmed === committedHexDraftRef.current;
    if (!isUnchanged && isValidHexColor(trimmed)) {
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
          const alphaChannel = showAlpha ? oklch.alpha : undefined;
          commitHex(hsvToHex(planeHue, ratios.x, 1 - ratios.y, alphaChannel));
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
    [isDisabled, showAlpha, oklch, planeHue, commitHex, commitOklch],
  );

  const handleChannelPointerDown = useCallback(
    (channel: DragChannel, event: ColorPointerEvent): void => {
      if (isDisabled) {
        return;
      }
      safeSetPointerCapture(event.currentTarget, event.pointerId);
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
    safeReleasePointerCapture(event.currentTarget, event.pointerId);
    setDraggingChannel(null);
  }, []);

  const pureHueHex = useMemo(() => hsvToHex(planeHue, 1, 1), [planeHue]);
  const opaqueCurrentHex = useMemo(() => oklchToSrgbHex({ ...oklch, alpha: 1 }), [oklch]);

  const planeXPercent = Math.max(0, Math.min(100, hsv.s * 100));
  const planeYPercent = Math.max(0, Math.min(100, (1 - hsv.v) * 100));
  const huePercent = Math.max(0, Math.min(100, (oklch.h / 360) * 100));
  const lightnessPercent = Math.max(0, Math.min(100, oklch.l * 100));
  const chromaPercent = Math.max(0, Math.min(100, (oklch.c / 0.4) * 100));
  const alphaPercent = Math.max(0, Math.min(100, oklch.alpha * 100));
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const monoFontFamily = config.typography.fontFamily.mono.join(", ");
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  let contrastRamp = schemeTokens.ramps.danger;
  if (contrastStats.wcagRatio >= 4.5) {
    contrastRamp = schemeTokens.ramps.success;
  } else if (contrastStats.wcagRatio >= 3) {
    contrastRamp = schemeTokens.ramps.warning;
  }

  let hexInputState: "disabled" | "focus" | "rest" = "rest";
  if (isDisabled) {
    hexInputState = "disabled";
  } else if (hexFocused) {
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
            <SurfaceFrame
              emphasis={config.defaults.input.emphasis}
              focused={hexFocusVisible}
              radius={tokens.radii.sm}
              state={hexInputState}
              style={{
                display: "inline-flex",
                alignItems: "center",
                width: showAlpha ? 108 : 96,
                boxSizing: "border-box",
              }}
              tier="recessed"
              tone="neutral"
            >
              <TextInputPrimitive
                ariaLabel="Hex color value"
                disabled={isDisabled}
                maxLength={showAlpha ? 9 : 7}
                onBlur={handleHexBlur}
                onChangeText={handleHexChange}
                onFocus={handleHexFocus}
                placeholder={showAlpha ? "#3b82f6ff" : "#3b82f6"}
                style={{
                  width: "100%",
                  paddingBlock: 6,
                  paddingInline: 8,
                  borderWidth: 0,
                  outline: "none",
                  backgroundColor: "transparent",
                  color: schemeTokens.foreground,
                  fontFamily: monoFontFamily,
                  fontSize: tokens.typography.sm.fontSize,
                }}
                testId={props.testId !== undefined ? `${props.testId}-hex-input` : undefined}
                value={hexFocused ? hexDraft : currentHex}
              />
            </SurfaceFrame>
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
                <Icon name={copied ? "check-lg" : "copy"} size={14} />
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
                <Icon name="eyedropper" size={14} />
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
                fontWeight: resolveFontWeight(config.typography.weights.semibold),
                fontVariantNumeric: "tabular-nums",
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
          ariaValueMax={100}
          ariaValueMin={0}
          ariaValueNow={Math.round(lightnessPercent)}
          ariaValueText={`Lightness ${Math.round(lightnessPercent)}%, Chroma ${oklch.c.toFixed(2)}`}
          onBlur={() => {
            setFocusedControl((prev) => (prev === "plane" ? null : prev));
          }}
          onFocus={() => {
            if (shouldShowFocusRing()) {
              setFocusedControl("plane");
            }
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
            boxShadow: focusedControl === "plane" ? focusRingShadow : undefined,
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
              left: `${planeXPercent}%`,
              top: `${planeYPercent}%`,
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
                  fontVariantNumeric: "tabular-nums",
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
                  fontVariantNumeric: "tabular-nums",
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
                setFocusedControl((prev) => (prev === "chroma" ? null : prev));
              }}
              onFocus={() => {
                if (shouldShowFocusRing()) {
                  setFocusedControl("chroma");
                }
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
                    fontVariantNumeric: "tabular-nums",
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
            ariaLabel="Color swatches"
            role="group"
            style={{ display: "flex", flexDirection: "row", flexWrap: "wrap", gap: 6 }}
            testId={props.testId !== undefined ? `${props.testId}-swatches` : undefined}
          >
            {swatches.map((swatchHex, swatchIdx) => {
              const isSelected = swatchHex.toLowerCase() === currentHex.toLowerCase();
              const selectedSwatchIndex = swatches.findIndex(
                (hex) => hex.toLowerCase() === currentHex.toLowerCase(),
              );
              const activeTabIndex = focusedSwatchIndex ?? Math.max(selectedSwatchIndex, 0);
              const isTabTarget = swatchIdx === activeTabIndex;
              const swatchTabIndex = !isDisabled && isTabTarget ? 0 : -1;
              return (
                <PressablePrimitive
                  ariaLabel={`Select color ${swatchHex}`}
                  ariaPressed={isSelected}
                  disabled={isDisabled}
                  key={swatchHex}
                  onBlur={() => {
                    setFocusedSwatchIndex((prev) => (prev === swatchIdx ? null : prev));
                  }}
                  onFocus={() => {
                    setFocusedSwatchIndex(swatchIdx);
                  }}
                  onKeyDown={(event) => {
                    handleSwatchKeyDown(swatchIdx, event);
                  }}
                  onPress={() => {
                    commitHex(swatchHex);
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
