import { useCallback, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxTokens } from "@voloux/ui/surface";

import { ButtonGroupContext } from "../context/button_group_context.js";
import { ButtonGroupController } from "../controllers/button_group_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ButtonGroupContextValue } from "../types/button_group_context_value.js";
import type { ButtonGroupProps } from "../types/button_group_props.js";
import type { ButtonGroupState } from "../types/button_group_state.js";

export function ButtonGroup(props: ButtonGroupProps): ReactElement {
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();

  const containerRef = useRef<unknown>(null);

  const orientation = props.orientation ?? "horizontal";
  const attached = props.attached ?? true;
  const { size, emphasis, tone, disabled, ariaLabel, id, testId, style, children } = props;
  const isDisabled = disabled === true;

  const [state, controller] = useMvcController<ButtonGroupState, ButtonGroupController>(
    () => new ButtonGroupController(isDisabled),
    (instance) => {
      instance.syncDisabled(isDisabled);
    },
  );

  const reportSelectedElement = useCallback(
    (element: unknown, selected: boolean): void => {
      controller.reportSelectedElement(element, selected);
    },
    [controller],
  );

  const indicator = useSlidingIndicator({
    containerRef,
    activeElement: state.activeElement,
    reducedMotion,
  });

  const handlePointerEnter = useCallback((): void => {
    controller.handlePointerEnter();
  }, [controller]);

  const handlePointerLeave = useCallback((): void => {
    controller.handlePointerLeave();
  }, [controller]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus();
  }, [controller]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
  }, [controller]);

  const contextValue: ButtonGroupContextValue = useMemo(
    () => ({ orientation, attached, size, emphasis, tone, disabled, reportSelectedElement }),
    [orientation, attached, size, emphasis, tone, disabled, reportSelectedElement],
  );

  const isElevated = controller.isElevated(attached);
  const surfaceState = controller.resolveSurfaceState();

  const layoutStyle: PrimitiveStyle = useMemo(() => {
    const gapValue = attached ? 0 : (tokens.spacing["2"] ?? 8);
    const baseStyle: PrimitiveStyle = {
      position: attached || state.activeElement !== null ? "relative" : undefined,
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
  }, [state.activeElement, attached, isElevated, orientation, tokens.spacing, style]);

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
