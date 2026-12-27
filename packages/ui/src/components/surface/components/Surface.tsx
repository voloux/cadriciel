import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import {
  InteractiveSurface,
  SurfaceFrame,
  useConcentricRadius,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { PaintStyleResolver } from "../../../shared/index.js";
import { SurfaceController } from "../controllers/surface_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SurfaceProps } from "../types/surface_props.js";
import type { SurfaceState } from "../types/surface_state.js";

export function Surface(props: SurfaceProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const concentricRadius = useConcentricRadius(0);
  const [state] = useMvcController<SurfaceState, SurfaceController>(
    () =>
      new SurfaceController({
        padding: props.padding,
        radius: props.radius,
        state: props.state,
        disabled: props.disabled,
        loading: props.loading,
        invalid: props.invalid,
        selected: props.selected,
        tokens,
        concentricRadius,
      }),
    (controller) => {
      controller.syncOptions({
        padding: props.padding,
        radius: props.radius,
        state: props.state,
        disabled: props.disabled,
        loading: props.loading,
        invalid: props.invalid,
        selected: props.selected,
        tokens,
        concentricRadius,
      });
    },
  );

  // A length the surface cannot calculate with, such as "1rem", still applies as it is.
  const cssPadding = state.resolvedPadding === undefined ? props.padding : undefined;
  const isContainer = props.containerQuery === true && config.layout.containerQueries;
  const resolvedStyle: PrimitiveStyle | undefined =
    cssPadding !== undefined || isContainer
      ? {
          padding: cssPadding,
          containerType: isContainer ? "inline-size" : undefined,
          ...props.style,
        }
      : props.style;

  const { fill } = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);

  if (props.interactive === true) {
    return (
      <InteractiveSurface
        accessibilityLabel={props.accessibilityLabel}
        accessibilityRole={props.accessibilityRole}
        block
        className={props.className}
        disabled={props.disabled}
        emphasis={props.emphasis}
        fill={fill}
        id={props.id}
        invalid={props.invalid}
        loading={props.loading}
        onFocusChange={props.onFocusChange}
        onHoverChange={props.onHoverChange}
        onPress={props.onPress}
        padding={state.resolvedPadding}
        pointerAngle={props.pointerAngle}
        radius={state.resolvedRadius}
        ref={props.ref}
        selected={props.selected}
        sheen={props.sheen}
        style={resolvedStyle}
        testID={props.testId}
        tier={props.tier}
        tilt={props.tilt}
        tone={props.tone}
      >
        {props.children}
      </InteractiveSurface>
    );
  }

  return (
    <SurfaceFrame
      as={props.as}
      className={props.className}
      emphasis={props.emphasis}
      fill={fill}
      id={props.id}
      padding={state.resolvedPadding}
      pointerAngle={props.pointerAngle}
      radius={state.resolvedRadius}
      ref={props.ref}
      role={props.role}
      sheen={props.sheen}
      state={state.nonInteractiveState}
      style={resolvedStyle}
      testID={props.testId}
      tier={props.tier}
      tilt={props.tilt}
      tone={props.tone}
    >
      {props.children}
    </SurfaceFrame>
  );
}
