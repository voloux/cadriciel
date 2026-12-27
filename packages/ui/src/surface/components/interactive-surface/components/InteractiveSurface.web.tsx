import { useCallback, useMemo, useRef } from "react";

import { InputModalityController, NestedEventGuard, useMvcController } from "@voloux/ui/core";
import { useHaptics } from "@voloux/ui/motion";

import { useVolouxContext } from "../../../hooks/use-voloux-context/index.js";
import { SurfaceFrame } from "../../surface-frame/components/SurfaceFrame.web.js";
import { InteractiveSurfaceController } from "../controllers/interactive_surface_controller.js";

import type { FocusEvent, KeyboardEvent, MouseEvent, PointerEvent, ReactElement } from "react";

import type { InteractiveSurfaceProps } from "../types/interactive_surface_props.js";
import type { InteractiveSurfaceState } from "../types/interactive_surface_state.js";

export function InteractiveSurface(props: InteractiveSurfaceProps): ReactElement {
  const { config } = useVolouxContext();
  const [surfaceState, surfaceController] = useMvcController<
    InteractiveSurfaceState,
    InteractiveSurfaceController
  >(() => new InteractiveSurfaceController());

  // `loading` and `accessibleDisabled` block activation without native `disabled` so the control
  // stays reachable via Tab and screen readers (e.g. for explanatory tooltips or busy status). So
  // does a control that the keyboard is on when it is disabled, until the focus leaves it.
  const isNativelyDisabled = props.disabled === true && props.accessibleDisabled !== true;
  const isEffectivelyDisabled = props.disabled === true || props.accessibleDisabled === true;
  const isDisabled = isEffectivelyDisabled || props.loading === true;
  const derivedState = InteractiveSurfaceController.deriveInteractionState(
    isEffectivelyDisabled,
    props.loading,
    surfaceState.hovered,
    surfaceState.pressed,
  );

  const { onHoverChange, onFocusChange, onPress, ref } = props;
  const { magnetism } = config.interaction.hover;
  const { effect: pressEffect, dragSlopPx, touchSyntheticMouseDelayMs } = config.interaction.press;
  const { visibility: focusVisibility } = config.interaction.focusRing;
  const { audio } = config.interaction;
  const { reducedMotion, durationScale } = config.motion;
  const haptics = useHaptics(config.interaction.haptics);
  const pressOriginRef = useRef<{
    readonly x: number;
    readonly y: number;
    readonly pointerType: string;
  } | null>(null);
  const cancelledByDragRef = useRef(false);

  const rippleDurationMs = Math.round(450 * Math.max(0.25, durationScale));

  const handlePointerEnter = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      if (event.pointerType === "touch") {
        return;
      }
      surfaceController.handlePointerEnter(isDisabled, onHoverChange);
    },
    [surfaceController, isDisabled, onHoverChange],
  );

  const handlePointerLeave = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      if (event.pointerType === "touch") {
        return;
      }
      pressOriginRef.current = null;
      surfaceController.handlePointerLeave(onHoverChange);
    },
    [surfaceController, onHoverChange],
  );

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      // Only the primary button presses. A right or middle click opens a native menu that swallows
      // the pointerup and would leave the surface stuck in its pressed state.
      if (event.button > 0) {
        return;
      }
      if (NestedEventGuard.isFromControl(event)) {
        // Browsers click the element around both when such a press ends beside the control.
        cancelledByDragRef.current = true;
        return;
      }
      if (
        event.pointerType === "mouse" &&
        InputModalityController.isSyntheticMouseEvent(touchSyntheticMouseDelayMs)
      ) {
        return;
      }
      if (!surfaceController.handlePressDown(isDisabled)) {
        return;
      }
      cancelledByDragRef.current = false;
      pressOriginRef.current = {
        x: event.clientX,
        y: event.clientY,
        pointerType: event.pointerType,
      };
      if (pressEffect === "ripple" && reducedMotion !== "instant") {
        surfaceController.spawnRipple(
          event.clientX,
          event.clientY,
          event.currentTarget.getBoundingClientRect(),
          rippleDurationMs,
        );
      }
      if (audio !== "none") {
        InteractiveSurfaceController.playAudioTick(audio);
      }
      haptics.trigger("impactLight");
    },
    [
      surfaceController,
      isDisabled,
      pressEffect,
      reducedMotion,
      rippleDurationMs,
      audio,
      haptics,
      touchSyntheticMouseDelayMs,
    ],
  );

  const handlePointerUp = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      if (event.pointerType === "touch") {
        InputModalityController.recordTouchEnd();
      }
      pressOriginRef.current = null;
      surfaceController.handlePressUp();
    },
    [surfaceController],
  );

  const handleContextMenu = useCallback((): void => {
    // A click with Ctrl on a Mac is a press of the primary button, but its release goes to the
    // menu. A finger that is held down stays on the element.
    if (pressOriginRef.current?.pointerType === "mouse") {
      pressOriginRef.current = null;
      surfaceController.handlePressUp();
    }
  }, [surfaceController]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>): void => {
      if (event.target === event.currentTarget) {
        surfaceController.handleKeyDown(isDisabled, event.key);
      }
    },
    [surfaceController, isDisabled],
  );

  const handleKeyUp = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>): void => {
      surfaceController.handleKeyUp(event.key);
    },
    [surfaceController],
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      const origin = pressOriginRef.current;
      if (origin !== null && dragSlopPx > 0) {
        const dx = event.clientX - origin.x;
        const dy = event.clientY - origin.y;
        if (Math.hypot(dx, dy) > dragSlopPx) {
          pressOriginRef.current = null;
          cancelledByDragRef.current = true;
          surfaceController.handlePressUp();
        }
      }
      if (isDisabled || magnetism <= 0 || reducedMotion === "instant") {
        return;
      }
      surfaceController.scheduleMagnetMove(
        event.clientX,
        event.clientY,
        event.currentTarget.getBoundingClientRect(),
        magnetism,
      );
    },
    [surfaceController, isDisabled, magnetism, reducedMotion, dragSlopPx],
  );

  const handleFocus = useCallback(
    (event: FocusEvent<HTMLButtonElement>): void => {
      if (event.target === event.currentTarget) {
        surfaceController.handleFocus(
          isNativelyDisabled,
          focusVisibility,
          onFocusChange,
          event.target,
        );
      }
    },
    [surfaceController, isNativelyDisabled, focusVisibility, onFocusChange],
  );

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLButtonElement>): void => {
      if (event.target === event.currentTarget) {
        surfaceController.handleBlur(onFocusChange);
      }
    },
    [surfaceController, onFocusChange],
  );

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      if (NestedEventGuard.isFromControl(event)) {
        return;
      }
      // A drag released outside the element never produces a click, so the flag can still be set
      // when the next activation comes from a keyboard or screen reader (`detail` 0). Only a pointer
      // click belongs to the drag that was cancelled.
      const wasDrag = cancelledByDragRef.current && event.detail > 0;
      cancelledByDragRef.current = false;
      if (isDisabled || wasDrag) {
        return;
      }
      onPress?.();
    },
    [isDisabled, onPress],
  );

  const assignRef = useCallback(
    (node: HTMLButtonElement | null): void => {
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const layout = useMemo(
    () => InteractiveSurfaceController.splitWebStyles(props.style, props.block),
    [props.style, props.block],
  );

  const buttonResetStyle = useMemo(
    () =>
      InteractiveSurfaceController.buildButtonResetStyle(
        layout,
        isNativelyDisabled,
        props.loading === true,
        surfaceState.magnetOffset,
        magnetism,
        reducedMotion,
        durationScale,
        surfaceState.hovered,
      ),
    [
      layout,
      isNativelyDisabled,
      props.loading,
      surfaceState.magnetOffset,
      magnetism,
      reducedMotion,
      durationScale,
      surfaceState.hovered,
    ],
  );

  const frameStyle = useMemo(
    () => InteractiveSurfaceController.buildFrameStyle(layout, pressEffect),
    [layout, pressEffect],
  );

  const role = props.accessibilityRole ?? "button";
  const explicitRole = role !== "button" ? role : undefined;
  const ariaSelected = role === "tab" ? props.selected : undefined;
  const ariaChecked =
    role === "checkbox" || role === "switch" || role === "radio" ? props.selected : undefined;
  const ariaPressed = role === "button" ? props.selected : undefined;
  const isOutOfReach = isNativelyDisabled && !surfaceState.hasKeyboardFocus;

  return (
    <button
      ref={assignRef}
      aria-busy={props.loading === true ? true : undefined}
      aria-checked={ariaChecked}
      aria-disabled={isDisabled ? true : undefined}
      aria-invalid={props.invalid === true ? true : undefined}
      aria-label={props.accessibilityLabel}
      aria-pressed={ariaPressed}
      aria-selected={ariaSelected}
      className={props.className}
      data-disabled={isEffectivelyDisabled ? "true" : undefined}
      data-focus-visible={surfaceState.focusVisible ? "true" : undefined}
      data-pressed={surfaceState.pressed ? "true" : undefined}
      data-testid={props.testID}
      data-vx-hit-expand={props.expandHitTarget === true ? "true" : undefined}
      data-vx-interactive="true"
      data-vx-state={derivedState}
      disabled={isOutOfReach}
      id={props.id}
      onBlur={handleBlur}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onPointerCancel={handlePointerUp}
      onPointerDown={handlePointerDown}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      role={explicitRole}
      style={buttonResetStyle}
      // Safari focuses a button that is clicked, and stops there with Tab, only when it has one.
      tabIndex={isOutOfReach ? undefined : 0}
      type="button"
    >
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
        {surfaceState.ripples.map((item) => (
          <span
            key={item.id}
            aria-hidden="true"
            data-vx-ripple="true"
            onAnimationEnd={() => {
              surfaceController.removeRipple(item.id);
            }}
            style={{
              position: "absolute",
              left: item.x - item.size / 2,
              top: item.y - item.size / 2,
              width: item.size,
              height: item.size,
              borderRadius: "50%",
              backgroundColor: "currentColor",
              pointerEvents: "none",
              animation: `vx-ripple ${rippleDurationMs}ms ease-out forwards`,
            }}
          />
        ))}
        {props.children}
      </SurfaceFrame>
    </button>
  );
}
