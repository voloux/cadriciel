import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getSharedAudioContext, useHaptics } from "@voloux/ui/motion";

import { useVolouxContext } from "../hooks/use-voloux-context.js";
import { SurfaceFrame } from "./surface-frame.web.js";

import type { CSSProperties, KeyboardEvent, PointerEvent, ReactElement } from "react";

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

interface PendingPointerMove {
  readonly magnet: MagnetOffset;
}

const ZERO_OFFSET: MagnetOffset = { x: 0, y: 0 };
const MAX_RIPPLES = 3;

const HOISTED_LAYOUT_KEYS: ReadonlySet<string> = new Set([
  "width",
  "flex",
  "flexGrow",
  "flexShrink",
  "alignSelf",
]);

async function resumeAudioContext(ctx: AudioContext): Promise<void> {
  try {
    await ctx.resume();
  } catch {
    // Autoplay policy can still refuse; the tick is simply skipped.
  }
}

function playAudioTick(profile: "subtle" | "tactile"): void {
  // One AudioContext for the whole page, shared with useTactileAudio (browsers cap live contexts).
  const ctx = getSharedAudioContext();
  if (ctx === null) {
    return;
  }
  try {
    if (ctx.state === "suspended") {
      // A context created before the first user gesture stays suspended until resumed.
      void resumeAudioContext(ctx);
    }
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

interface SplitWebStyles {
  readonly buttonLayout: Record<string, unknown>;
  readonly display: string | undefined;
  readonly hasWidth: boolean;
  readonly hasOverflow: boolean;
  readonly strippedFrameStyle: Record<string, unknown> | undefined;
}

function splitButtonLayoutStyle(extraStyle: InteractiveSurfaceProps["style"]): SplitWebStyles {
  if (extraStyle === undefined) {
    return {
      buttonLayout: {},
      display: undefined,
      hasWidth: false,
      hasOverflow: false,
      strippedFrameStyle: undefined,
    };
  }
  const buttonLayout: Record<string, unknown> = {};
  const frame: Record<string, unknown> = {};
  let display: string | undefined;
  let hasWidth = false;
  let hasOverflow = false;
  let hasFrame = false;

  const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(extraStyle);
  for (const [key, value] of entries) {
    if (value === undefined) {
      continue;
    }
    if (HOISTED_LAYOUT_KEYS.has(key)) {
      buttonLayout[key] = value;
      if (key === "width") {
        hasWidth = true;
      }
    } else {
      if (key === "display" && typeof value === "string") {
        display = value;
      } else if (key === "overflow") {
        hasOverflow = true;
      }
      frame[key] = value;
      hasFrame = true;
    }
  }
  return {
    buttonLayout,
    display,
    hasWidth,
    hasOverflow,
    strippedFrameStyle: hasFrame ? frame : undefined,
  };
}

function deriveInteractionState(
  props: InteractiveSurfaceProps,
  hovered: boolean,
  pressed: boolean,
): SurfaceInteractionState {
  if (props.disabled === true) {
    return "disabled";
  }
  if (props.loading === true) {
    return "loading";
  }
  if (pressed) {
    return "press";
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
  const [magnetOffset, setMagnetOffset] = useState<MagnetOffset>(ZERO_OFFSET);
  const [ripples, setRipples] = useState<readonly RippleState[]>([]);
  const hadPointerDownRef = useRef<boolean>(false);
  const nextRippleIdRef = useRef<number>(0);
  const rippleTimersRef = useRef<Map<number, ReturnType<typeof globalThis.setTimeout>>>(new Map());
  const moveRafRef = useRef<number | null>(null);
  const pendingMoveRef = useRef<PendingPointerMove | null>(null);

  // `loading` blocks activation but must not natively disable the control: a native `disabled`
  // button drops keyboard focus the moment it starts loading and disappears from the tab order.
  const isNativelyDisabled = props.disabled === true;
  const isDisabled = isNativelyDisabled || props.loading === true;
  const derivedState = deriveInteractionState(props, hovered, pressed);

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
      if (moveRafRef.current !== null && typeof globalThis.cancelAnimationFrame === "function") {
        globalThis.cancelAnimationFrame(moveRafRef.current);
        moveRafRef.current = null;
      }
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

  const flushPendingMove = useCallback((): void => {
    const pending = pendingMoveRef.current;
    pendingMoveRef.current = null;
    if (pending === null) {
      return;
    }
    setMagnetOffset(pending.magnet);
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
    hadPointerDownRef.current = false;
    if (moveRafRef.current !== null && typeof globalThis.cancelAnimationFrame === "function") {
      globalThis.cancelAnimationFrame(moveRafRef.current);
      moveRafRef.current = null;
    }
    pendingMoveRef.current = null;
    setHovered(false);
    setPressed(false);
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
      if (audio !== "none") {
        playAudioTick(audio);
      }
      haptics.trigger("impactLight");
    },
    [isDisabled, pressEffect, reducedMotion, rippleDurationMs, audio, haptics],
  );

  const handlePointerUp = useCallback((): void => {
    hadPointerDownRef.current = false;
    setPressed(false);
  }, []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>): void => {
      hadPointerDownRef.current = false;
      if (!isDisabled && (event.key === " " || event.key === "Enter")) {
        setPressed(true);
      }
    },
    [isDisabled],
  );

  const handleKeyUp = useCallback((event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === " " || event.key === "Enter") {
      setPressed(false);
    }
  }, []);

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      if (isDisabled) {
        return;
      }
      const needsMagnet = magnetism > 0 && reducedMotion !== "instant";
      if (!needsMagnet) {
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = Math.max(-1, Math.min(1, (event.clientX - cx) / (rect.width / 2)));
      const ny = Math.max(-1, Math.min(1, (event.clientY - cy) / (rect.height / 2)));
      const maxShift = magnetism * 6;
      const nextMagnet: MagnetOffset = {
        x: Number((nx * maxShift).toFixed(2)),
        y: Number((ny * maxShift).toFixed(2)),
      };
      pendingMoveRef.current = { magnet: nextMagnet };
      if (moveRafRef.current === null) {
        if (typeof globalThis.requestAnimationFrame === "function") {
          moveRafRef.current = globalThis.requestAnimationFrame(() => {
            moveRafRef.current = null;
            flushPendingMove();
          });
        } else {
          flushPendingMove();
        }
      }
    },
    [isDisabled, magnetism, reducedMotion, flushPendingMove],
  );

  const handleFocus = useCallback((): void => {
    if (isNativelyDisabled) {
      return;
    }
    const shouldShowRing = focusVisibility === "always" || !hadPointerDownRef.current;
    hadPointerDownRef.current = false;
    setFocusVisible(shouldShowRing);
    if (onFocusChange !== undefined) {
      onFocusChange(true);
    }
  }, [isNativelyDisabled, focusVisibility, onFocusChange]);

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

  const layout = useMemo(() => splitButtonLayoutStyle(props.style), [props.style]);

  const buttonResetStyle = useMemo<CSSProperties>(() => {
    const hasMagnet = magnetOffset.x !== 0 || magnetOffset.y !== 0;
    let cursor: CSSProperties["cursor"] = "pointer";
    if (isNativelyDisabled) {
      cursor = "not-allowed";
    } else if (props.loading === true) {
      cursor = "progress";
    }
    const style: CSSProperties = {
      all: "unset",
      display: layout.display ?? "inline-flex",
      boxSizing: "border-box",
      cursor,
    };
    Object.assign(style, layout.buttonLayout);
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
    layout.buttonLayout,
    isNativelyDisabled,
    props.loading,
    magnetOffset.x,
    magnetOffset.y,
    magnetism,
    reducedMotion,
    durationScale,
    hovered,
  ]);

  const frameStyle = useMemo<CSSProperties | Record<string, unknown> | undefined>(() => {
    const needsOverflow = pressEffect === "ripple" && !layout.hasOverflow;
    const needsFillWidth = layout.hasWidth;
    if (!needsOverflow && !needsFillWidth) {
      return layout.strippedFrameStyle;
    }
    const base: Record<string, unknown> =
      layout.strippedFrameStyle !== undefined ? { ...layout.strippedFrameStyle } : {};
    if (needsFillWidth) {
      base.width = "100%";
    }
    if (needsOverflow) {
      base.overflow = "hidden";
    }
    return base;
  }, [pressEffect, layout.hasOverflow, layout.hasWidth, layout.strippedFrameStyle]);

  const role = props.accessibilityRole ?? "button";
  const explicitRole = role !== "button" ? role : undefined;
  const ariaSelected = role === "tab" ? props.selected : undefined;
  const ariaChecked =
    role === "checkbox" || role === "switch" || role === "radio" ? props.selected : undefined;
  const ariaPressed = role === "button" ? props.selected : undefined;

  return (
    <button
      ref={assignRef}
      aria-busy={props.loading === true ? true : undefined}
      aria-checked={ariaChecked}
      aria-disabled={isDisabled ? true : undefined}
      aria-invalid={props.invalid === true ? true : undefined}
      aria-label={props.accessibilityLabel}
      aria-pressed={ariaPressed}
      aria-selected={ariaSelected}
      className={props.className}
      data-testid={props.testID}
      data-vx-interactive="true"
      data-vx-state={derivedState}
      disabled={isNativelyDisabled}
      id={props.id}
      onBlur={handleBlur}
      onClick={handleClick}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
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
        focused={focusVisible}
        invalid={props.invalid}
        padding={props.padding}
        radius={props.radius}
        selected={props.selected}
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
