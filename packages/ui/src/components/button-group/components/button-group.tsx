import { useCallback, useMemo, useRef, useState } from "react";

import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxTokens } from "@voloux/ui/surface";

import { ButtonGroupContext } from "../context/button-group-context.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { ButtonGroupContextValue } from "../types/button-group-context-value.js";
import type { ButtonGroupProps } from "../types/button-group-props.js";

export function ButtonGroup(props: ButtonGroupProps): ReactElement {
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const containerRef = useRef<unknown>(null);
  const selectedElementsRef = useRef<Set<unknown>>(new Set());
  const [activeElement, setActiveElement] = useState<unknown>(null);

  const orientation = props.orientation ?? "horizontal";
  const attached = props.attached ?? true;
  const { size, emphasis, tone, disabled, ariaLabel, id, testId, style, children } = props;

  const reportSelectedElement = useCallback((element: unknown, selected: boolean): void => {
    if (element === null || element === undefined) {
      return;
    }
    const set = selectedElementsRef.current;
    if (selected) {
      set.add(element);
    } else {
      set.delete(element);
    }
    const first = set.values().next();
    const nextActive: unknown = set.size === 1 && first.done !== true ? first.value : null;
    setActiveElement((prev: unknown): unknown => (prev === nextActive ? prev : nextActive));
  }, []);

  const indicator = useSlidingIndicator({ containerRef, activeElement, reducedMotion });

  const handlePointerEnter = useCallback((): void => {
    if (disabled !== true) {
      setHovered(true);
    }
  }, [disabled]);

  const handlePointerLeave = useCallback((): void => {
    setHovered(false);
  }, []);

  const handleFocus = useCallback((): void => {
    if (disabled !== true) {
      setFocused(true);
    }
  }, [disabled]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
  }, []);

  const contextValue: ButtonGroupContextValue = useMemo(
    () => ({ orientation, attached, size, emphasis, tone, disabled, reportSelectedElement }),
    [orientation, attached, size, emphasis, tone, disabled, reportSelectedElement],
  );

  const isElevated = attached && disabled !== true && (hovered || focused);

  let surfaceState: SurfaceInteractionState = "rest";
  if (disabled === true) {
    surfaceState = "disabled";
  } else if (focused) {
    surfaceState = "focus";
  } else if (hovered) {
    surfaceState = "hover";
  }

  const layoutStyle: PrimitiveStyle = useMemo(() => {
    const gapValue = attached ? 0 : (tokens.spacing["2"] ?? 8);
    const baseStyle: PrimitiveStyle = {
      position: attached || activeElement !== null ? "relative" : undefined,
      zIndex: isElevated ? 1 : 0,
      display: "inline-flex",
      flexDirection: orientation === "vertical" ? "column" : "row",
      alignItems: orientation === "vertical" ? "stretch" : "center",
      gap: gapValue,
      overflow: attached ? "hidden" : undefined,
    };

    if (style !== undefined) {
      return { ...baseStyle, ...style };
    }
    return baseStyle;
  }, [activeElement, attached, isElevated, orientation, tokens.spacing, style]);

  const indicatorColor = schemeTokens.ramps[tone ?? "brand"].step3;

  const indicatorNode =
    indicator.ready && indicator.rect !== null ? (
      <Box
        ariaHidden
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          transform:
            typeof indicator.indicatorStyle.transform === "string"
              ? indicator.indicatorStyle.transform
              : undefined,
          width: indicator.rect.width,
          height: indicator.rect.height,
          transition:
            typeof indicator.indicatorStyle.transition === "string"
              ? indicator.indicatorStyle.transition
              : undefined,
          borderRadius: attached ? tokens.radii.sm : tokens.radii.md,
          backgroundColor: indicatorColor,
          pointerEvents: "none",
          zIndex: 0,
        }}
        testId={testId !== undefined ? `${testId}-indicator` : undefined}
      />
    ) : null;

  return (
    <ButtonGroupContext value={contextValue}>
      {attached ? (
        <Box
          onBlur={handleBlur}
          onFocus={handleFocus}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          style={{ display: "inline-flex" }}
        >
          <SurfaceFrame
            ariaLabel={ariaLabel}
            emphasis={emphasis === "outline" ? "ghost" : "outline"}
            id={id}
            radius={tokens.radii.md}
            ref={containerRef}
            role="group"
            state={surfaceState}
            style={layoutStyle}
            suppressTransform
            testID={testId}
            tier="base"
            tone={tone ?? "neutral"}
          >
            {indicatorNode}
            {children}
          </SurfaceFrame>
        </Box>
      ) : (
        <Box
          ariaLabel={ariaLabel}
          id={id}
          onBlur={handleBlur}
          onFocus={handleFocus}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          ref={containerRef}
          role="group"
          style={layoutStyle}
          testId={testId}
        >
          {indicatorNode}
          {children}
        </Box>
      )}
    </ButtonGroupContext>
  );
}
