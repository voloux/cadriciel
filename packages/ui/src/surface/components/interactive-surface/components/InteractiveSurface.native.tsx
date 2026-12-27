import { useCallback, useContext, useMemo } from "react";
import { Pressable } from "react-native";

import {
  NativeFlowContext,
  NativeFlowResolver,
  composeRefs,
  useControlRegistration,
  useMvcController,
  useNativePress,
} from "@voloux/ui/core";
import { useHaptics } from "@voloux/ui/motion";

import { useSurfaceVariables } from "../../../hooks/use-surface-variables/index.js";
import { useVolouxContext } from "../../../hooks/use-voloux-context/index.js";
import { NativeSurfaceStyleNormalizer } from "../../../utils/native_surface_style_normalizer.js";
import { SurfaceFrame } from "../../surface-frame/components/SurfaceFrame.native.js";
import { InteractiveSurfaceController } from "../controllers/interactive_surface_controller.js";

import type { ReactElement } from "react";
import type { AccessibilityState, PressableProps, ViewStyle } from "react-native";

import type { InteractiveSurfaceProps } from "../types/interactive_surface_props.js";
import type { InteractiveSurfaceState } from "../types/interactive_surface_state.js";

export function InteractiveSurface(props: InteractiveSurfaceProps): ReactElement {
  useControlRegistration();
  const { config, activeTokens } = useVolouxContext();
  const [surfaceState, surfaceController] = useMvcController<
    InteractiveSurfaceState,
    InteractiveSurfaceController
  >(() => new InteractiveSurfaceController());

  const isDisabled = props.disabled === true || props.loading === true;
  const derivedState = InteractiveSurfaceController.deriveInteractionState(
    props.disabled,
    props.loading,
    surfaceState.hovered,
    surfaceState.pressed,
  );

  const { onHoverChange, onFocusChange, onPress } = props;
  const { visibility: focusVisibility } = config.interaction.focusRing;
  const haptics = useHaptics(config.interaction.haptics);

  const handleHoverIn = useCallback((): void => {
    surfaceController.handlePointerEnter(isDisabled, onHoverChange);
  }, [surfaceController, isDisabled, onHoverChange]);

  const handleHoverOut = useCallback((): void => {
    surfaceController.handleHoverOut(onHoverChange);
  }, [surfaceController, onHoverChange]);

  const handlePressIn = useCallback((): void => {
    if (!surfaceController.handlePressDown(isDisabled)) {
      return;
    }
    haptics.trigger("impactLight");
  }, [surfaceController, isDisabled, haptics]);

  const handlePressOut = useCallback((): void => {
    surfaceController.handlePressUp();
  }, [surfaceController]);

  const handleFocus = useCallback((): void => {
    surfaceController.handleFocus(isDisabled, focusVisibility, onFocusChange);
  }, [surfaceController, isDisabled, focusVisibility, onFocusChange]);

  const handleBlur = useCallback((): void => {
    surfaceController.handleBlur(onFocusChange);
  }, [surfaceController, onFocusChange]);

  const handlePress = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    if (onPress !== undefined) {
      onPress();
    }
  }, [isDisabled, onPress]);

  const press = useNativePress({
    onPress: isDisabled ? undefined : handlePress,
    onPressIn: handlePressIn,
    onPressOut: handlePressOut,
  });
  const assignRef = useMemo(() => composeRefs(press.attachNode, props.ref), [press, props.ref]);

  const { block, style } = props;
  const { frameStyle, outerStyle } = useMemo(() => {
    const split = InteractiveSurfaceController.splitNativeStyles(style);
    return {
      frameStyle: split.frameStyle,
      outerStyle: InteractiveSurfaceController.resolveNativeOuterStyle(split, block),
    };
  }, [style, block]);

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

  const surfaceVariables = useSurfaceVariables();
  const flow = useContext(NativeFlowContext);
  const resolvedPressableStyle = useMemo<ViewStyle>(
    () => NativeSurfaceStyleNormalizer.normalize(outerStyle, surfaceVariables, flow),
    [outerStyle, surfaceVariables, flow],
  );

  return (
    <Pressable
      ref={assignRef}
      {...rippleProps}
      {...press.handlers}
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
      style={resolvedPressableStyle}
      testID={props.testID}
    >
      <NativeFlowContext value={NativeFlowResolver.resolve(outerStyle, flow)}>
        <SurfaceFrame
          distinct={props.distinct}
          emphasis={props.emphasis}
          fill={props.fill}
          focused={surfaceState.focusVisible}
          invalid={props.invalid}
          padding={props.padding}
          pointerAngle={props.pointerAngle}
          radius={props.radius}
          selected={props.selected}
          sheen={props.sheen}
          state={derivedState}
          style={frameStyle}
          tier={props.tier}
          tilt={props.tilt}
          tone={props.tone}
        >
          {props.children}
        </SurfaceFrame>
      </NativeFlowContext>
    </Pressable>
  );
}
