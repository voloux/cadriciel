import {
  InteractiveSurface,
  SurfaceFrame,
  useConcentricRadius,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { resolveSurfacePadding } from "../utils/resolve-surface-padding.js";
import { resolveSurfaceRadius } from "../utils/resolve-surface-radius.js";

import type { ReactElement } from "react";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SurfaceProps } from "../types/surface-props.js";

function resolveNonInteractiveSurfaceState(
  props: SurfaceProps,
): SurfaceInteractionState | undefined {
  if (props.state !== undefined) {
    return props.state;
  }
  if (props.disabled === true) {
    return "disabled";
  }
  if (props.loading === true) {
    return "loading";
  }
  if (props.invalid === true) {
    return "invalid";
  }
  if (props.selected === true) {
    return "selected";
  }
  return undefined;
}

export function Surface(props: SurfaceProps): ReactElement {
  const tokens = useVolouxTokens();
  const resolvedPadding = resolveSurfacePadding(props.padding, tokens);
  const concentricRadius = useConcentricRadius(0);
  const resolvedRadius = resolveSurfaceRadius(props.radius, tokens, concentricRadius);

  if (props.interactive === true) {
    return (
      <InteractiveSurface
        accessibilityLabel={props.accessibilityLabel}
        accessibilityRole={props.accessibilityRole}
        className={props.className}
        disabled={props.disabled}
        emphasis={props.emphasis}
        id={props.id}
        invalid={props.invalid}
        loading={props.loading}
        onFocusChange={props.onFocusChange}
        onHoverChange={props.onHoverChange}
        onPress={props.onPress}
        padding={resolvedPadding}
        radius={resolvedRadius}
        ref={props.ref}
        selected={props.selected}
        style={props.style}
        testID={props.testId}
        tier={props.tier}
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
      id={props.id}
      padding={resolvedPadding}
      pointerAngle={props.pointerAngle}
      radius={resolvedRadius}
      ref={props.ref}
      role={props.role}
      sheen={props.sheen}
      state={resolveNonInteractiveSurfaceState(props)}
      style={props.style}
      testID={props.testId}
      tier={props.tier}
      tilt={props.tilt}
      tone={props.tone}
    >
      {props.children}
    </SurfaceFrame>
  );
}
