import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useHaptics } from "@voloux/motion";

import { useVolouxContext } from "../hooks/use-voloux-context.js";
import { SurfaceFrame } from "./surface-frame.web.js";

import type { CSSProperties, PointerEvent, ReactElement } from "react";

import type { InteractiveSurfaceProps } from "../types/interactive-surface-props.js";
import type { SurfaceInteractionState } from "../types/surface-interaction-state.js";

interface MagnetOffset {
  readonly x: number;
  readonly y: number;
}

interface RippleState {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

const ZERO_OFFSET: MagnetOffset = { x: 0, y: 0 };
const MAX_RIPPLES = 3;

let sharedAudioContext: AudioContext | null = null;

function playAudioTick(profile: "subtle" | "tactile"): void {
  if (typeof globalThis.AudioContext !== "function") {
    return;
  }
  try {
    sharedAudioContext ??= new globalThis.AudioContext();
    const ctx = sharedAudioContext;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = profile === "tactile" ? "triangle" : "sine";
    osc.frequency.setValueAtTime(profile === "tactile" ? 520 : 820, now);
    gain.gain.setValueAtTime(profile === "tactile" ? 0.045 : 0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (profile === "tactile" ? 0.024 : 0.016));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  } catch {
    // Ignore autoplay or headless audio restrictions
  }
}

function extractButtonLayoutStyle(extraStyle: InteractiveSurfaceProps["style"]): {
  readonly width: string | number | undefined;
  readonly display: string | undefined;
  readonly hasOverflow: boolean;
} {
  if (extraStyle === undefined) {
    return { width: undefined, display: undefined, hasOverflow: false };
  }
  let width: string | number | undefined;
  let display: string | undefined;
  let hasOverflow = false;
  const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(extraStyle);
  for (const [key, value] of entries) {
    if (key === "width" && (typeof value === "string" || typeof value === "number")) {
      width = value;
    } else if (key === "display" && typeof value === "string") {
      display = value;
    } else if (key === "overflow" && value !== undefined) {
      hasOverflow = true;
    }
  }
  return { width, display, hasOverflow };
}

function deriveInteractionState(
  props: InteractiveSurfaceProps,
  hovered: boolean,
  pressed: boolean,
  focusVisible: boolean,
): SurfaceInteractionState {
  if (props.disabled === true) {
    return "disabled";
  }
  if (props.loading === true) {
    return "loading";
  }
  if (props.invalid === true) {
    return "invalid";
  }
  if (pressed) {
    return "press";
  }
  if (focusVisible) {
    return "focus";
  }
  if (props.selected === true) {
    return "selected";
  }
  if (hovered) {
    return "hover";
  }
  return "rest";
}

export function InteractiveSurface(props: InteractiveSurfaceProps): ReactElement {
  const { config } = useVolouxContext();
  const [hovered, setHovered] = useState<boolean>(false);
  const [pressed, setPressed] = useState<boolean>(false);
  const [focusVisible, setFocusVisible] = useState<boolean>(false);
  const [pointerAngle, setPointerAngle] = useState<number | undefined>(undefined);
  const [magnetOffset, setMagnetOffset] = useState<MagnetOffset>(ZERO_OFFSET);
  const [ripples, setRipples] = useState<readonly RippleState[]>([]);
  const hadPointerDownRef = useRef<boolean>(false);
  const nextRippleIdRef = useRef<number>(0);
  const rippleTimersRef = useRef<Map<number, ReturnType<typeof globalThis.setTimeout>>>(new Map());

  const isDisabled = props.disabled === true || props.loading === true;
  const derivedState = deriveInteractionState(props, hovered, pressed, focusVisible);

  const { onHoverChange, onFocusChange, onPress, ref } = props;
  const { magnetism } = config.interaction.hover;
  const { effect: pressEffect } = config.interaction.press;
  const { visibility: focusVisibility } = config.interaction.focusRing;
  const { audio } = config.interaction;
  const { reducedMotion, durationScale } = config.motion;
  const haptics = useHaptics(config.interaction.haptics);

  const rippleDurationMs = Math.round(450 * Math.max(0.25, durationScale));

  useEffect(
    () => () => {
      for (const timer of rippleTimersRef.current.values()) {
        globalThis.clearTimeout(timer);
      }
      rippleTimersRef.current.clear();
    },
    [],
  );

  const removeRipple = useCallback((id: number): void => {
    const timer = rippleTimersRef.current.get(id);
    if (timer !== undefined) {
      globalThis.clearTimeout(timer);
      rippleTimersRef.current.delete(id);
    }
    setRipples((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handlePointerEnter = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    setHovered(true);
    if (onHoverChange !== undefined) {
      onHoverChange(true);
    }
  }, [isDisabled, onHoverChange]);

  const handlePointerLeave = useCallback((): void => {
    setHovered(false);
    setPressed(false);
    setPointerAngle(undefined);
    setMagnetOffset(ZERO_OFFSET);
    if (onHoverChange !== undefined) {
      onHoverChange(false);
    }
  }, [onHoverChange]);

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      if (isDisabled) {
        return;
      }
      hadPointerDownRef.current = true;
      setPressed(true);
      if (pressEffect === "ripple" && reducedMotion !== "instant") {
        const rect = event.currentTarget.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height, 40);
        const x = rect.width > 0 ? event.clientX - rect.left : size / 2;
        const y = rect.height > 0 ? event.clientY - rect.top : size / 2;
        nextRippleIdRef.current += 1;
        const id = nextRippleIdRef.current;
        setRipples((prev) => {
          const next = [...prev, { id, x, y, size }];
          if (next.length > MAX_RIPPLES) {
            const evicted = next.slice(0, next.length - MAX_RIPPLES);
            for (const item of evicted) {
              const oldTimer = rippleTimersRef.current.get(item.id);
              if (oldTimer !== undefined) {
                globalThis.clearTimeout(oldTimer);
                rippleTimersRef.current.delete(item.id);
              }
            }
            return next.slice(next.length - MAX_RIPPLES);
          }
          return next;
        });
        const timer = globalThis.setTimeout(() => {
          rippleTimersRef.current.delete(id);
          setRipples((prev) => prev.filter((item) => item.id !== id));
        }, rippleDurationMs);
        rippleTimersRef.current.set(id, timer);
      }
      if (audio.enabled && audio.profile !== "none") {
        playAudioTick(audio.profile);
      }
      haptics.trigger("impactLight");
    },
    [
      isDisabled,
      pressEffect,
      reducedMotion,
      rippleDurationMs,
      audio.enabled,
      audio.profile,
      haptics,
    ],
  );

  const handlePointerUp = useCallback((): void => {
    setPressed(false);
  }, []);

  const handleKeyDown = useCallback((): void => {
    hadPointerDownRef.current = false;
  }, []);

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      if (isDisabled) {
        return;
      }
      const needsAngle = config.surface.refraction.lightAngle === "pointer-reactive";
      const needsMagnet = magnetism > 0 && reducedMotion !== "instant";
      if (!needsAngle && !needsMagnet) {
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      if (needsAngle) {
        const rawDeg = (Math.atan2(event.clientY - cy, event.clientX - cx) * 180) / Math.PI;
        setPointerAngle(Math.round((((rawDeg + 90) % 360) + 360) % 360));
      }
      if (needsMagnet) {
        const nx = Math.max(-1, Math.min(1, (event.clientX - cx) / (rect.width / 2)));
        const ny = Math.max(-1, Math.min(1, (event.clientY - cy) / (rect.height / 2)));
        const maxShift = magnetism * 6;
        setMagnetOffset({
          x: Number((nx * maxShift).toFixed(2)),
          y: Number((ny * maxShift).toFixed(2)),
        });
      }
    },
    [isDisabled, config.surface.refraction.lightAngle, magnetism, reducedMotion],
  );

  const handleFocus = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    const shouldShowRing = focusVisibility === "always" || !hadPointerDownRef.current;
    hadPointerDownRef.current = false;
    setFocusVisible(shouldShowRing);
    if (onFocusChange !== undefined) {
      onFocusChange(true);
    }
  }, [isDisabled, focusVisibility, onFocusChange]);

  const handleBlur = useCallback((): void => {
    hadPointerDownRef.current = false;
    setFocusVisible(false);
    setPressed(false);
    setMagnetOffset(ZERO_OFFSET);
    if (onFocusChange !== undefined) {
      onFocusChange(false);
    }
  }, [onFocusChange]);

  const handleClick = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    if (onPress !== undefined) {
      onPress();
    }
  }, [isDisabled, onPress]);

  const assignRef = useCallback(
    (node: HTMLButtonElement | null): void => {
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const layout = useMemo(() => extractButtonLayoutStyle(props.style), [props.style]);

  const buttonResetStyle = useMemo<CSSProperties>(() => {
    const hasMagnet = magnetOffset.x !== 0 || magnetOffset.y !== 0;
    const style: CSSProperties = {
      all: "unset",
      display: layout.display ?? "inline-flex",
      boxSizing: "border-box",
      cursor: isDisabled ? "not-allowed" : "pointer",
    };
    if (layout.width !== undefined) {
      style.width = layout.width;
    }
    if (hasMagnet) {
      style.transform = `translate3d(${magnetOffset.x}px, ${magnetOffset.y}px, 0)`;
    }
    if (magnetism > 0 && reducedMotion !== "instant" && durationScale > 0) {
      style.transition = hovered
        ? "transform 40ms linear"
        : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    }
    return style;
  }, [
    layout.display,
    layout.width,
    isDisabled,
    magnetOffset.x,
    magnetOffset.y,
    magnetism,
    reducedMotion,
    durationScale,
    hovered,
  ]);

  const frameStyle = useMemo<CSSProperties | Record<string, unknown> | undefined>(() => {
    if (pressEffect !== "ripple" || layout.hasOverflow) {
      return props.style;
    }
    if (props.style === undefined) {
      return { overflow: "hidden" };
    }
    return { ...props.style, overflow: "hidden" };
  }, [pressEffect, layout.hasOverflow, props.style]);

  const explicitRole =
    props.accessibilityRole !== undefined && props.accessibilityRole !== "button"
      ? props.accessibilityRole
      : undefined;

  return (
    <button
      ref={assignRef}
      aria-busy={props.loading === true ? true : undefined}
      aria-disabled={isDisabled ? true : undefined}
      aria-invalid={props.invalid === true ? true : undefined}
      aria-label={props.accessibilityLabel}
      aria-pressed={props.selected}
      className={props.className}
      data-testid={props.testID}
      data-vx-interactive="true"
      data-vx-state={derivedState}
      disabled={isDisabled}
      id={props.id}
      onBlur={handleBlur}
      onClick={handleClick}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      onPointerCancel={handlePointerUp}
      onPointerDown={handlePointerDown}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      role={explicitRole}
      style={buttonResetStyle}
      type="button"
    >
      <SurfaceFrame
        emphasis={props.emphasis}
        padding={props.padding}
        pointerAngle={pointerAngle}
        radius={props.radius}
        state={derivedState}
        style={frameStyle}
        tier={props.tier}
        tone={props.tone}
      >
        {ripples.map((item) => (
          <span
            key={item.id}
            aria-hidden="true"
            data-vx-ripple="true"
            onAnimationEnd={() => {
              removeRipple(item.id);
            }}
            style={{
              position: "absolute",
              left: item.x - item.size / 2,
              top: item.y - item.size / 2,
              width: item.size,
              height: item.size,
              borderRadius: "50%",
              backgroundColor: "currentColor",
              pointerEvents: "none",
              animation: `vx-ripple ${rippleDurationMs}ms ease-out forwards`,
            }}
          />
        ))}
        {props.children}
      </SurfaceFrame>
    </button>
  );
}
