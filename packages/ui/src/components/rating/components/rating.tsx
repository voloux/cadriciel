import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";

import type { ReactElement } from "react";

import type { RatingProps } from "../types/rating-props.js";

interface RatingKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

interface RatingPointerEvent {
  readonly clientX: number;
  readonly currentTarget?:
    | { readonly getBoundingClientRect?: () => { readonly left: number; readonly width: number } }
    | undefined;
}

function resolvePointerStarValue(
  event: RatingPointerEvent,
  starNumber: number,
  allowHalf: boolean,
  isRtl: boolean,
): number {
  if (!allowHalf) {
    return starNumber;
  }
  const rect = event.currentTarget?.getBoundingClientRect?.();
  if (rect === undefined || rect.width <= 0) {
    return starNumber;
  }
  const ratio = (event.clientX - rect.left) / rect.width;
  const isFirstHalf = isRtl ? ratio >= 0.5 : ratio < 0.5;
  return isFirstHalf ? starNumber - 0.5 : starNumber;
}

function resolveFillState(
  currentValue: number,
  starNumber: number,
  allowHalf: boolean,
): "full" | "half" | "empty" {
  if (currentValue >= starNumber) {
    return "full";
  }
  if (allowHalf && currentValue >= starNumber - 0.5) {
    return "half";
  }
  return "empty";
}

function clampRating(raw: number, max: number, step: number): number {
  const clamped = Math.max(0, Math.min(max, raw));
  const steps = Math.round(clamped / step);
  return Math.max(0, Math.min(max, steps * step));
}

function renderStarIcon(
  fillState: "full" | "half" | "empty",
  iconSize: number,
  activeColor: string,
  emptyColor: string,
): ReactElement {
  if (fillState === "full") {
    return <Icon color={activeColor} name="star-fill" size={iconSize} />;
  }
  if (fillState === "half") {
    return <Icon color={activeColor} mirrorInRtl name="star-half" size={iconSize} />;
  }
  return <Icon color={emptyColor} name="star" size={iconSize} />;
}

export function Rating(props: RatingProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const isRtl = config.layout.direction === "rtl";

  const max = props.max !== undefined && props.max > 0 ? Math.floor(props.max) : 5;
  const allowHalf = props.allowHalf === true;
  const step = allowHalf ? 0.5 : 1;
  const isReadOnly = props.readOnly === true;
  const isDisabled = props.disabled === true;
  const isInteractive = !isReadOnly && !isDisabled;
  const isControlled = props.value !== undefined;
  const iconSize = props.size ?? 20;
  const tone = props.tone ?? "warning";

  const [uncontrolledValue, setUncontrolledValue] = useState<number>(
    clampRating(props.defaultValue ?? 0, max, step),
  );
  const currentValue = clampRating(
    isControlled ? (props.value ?? 0) : uncontrolledValue,
    max,
    step,
  );
  const [focused, setFocused] = useState(false);
  const [hoverValue, setHoverValue] = useState<number | null>(null);
  const [committedStar, setCommittedStar] = useState<number | null>(null);
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerTargetValueRef = useRef<number | null>(null);
  const suppressNextStarPressRef = useRef(false);
  const scrubSessionRef = useRef<{
    readonly pointerId: number;
    readonly startX: number;
    activated: boolean;
    lastValue: number;
  } | null>(null);
  const scrubEnabled = isInteractive && config.interaction.scrubbing.enabled;

  useEffect(
    () => () => {
      if (commitTimerRef.current !== null) {
        clearTimeout(commitTimerRef.current);
      }
    },
    [],
  );

  const { onChange, renderIcon } = props;

  const commitValue = useCallback(
    (nextRaw: number): void => {
      if (!isInteractive) {
        return;
      }
      const next = clampRating(nextRaw, max, step);
      if (next === currentValue) {
        return;
      }
      if (!isControlled) {
        setUncontrolledValue(next);
      }
      tactile.trigger("selection");
      if (onChange !== undefined) {
        onChange(next);
      }
    },
    [isInteractive, max, step, currentValue, isControlled, tactile, onChange],
  );

  const resolveScrubValueFromRoot = useCallback(
    (event: RatingPointerEvent): number | null => {
      const rect = event.currentTarget?.getBoundingClientRect?.();
      if (rect === undefined || rect.width <= 0) {
        return null;
      }
      const rawRatio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      const ratio = isRtl ? 1 - rawRatio : rawRatio;
      if (ratio <= 0.02) {
        return 0;
      }
      const rawSteps = Math.ceil((ratio * max) / step);
      return clampRating(rawSteps * step, max, step);
    },
    [isRtl, max, step],
  );

  const handleRootPointerDown = useCallback(
    (event: { readonly pointerId?: number | undefined; readonly clientX: number }): void => {
      // The click after a scrub may never reach a star (pointer capture, touch drags), so a
      // stale flag must not swallow the next real press.
      suppressNextStarPressRef.current = false;
      if (!scrubEnabled) {
        return;
      }
      scrubSessionRef.current = {
        pointerId: event.pointerId ?? 1,
        startX: event.clientX,
        activated: false,
        lastValue: currentValue,
      };
    },
    [currentValue, scrubEnabled],
  );

  const handleRootPointerMove = useCallback(
    (event: RatingPointerEvent & { readonly pointerId?: number | undefined }): void => {
      const session = scrubSessionRef.current;
      if (!scrubEnabled || session === null || session.pointerId !== (event.pointerId ?? 1)) {
        return;
      }
      if (!session.activated) {
        if (Math.abs(event.clientX - session.startX) < 3) {
          return;
        }
        session.activated = true;
        safeSetPointerCapture(event.currentTarget, session.pointerId);
      }
      const next = resolveScrubValueFromRoot(event);
      if (next !== null && next !== session.lastValue) {
        session.lastValue = next;
        setHoverValue(next);
        commitValue(next);
      }
    },
    [commitValue, resolveScrubValueFromRoot, scrubEnabled],
  );

  const handleRootPointerEnd = useCallback(
    (event: {
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
    }): void => {
      const session = scrubSessionRef.current;
      if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
        return;
      }
      if (session.activated) {
        safeReleasePointerCapture(event.currentTarget, session.pointerId);
        suppressNextStarPressRef.current = true;
        setHoverValue(null);
      }
      scrubSessionRef.current = null;
    },
    [],
  );

  const handleKeyDown = useCallback(
    (event: RatingKeyEvent): void => {
      if (!isInteractive) {
        return;
      }
      const horizontalDelta = isRtl ? -step : step;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        commitValue(currentValue + horizontalDelta);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        commitValue(currentValue - horizontalDelta);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        commitValue(currentValue + step);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        commitValue(currentValue - step);
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        commitValue(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        commitValue(max);
      }
    },
    [isInteractive, isRtl, currentValue, step, max, commitValue],
  );

  const handleStarPress = useCallback(
    (starNumber: number): void => {
      if (suppressNextStarPressRef.current) {
        suppressNextStarPressRef.current = false;
        return;
      }
      if (!isInteractive) {
        return;
      }
      if (commitTimerRef.current !== null) {
        clearTimeout(commitTimerRef.current);
      }
      setCommittedStar(starNumber);
      commitTimerRef.current = setTimeout(() => {
        commitTimerRef.current = null;
        setCommittedStar(null);
      }, 260);
      const pointerTarget = pointerTargetValueRef.current;
      pointerTargetValueRef.current = null;
      if (allowHalf && pointerTarget !== null) {
        commitValue(pointerTarget);
        return;
      }
      if (allowHalf && currentValue === starNumber) {
        commitValue(starNumber - 0.5);
        return;
      }
      commitValue(starNumber);
    },
    [isInteractive, allowHalf, currentValue, commitValue],
  );

  const stars = useMemo(() => {
    const items: number[] = [];
    for (let i = 1; i <= max; i += 1) {
      items.push(i);
    }
    return items;
  }, [max]);

  const activeColor = schemeTokens.ramps[tone].step9;
  const emptyColor = schemeTokens.ramps.neutral.step5;
  const displayValue = isInteractive && hoverValue !== null ? hoverValue : currentValue;

  return (
    <Box
      ariaDisabled={isDisabled}
      ariaLabel={props.ariaLabel ?? "Rating"}
      ariaValueMax={max}
      ariaValueMin={0}
      ariaValueNow={currentValue}
      ariaValueText={`${currentValue} out of ${max}`}
      id={props.id}
      onBlur={() => {
        setFocused(false);
      }}
      onFocus={() => {
        setFocused(shouldShowFocusRing());
      }}
      onKeyDown={handleKeyDown}
      onLostPointerCapture={handleRootPointerEnd}
      onPointerCancel={handleRootPointerEnd}
      onPointerDown={handleRootPointerDown}
      onPointerLeave={() => {
        setHoverValue(null);
      }}
      onPointerMove={handleRootPointerMove}
      onPointerUp={handleRootPointerEnd}
      ref={props.ref}
      role="slider"
      style={{
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        padding: 2,
        borderRadius: tokens.radii.sm,
        opacity: isDisabled ? 0.5 : 1,
        touchAction: scrubEnabled ? "none" : undefined,
        userSelect: scrubEnabled ? "none" : undefined,
        boxShadow: focused
          ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
          : undefined,
        outline: "none",
        ...props.style,
      }}
      tabIndex={isInteractive ? 0 : -1}
      testId={props.testId}
    >
      {stars.map((starNumber) => {
        const fillState = resolveFillState(displayValue, starNumber, allowHalf);
        const iconContent =
          renderIcon !== undefined ? (
            renderIcon(fillState, starNumber)
          ) : (
            <Box
              as="span"
              style={{
                position: "relative",
                display: "inline-flex",
                width: iconSize,
                height: iconSize,
              }}
            >
              {renderStarIcon(fillState, iconSize, activeColor, emptyColor)}
            </Box>
          );

        if (!isInteractive) {
          return (
            <Box
              key={`star-${starNumber}`}
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              testId={props.testId !== undefined ? `${props.testId}-star-${starNumber}` : undefined}
            >
              {iconContent}
            </Box>
          );
        }

        const isHoverCascaded = hoverValue !== null && starNumber <= hoverValue;
        const isPopped = committedStar === starNumber && fillState !== "empty";

        return (
          <Box
            as="span"
            key={`star-${starNumber}`}
            onPointerDown={(event) => {
              pointerTargetValueRef.current = resolvePointerStarValue(
                event,
                starNumber,
                allowHalf,
                isRtl,
              );
            }}
            onPointerMove={(event) => {
              const target = resolvePointerStarValue(event, starNumber, allowHalf, isRtl);
              setHoverValue(target);
            }}
            style={{ display: "inline-flex" }}
          >
            <PressablePrimitive
              ariaLabel={`Rate ${starNumber} out of ${max}`}
              disabled={isDisabled}
              onHoverIn={() => {
                setHoverValue((prev) => prev ?? starNumber);
              }}
              onHoverOut={() => {
                setHoverValue((prev) =>
                  prev === starNumber || prev === starNumber - 0.5 ? null : prev,
                );
              }}
              onKeyDown={() => {
                suppressNextStarPressRef.current = false;
              }}
              onPress={() => {
                handleStarPress(starNumber);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 2,
                borderWidth: 0,
                backgroundColor: "transparent",
                cursor: "pointer",
                transform: isHoverCascaded && !reducedMotion ? "scale(1.12)" : "scale(1)",
                transition: reducedMotion
                  ? undefined
                  : `transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) ${isHoverCascaded ? `${(starNumber - 1) * 25}ms` : "0ms"}`,
                animation:
                  isPopped && !reducedMotion
                    ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : undefined,
              }}
              tabIndex={-1}
              testId={props.testId !== undefined ? `${props.testId}-star-${starNumber}` : undefined}
              type="button"
            >
              {iconContent}
            </PressablePrimitive>
          </Box>
        );
      })}
    </Box>
  );
}
