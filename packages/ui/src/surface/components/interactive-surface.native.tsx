import { useCallback, useMemo, useRef, useState } from "react";
import { Pressable } from "react-native";

import { useHaptics } from "@voloux/ui/motion";

import { useVolouxContext } from "../hooks/use-voloux-context.js";
import { SurfaceFrame } from "./surface-frame.native.js";

import type { ReactElement } from "react";
import type { AccessibilityState, PressableProps, ViewStyle } from "react-native";

import type { InteractiveSurfaceProps } from "../types/interactive-surface-props.js";
import type { SurfaceInteractionState } from "../types/surface-interaction-state.js";

const HOISTED_LAYOUT_KEYS: ReadonlySet<string> = new Set([
  "width",
  "flex",
  "flexGrow",
  "flexShrink",
  "alignSelf",
]);

function splitInteractiveStyles(extraStyle: InteractiveSurfaceProps["style"]): {
  readonly pressableStyle: ViewStyle | undefined;
  readonly frameStyle: Record<string, unknown> | undefined;
} {
  if (extraStyle === undefined) {
    return { pressableStyle: undefined, frameStyle: undefined };
  }
  const pressable: Record<string, unknown> = {};
  const frame: Record<string, unknown> = {};
  let hasPressable = false;
  let hasFrame = false;

  const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(extraStyle);
  for (const [key, value] of entries) {
    if (value === undefined) {
      continue;
    }
    if (HOISTED_LAYOUT_KEYS.has(key)) {
      pressable[key] = value;
      hasPressable = true;
    } else {
      frame[key] = value;
      hasFrame = true;
    }
  }

  return {
    pressableStyle: hasPressable ? pressable : undefined,
    frameStyle: hasFrame ? frame : undefined,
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
  const { config, activeTokens } = useVolouxContext();
  const [hovered, setHovered] = useState<boolean>(false);
  const [pressed, setPressed] = useState<boolean>(false);
  const [focused, setFocused] = useState<boolean>(false);
  const hadPressInRef = useRef<boolean>(false);

  const isDisabled = props.disabled === true || props.loading === true;
  const derivedState = deriveInteractionState(props, hovered, pressed);

  const { onHoverChange, onFocusChange, onPress } = props;
  const { visibility: focusVisibility } = config.interaction.focusRing;
  const haptics = useHaptics(config.interaction.haptics);

  const handleHoverIn = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    setHovered(true);
    if (onHoverChange !== undefined) {
      onHoverChange(true);
    }
  }, [isDisabled, onHoverChange]);

  const handleHoverOut = useCallback((): void => {
    setHovered(false);
    if (onHoverChange !== undefined) {
      onHoverChange(false);
    }
  }, [onHoverChange]);

  const handlePressIn = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    hadPressInRef.current = true;
    setPressed(true);
    haptics.trigger("impactLight");
  }, [isDisabled, haptics]);

  const handlePressOut = useCallback((): void => {
    hadPressInRef.current = false;
    setPressed(false);
  }, []);

  const handleFocus = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    const shouldShowRing = focusVisibility === "always" || !hadPressInRef.current;
    hadPressInRef.current = false;
    setFocused(shouldShowRing);
    if (onFocusChange !== undefined) {
      onFocusChange(true);
    }
  }, [isDisabled, focusVisibility, onFocusChange]);

  const handleBlur = useCallback((): void => {
    hadPressInRef.current = false;
    setFocused(false);
    setPressed(false);
    if (onFocusChange !== undefined) {
      onFocusChange(false);
    }
  }, [onFocusChange]);

  const handlePress = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    if (onPress !== undefined) {
      onPress();
    }
  }, [isDisabled, onPress]);

  const { pressableStyle, frameStyle } = useMemo(
    () => splitInteractiveStyles(props.style),
    [props.style],
  );

  const rippleProps = useMemo<Partial<PressableProps>>(() => {
    const extra: Partial<PressableProps> = {};
    if (
      config.interaction.press.effect === "ripple" &&
      config.motion.reducedMotion !== "instant" &&
      !isDisabled
    ) {
      Object.assign(extra, {
        android_ripple: { color: activeTokens.borderSubtle, borderless: false },
      });
    }
    return extra;
  }, [
    config.interaction.press.effect,
    config.motion.reducedMotion,
    isDisabled,
    activeTokens.borderSubtle,
  ]);

  const role = props.accessibilityRole ?? "button";
  const isCheckable = role === "checkbox" || role === "radio" || role === "switch";
  const accessibilityState = useMemo<AccessibilityState>(
    () =>
      isCheckable
        ? {
            disabled: isDisabled,
            selected: props.selected,
            checked: props.selected,
            busy: props.loading,
          }
        : { disabled: isDisabled, selected: props.selected, busy: props.loading },
    [isCheckable, isDisabled, props.selected, props.loading],
  );

  return (
    <Pressable
      ref={props.ref}
      {...rippleProps}
      accessibilityLabel={props.accessibilityLabel}
      accessibilityRole={role}
      accessibilityState={accessibilityState}
      disabled={isDisabled}
      nativeID={props.id}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={pressableStyle}
      testID={props.testID}
    >
      <SurfaceFrame
        emphasis={props.emphasis}
        focused={focused}
        invalid={props.invalid}
        padding={props.padding}
        radius={props.radius}
        selected={props.selected}
        state={derivedState}
        style={frameStyle}
        tier={props.tier}
        tone={props.tone}
      >
        {props.children}
      </SurfaceFrame>
    </Pressable>
  );
}
