import { useCallback, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/motion";
import { Box, MeasuredView } from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { clampSplitRatio } from "../utils/clamp-split-ratio.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/core";
import type { PrimitiveStyle } from "@voloux/primitives";

import type { SplitPaneProps } from "../types/split-pane-props.js";

const DOUBLE_CLICK_WINDOW_MS = 350;

interface MeasurableNode {
  readonly getBoundingClientRect: () => { readonly width: number; readonly height: number };
}

interface AttributeNode {
  readonly setAttribute: (name: string, value: string) => void;
}

function isMeasurableNode(node: unknown): node is MeasurableNode {
  return (
    node !== null &&
    typeof node === "object" &&
    "getBoundingClientRect" in node &&
    typeof node.getBoundingClientRect === "function"
  );
}

function isAttributeNode(node: unknown): node is AttributeNode {
  return (
    node !== null &&
    typeof node === "object" &&
    "setAttribute" in node &&
    typeof node.setAttribute === "function"
  );
}

export function SplitPane(props: SplitPaneProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const orientation = props.orientation ?? "horizontal";
  const isHorizontal = orientation === "horizontal";
  const minRatio = props.minRatio ?? 0.15;
  const maxRatio = props.maxRatio ?? 0.85;
  const step = props.step ?? 0.05;
  const collapsible = props.collapsible === true;
  const defaultRatio = clampSplitRatio(props.initialRatio ?? 0.5, minRatio, maxRatio);

  const [internalRatio, setInternalRatio] = useState<number>(defaultRatio);
  const [focused, setFocused] = useState<boolean>(false);
  const [hovered, setHovered] = useState<boolean>(false);
  const [dragging, setDragging] = useState<boolean>(false);
  const lastExpandedRatioRef = useRef<number>(defaultRatio);
  const dragOriginRef = useRef<{ readonly startCoord: number; readonly startRatio: number } | null>(
    null,
  );
  const lastClickTimeRef = useRef<number>(0);
  const rootElementRef = useRef<MeasurableNode | null>(null);
  const containerSizeRef = useRef<{ readonly width: number; readonly height: number }>({
    width: 0,
    height: 0,
  });

  const { ref } = props;
  const assignRootRef = useCallback(
    (node: unknown): void => {
      rootElementRef.current = isMeasurableNode(node) ? node : null;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const separatorOrientation = isHorizontal ? "vertical" : "horizontal";
  const assignHandleRef = useCallback(
    (node: unknown): void => {
      if (isAttributeNode(node)) {
        node.setAttribute("aria-orientation", separatorOrientation);
      }
    },
    [separatorOrientation],
  );

  const currentRatio = props.ratio ?? internalRatio;
  const { onRatioChange } = props;

  const updateRatio = useCallback(
    (nextRatio: number): void => {
      if (props.ratio === undefined) {
        setInternalRatio(nextRatio);
      }
      if (nextRatio > 0) {
        lastExpandedRatioRef.current = nextRatio;
      }
      if (onRatioChange !== undefined) {
        onRatioChange(nextRatio);
      }
    },
    [props.ratio, onRatioChange],
  );

  const handleMeasure = useCallback((rect: BoundingRect): void => {
    containerSizeRef.current = { width: rect.width, height: rect.height };
  }, []);

  const handleKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      const decreaseKey = isHorizontal ? "ArrowLeft" : "ArrowUp";
      const increaseKey = isHorizontal ? "ArrowRight" : "ArrowDown";

      if (event.key === decreaseKey) {
        event.preventDefault();
        updateRatio(clampSplitRatio(currentRatio - step, minRatio, maxRatio));
        return;
      }
      if (event.key === increaseKey) {
        event.preventDefault();
        updateRatio(clampSplitRatio(currentRatio + step, minRatio, maxRatio));
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        updateRatio(minRatio);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        updateRatio(maxRatio);
        return;
      }
      if (event.key === "Enter" && collapsible) {
        event.preventDefault();
        if (currentRatio === 0) {
          updateRatio(clampSplitRatio(lastExpandedRatioRef.current, minRatio, maxRatio));
        } else {
          lastExpandedRatioRef.current = currentRatio;
          updateRatio(0);
        }
      }
    },
    [isHorizontal, currentRatio, step, minRatio, maxRatio, collapsible, updateRatio],
  );

  const handlePointerDown = useCallback(
    (event: {
      readonly clientX: number;
      readonly clientY: number;
      readonly pointerId?: number | undefined;
      readonly currentTarget?:
        | { readonly setPointerCapture?: (pointerId: number) => void }
        | undefined;
      readonly preventDefault: () => void;
    }): void => {
      event.preventDefault();
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
      if (rootElementRef.current !== null) {
        const rect = rootElementRef.current.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          containerSizeRef.current = { width: rect.width, height: rect.height };
        }
      }
      setDragging(true);
      dragOriginRef.current = {
        startCoord: isHorizontal ? event.clientX : event.clientY,
        startRatio: currentRatio,
      };
    },
    [isHorizontal, currentRatio],
  );

  const handlePointerMove = useCallback(
    (event: { readonly clientX: number; readonly clientY: number }): void => {
      const origin = dragOriginRef.current;
      if (origin === null) {
        return;
      }
      let totalSize = isHorizontal
        ? containerSizeRef.current.width
        : containerSizeRef.current.height;
      if (totalSize <= 0 && rootElementRef.current !== null) {
        const rect = rootElementRef.current.getBoundingClientRect();
        containerSizeRef.current = { width: rect.width, height: rect.height };
        totalSize = isHorizontal ? rect.width : rect.height;
      }
      if (totalSize <= 0) {
        return;
      }
      const currentCoord = isHorizontal ? event.clientX : event.clientY;
      const deltaRatio = (currentCoord - origin.startCoord) / totalSize;
      updateRatio(clampSplitRatio(origin.startRatio + deltaRatio, minRatio, maxRatio));
    },
    [isHorizontal, minRatio, maxRatio, updateRatio],
  );

  const handlePointerEnd = useCallback(
    (event: {
      readonly pointerId?: number | undefined;
      readonly currentTarget?:
        | { readonly releasePointerCapture?: (pointerId: number) => void }
        | undefined;
    }): void => {
      if (event.pointerId !== undefined) {
        event.currentTarget?.releasePointerCapture?.(event.pointerId);
      }
      setDragging(false);
      dragOriginRef.current = null;
    },
    [],
  );

  const handleClick = useCallback((): void => {
    const now = Date.now();
    if (now - lastClickTimeRef.current <= DOUBLE_CLICK_WINDOW_MS) {
      lastClickTimeRef.current = 0;
      updateRatio(defaultRatio);
      return;
    }
    lastClickTimeRef.current = now;
  }, [defaultRatio, updateRatio]);

  const handleFocus = useCallback((): void => {
    setFocused(true);
  }, []);

  const handleBlur = useCallback((): void => {
    setFocused(false);
  }, []);

  const handlePointerEnter = useCallback((): void => {
    setHovered(true);
  }, []);

  const handlePointerLeave = useCallback((): void => {
    setHovered(false);
  }, []);

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const rootStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: isHorizontal ? "row" : "column",
      width: "100%",
      height: "100%",
      overflow: "hidden",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [isHorizontal, props.style]);

  const primaryPercent = `${Math.round(currentRatio * 10_000) / 100}%`;
  const secondaryPercent = `${Math.round((1 - currentRatio) * 10_000) / 100}%`;
  const handleThickness = tokens.spacing["2"] ?? 8;
  const paneTransition =
    !dragging && !reducedMotion
      ? "flex-basis var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
      : undefined;

  const primaryStyle = useMemo(
    (): PrimitiveStyle => ({
      flexBasis: primaryPercent,
      flexGrow: 0,
      flexShrink: 0,
      minWidth: 0,
      minHeight: 0,
      overflow: "hidden",
      transition: paneTransition,
    }),
    [primaryPercent, paneTransition],
  );

  const secondaryStyle = useMemo(
    (): PrimitiveStyle => ({
      flexBasis: secondaryPercent,
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      minHeight: 0,
      overflow: "hidden",
      transition: paneTransition,
    }),
    [secondaryPercent, paneTransition],
  );

  const handleStyle = useMemo((): PrimitiveStyle => {
    const isActive = dragging || focused || hovered;
    const indicatorColor = isActive ? schemeTokens.ramps.brand.step4 : schemeTokens.borderSubtle;
    const transitionValue = reducedMotion
      ? undefined
      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
    return {
      flexGrow: 0,
      flexShrink: 0,
      width: isHorizontal ? handleThickness : "100%",
      height: isHorizontal ? "100%" : handleThickness,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      cursor: isHorizontal ? "ew-resize" : "ns-resize",
      touchAction: "none",
      userSelect: "none",
      outline: focused
        ? `${config.interaction.focusRing.width}px solid ${schemeTokens.focusRing}`
        : "none",
      outlineOffset: config.interaction.focusRing.offset,
      backgroundColor: indicatorColor,
      transition: transitionValue,
    };
  }, [
    dragging,
    focused,
    hovered,
    isHorizontal,
    handleThickness,
    reducedMotion,
    schemeTokens.focusRing,
    schemeTokens.ramps.brand.step4,
    schemeTokens.borderSubtle,
    config.interaction.focusRing.width,
    config.interaction.focusRing.offset,
  ]);

  const gripStyle = useMemo((): PrimitiveStyle => {
    const isActive = dragging || focused || hovered;
    let gripThickness = 2;
    let gripLength = 24;
    if (dragging) {
      gripThickness = 4;
      gripLength = 40;
    } else if (isActive) {
      gripThickness = 3;
      gripLength = 32;
    }
    const transitionValue = reducedMotion
      ? undefined
      : [
          "width var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          "height var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          "box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        ].join(", ");
    return {
      width: isHorizontal ? gripThickness : gripLength,
      height: isHorizontal ? gripLength : gripThickness,
      borderRadius: tokens.radii.full,
      backgroundColor: isActive ? schemeTokens.focusRing : schemeTokens.foregroundMuted,
      boxShadow: isActive ? `0 0 8px ${schemeTokens.focusRing}` : "none",
      opacity: isActive ? 1 : 0.55,
      pointerEvents: "none",
      transition: transitionValue,
    };
  }, [
    dragging,
    focused,
    hovered,
    isHorizontal,
    reducedMotion,
    tokens.radii.full,
    schemeTokens.focusRing,
    schemeTokens.foregroundMuted,
  ]);

  return (
    <MeasuredView
      id={props.id}
      onMeasure={handleMeasure}
      ref={assignRootRef}
      style={rootStyle}
      testId={props.testId}
    >
      <Box
        style={primaryStyle}
        testId={props.testId !== undefined ? `${props.testId}-primary` : undefined}
      >
        {props.primary}
      </Box>

      <Box
        ariaLabel={props.handleLabel ?? "Resize panels"}
        ariaValueMax={Math.round(maxRatio * 100)}
        ariaValueMin={collapsible ? 0 : Math.round(minRatio * 100)}
        ariaValueNow={Math.round(currentRatio * 100)}
        onBlur={handleBlur}
        onClick={handleClick}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        onPointerCancel={handlePointerEnd}
        onPointerDown={handlePointerDown}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        ref={assignHandleRef}
        role="separator"
        style={handleStyle}
        tabIndex={0}
        testId={props.testId !== undefined ? `${props.testId}-handle` : undefined}
      >
        <Box ariaHidden style={gripStyle} />
      </Box>

      <Box
        style={secondaryStyle}
        testId={props.testId !== undefined ? `${props.testId}-secondary` : undefined}
      >
        {props.secondary}
      </Box>
    </MeasuredView>
  );
}
