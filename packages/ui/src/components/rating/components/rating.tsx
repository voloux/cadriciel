import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useHaptics, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, VectorCanvas } from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";

import type { ReactElement } from "react";

import type { RatingProps } from "../types/rating-props.js";

interface RatingKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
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

const STAR_PATH =
  "M12 2.5l2.93 5.94 6.56.95-4.75 4.63 1.12 6.53L12 17.46l-5.86 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z";
const HALF_STAR_PATH = "M12 2.5L12 17.46l-5.86 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z";

function renderStarVector(
  fillState: "full" | "half" | "empty",
  iconSize: number,
  activeColor: string,
  emptyColor: string,
): ReactElement {
  const paths =
    fillState === "half"
      ? [
          {
            d: STAR_PATH,
            fill: "none",
            stroke: activeColor,
            strokeLinejoin: "round" as const,
            strokeWidth: 1.8,
          },
          {
            d: HALF_STAR_PATH,
            fill: activeColor,
            stroke: activeColor,
            strokeLinejoin: "round" as const,
            strokeWidth: 1.8,
          },
        ]
      : [
          {
            d: STAR_PATH,
            fill: fillState === "full" ? activeColor : "none",
            stroke: fillState === "empty" ? emptyColor : activeColor,
            strokeLinejoin: "round" as const,
            strokeWidth: 1.8,
          },
        ];

  return (
    <VectorCanvas
      ariaHidden
      height={iconSize}
      paths={paths}
      style={{ display: "block" }}
      viewBox="0 0 24 24"
      width={iconSize}
    />
  );
}

export function Rating(props: RatingProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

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
      haptics.trigger("selection");
      if (onChange !== undefined) {
        onChange(next);
      }
    },
    [isInteractive, max, step, currentValue, isControlled, haptics, onChange],
  );

  const handleKeyDown = useCallback(
    (event: RatingKeyEvent): void => {
      if (!isInteractive) {
        return;
      }
      if (event.key === "ArrowRight" || event.key === "ArrowUp") {
        event.preventDefault();
        commitValue(currentValue + step);
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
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
    [isInteractive, currentValue, step, max, commitValue],
  );

  const handleStarPress = useCallback(
    (starNumber: number): void => {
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
        setFocused(true);
      }}
      onKeyDown={handleKeyDown}
      onPointerLeave={() => {
        setHoverValue(null);
      }}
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
              style={{
                position: "relative",
                display: "inline-flex",
                width: iconSize,
                height: iconSize,
              }}
            >
              {renderStarVector(fillState, iconSize, activeColor, emptyColor)}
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
          <PressablePrimitive
            ariaLabel={`Rate ${starNumber} out of ${max}`}
            disabled={isDisabled}
            key={`star-${starNumber}`}
            onHoverIn={() => {
              setHoverValue(starNumber);
            }}
            onHoverOut={() => {
              setHoverValue((prev) => (prev === starNumber ? null : prev));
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
        );
      })}
    </Box>
  );
}
