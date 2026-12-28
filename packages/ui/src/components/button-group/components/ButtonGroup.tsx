import { useCallback, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxContext, VolouxContext } from "@voloux/ui/surface";

import {
  BoxStyleResolver,
  ButtonRadiusResolver,
  ControlLabelStyleResolver,
} from "../../../shared/index.js";
import { ButtonGroupContext } from "../context/button_group_context.js";
import { ButtonGroupController } from "../controllers/button_group_controller.js";
import { flattenGroupChildren } from "../utils/flatten_group_children.js";
import { resolveGroupEmphasis } from "../utils/resolve_group_emphasis.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ButtonGroupContextValue } from "../types/button_group_context_value.js";
import type { ButtonGroupPosition } from "../types/button_group_position.js";
import type { ButtonGroupProps } from "../types/button_group_props.js";
import type { ButtonGroupState } from "../types/button_group_state.js";

export function ButtonGroup(props: ButtonGroupProps): ReactElement {
  const context = useVolouxContext();
  const { tokens, activeTokens: schemeTokens } = context;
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
  const buttonSize = size ?? "md";
  const radius = Math.min(
    ButtonRadiusResolver.resolveForSize(tokens, buttonSize),
    tokens.controlHeights[buttonSize] / 2,
  );

  const box = useMemo(() => BoxStyleResolver.split(style), [style]);
  const layoutStyle: PrimitiveStyle = useMemo(() => {
    const baseStyle: PrimitiveStyle = {
      position: attached || state.activeElement !== null ? "relative" : undefined,
      zIndex: isElevated ? 1 : 0,
      display: "inline-flex",
      flexDirection: orientation === "vertical" ? "column" : "row",
      alignItems: orientation === "vertical" ? "stretch" : "center",
      ...ControlLabelStyleResolver.CONTROL,
      // Buttons that stand apart move to the next line, attached ones shorten their labels.
      ...(attached
        ? { gap: 0 }
        : { gap: tokens.spacing["2"] ?? 8, flexWrap: "wrap", flexShrink: 0 }),
    };

    // A group of attached buttons has a box of its own around it.
    return { ...baseStyle, ...(attached ? box.fill : box.outer), ...box.surface };
  }, [state.activeElement, attached, isElevated, orientation, tokens.spacing, box]);

  const joinedItems = useMemo(
    () => (attached ? flattenGroupChildren(children) : []),
    [attached, children],
  );

  const joinedChildren = useMemo(
    (): readonly ReactElement[] =>
      joinedItems.map(({ key, node }, index) => {
        let position: ButtonGroupPosition = "middle";
        if (joinedItems.length === 1) {
          position = "only";
        } else if (index === 0) {
          position = "first";
        } else if (index === joinedItems.length - 1) {
          position = "last";
        }
        return (
          <ButtonGroupContext key={key} value={{ ...contextValue, position }}>
            {node}
          </ButtonGroupContext>
        );
      }),
    [joinedItems, contextValue],
  );

  if (attached) {
    // The buttons draw their own fill and border. The group only casts the shadow of the whole bar,
    // because separate shadows would darken the neighbors at every seam. It paints nothing itself,
    // so the buttons keep the theme of the page instead of one meant for content on a solid fill.
    return (
      <Box
        onBlur={handleBlur}
        onFocus={handleFocus}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        style={{ display: "inline-flex", ...ControlLabelStyleResolver.CONTROL, ...box.outer }}
      >
        <SurfaceFrame
          ariaLabel={ariaLabel}
          elevated={!isDisabled}
          emitContentVars={false}
          emphasis={resolveGroupEmphasis(
            joinedItems,
            emphasis ?? tokens.config.defaults.button.emphasis,
          )}
          id={id}
          radius={radius}
          ref={containerRef}
          role="group"
          state={controller.resolveSurfaceState() === "hover" ? "hover" : "rest"}
          style={{
            ...layoutStyle,
            backgroundColor: "transparent",
            backgroundImage: "none",
            backdropFilter: "none",
            WebkitBackdropFilter: "none",
            borderWidth: 0,
          }}
          suppressTransform
          testID={testId}
          tier="raised"
          tone={tone ?? "neutral"}
        >
          <VolouxContext value={context}>{joinedChildren}</VolouxContext>
        </SurfaceFrame>
      </Box>
    );
  }

  return (
    <ButtonGroupContext value={contextValue}>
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
        {indicator.ready && indicator.rect !== null ? (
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
              borderRadius: radius,
              backgroundColor: schemeTokens.ramps[tone ?? "brand"].step3,
              pointerEvents: "none",
              zIndex: 0,
            }}
            testId={testId !== undefined ? `${testId}-indicator` : undefined}
          />
        ) : null}
        {children}
      </Box>
    </ButtonGroupContext>
  );
}
