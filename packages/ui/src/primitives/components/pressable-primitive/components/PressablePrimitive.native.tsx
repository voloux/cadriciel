import { useCallback, useContext, useMemo, useState } from "react";
import { Linking, Pressable } from "react-native";

import {
  NativeFlowContext,
  composeRefs,
  useControlRegistration,
  useNativePress,
} from "@voloux/ui/core";
import { ContentLayout, VolouxContext, useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { PressablePrimitiveController } from "../controllers/pressable_primitive_controller.js";

import type { ReactElement } from "react";
import type { AccessibilityRole, LayoutChangeEvent, ViewStyle } from "react-native";

import type { PressablePrimitiveProps } from "../types/pressable_primitive_props.js";

export function PressablePrimitive(props: PressablePrimitiveProps): ReactElement {
  const {
    ref,
    href,
    disabled,
    ariaDisabled,
    ariaBusy,
    hitSlop,
    expandHitTarget,
    role,
    ariaLabel,
    ariaLabelledBy,
    ariaPressed,
    ariaExpanded,
    ariaSelected,
    ariaChecked,
    id,
    testId,
    passive,
    style,
    onPress,
    onPressIn,
    onPressOut,
    onLongPress,
    onHoverIn,
    onHoverOut,
    onFocus,
    onBlur,
    children,
  } = props;

  const isPassive = passive === true;
  useControlRegistration(!isPassive);

  const isEffectivelyDisabled = PressablePrimitiveController.isEffectivelyDisabled(
    disabled,
    ariaDisabled,
  );

  const a11y = useMemo(
    () =>
      PressablePrimitiveController.buildNativeAccessibility({
        role,
        href,
        ariaLabel,
        disabled,
        ariaDisabled,
        ariaBusy,
        ariaSelected,
        ariaPressed,
        ariaChecked,
        ariaExpanded,
      }),
    [
      role,
      href,
      ariaLabel,
      disabled,
      ariaDisabled,
      ariaBusy,
      ariaSelected,
      ariaPressed,
      ariaChecked,
      ariaExpanded,
    ],
  );

  const handlePress = useCallback((): void => {
    if (isEffectivelyDisabled) {
      return;
    }
    onPress?.();
    const safeHref = PressablePrimitiveController.sanitizeHref(href);
    if (PressablePrimitiveController.shouldOpenNativeUrl(safeHref) && safeHref !== undefined) {
      void PressablePrimitiveController.openNativeUrlSafely(safeHref, async (url) =>
        Linking.openURL(url),
      );
    }
  }, [isEffectivelyDisabled, onPress, href]);

  const handlePressIn = useCallback((): void => {
    if (!isEffectivelyDisabled) {
      onPressIn?.();
    }
  }, [isEffectivelyDisabled, onPressIn]);

  const handlePressOut = useCallback((): void => {
    if (!isEffectivelyDisabled) {
      onPressOut?.();
    }
  }, [isEffectivelyDisabled, onPressOut]);

  const handleLongPress = useCallback((): void => {
    if (!isEffectivelyDisabled) {
      onLongPress?.();
    }
  }, [isEffectivelyDisabled, onLongPress]);

  const press = useNativePress({
    onPress: isEffectivelyDisabled ? undefined : handlePress,
    onPressIn: handlePressIn,
    onPressOut: handlePressOut,
  });
  const assignRef = useMemo(() => composeRefs(press.attachNode, ref), [press, ref]);

  const surfaceVariables = useSurfaceVariables();
  const flow = useContext(NativeFlowContext);
  const nativeStyle = useMemo<ViewStyle | undefined>(
    () => NativeStyleNormalizerController.normalizeFrameStyle(style, surfaceVariables, flow),
    [style, surfaceVariables, flow],
  );

  const context = useContext(VolouxContext);
  const [size, setSize] = useState<{ readonly width: number; readonly height: number }>();
  const growth = expandHitTarget === false || hitSlop !== undefined ? undefined : expandHitTarget;
  const handleLayout = useCallback((event: LayoutChangeEvent): void => {
    const { width, height } = event.nativeEvent.layout;
    setSize((last) => (last?.width === width && last.height === height ? last : { width, height }));
  }, []);
  const touchSlop = useMemo(
    () =>
      growth === undefined || size === undefined
        ? undefined
        : PressablePrimitiveController.resolveNativeHitSlop({
            expandHitTarget: growth,
            size,
            targetSize: context?.config.geometry.touchTargetMin ?? 44,
            direction: context?.direction ?? "ltr",
          }),
    [context, growth, size],
  );

  const accessibilityRole: AccessibilityRole | undefined = a11y.accessibilityRole;

  if (isPassive) {
    const { PASSIVE_STYLE } = PressablePrimitiveController;
    return (
      <Pressable accessible={false} disabled ref={ref} style={PASSIVE_STYLE}>
        <ContentLayout style={PASSIVE_STYLE}>{children}</ContentLayout>
      </Pressable>
    );
  }

  return (
    <Pressable
      {...press.handlers}
      accessibilityLabel={a11y.accessibilityLabel}
      accessibilityLabelledBy={ariaLabelledBy?.split(" ")}
      accessibilityRole={accessibilityRole}
      accessibilityState={a11y.accessibilityState}
      disabled={disabled === true}
      hitSlop={hitSlop ?? touchSlop}
      nativeID={id}
      onBlur={onBlur}
      onFocus={onFocus}
      onHoverIn={onHoverIn}
      onHoverOut={onHoverOut}
      onLayout={growth === undefined ? undefined : handleLayout}
      onLongPress={onLongPress !== undefined ? handleLongPress : undefined}
      onPress={handlePress}
      onPressIn={onPressIn !== undefined ? handlePressIn : undefined}
      onPressOut={onPressOut !== undefined ? handlePressOut : undefined}
      ref={assignRef}
      style={nativeStyle}
      testID={testId}
    >
      <ContentLayout style={style}>{children}</ContentLayout>
    </Pressable>
  );
}
