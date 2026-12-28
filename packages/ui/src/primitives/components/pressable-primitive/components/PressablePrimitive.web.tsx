import { useCallback, useContext, useEffect, useMemo, useRef } from "react";

import { InputModalityController, NestedEventGuard, useMvcController } from "@voloux/ui/core";
import { VolouxContext } from "@voloux/ui/surface";

import { SlotPrimitive } from "../../slot-primitive/components/SlotPrimitive.web.js";
import { PressablePrimitiveController } from "../controllers/pressable_primitive_controller.js";

import type {
  CSSProperties,
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactElement,
} from "react";

import type { PressablePrimitiveProps } from "../types/pressable_primitive_props.js";
import type { PressablePrimitiveState } from "../types/pressable_primitive_state.js";

export function PressablePrimitive(props: PressablePrimitiveProps): ReactElement {
  const {
    ref,
    href,
    target,
    rel,
    disabled,
    accessibleDisabled,
    ariaDisabled,
    ariaBusy,
    type,
    hitSlop,
    expandHitTarget,
    role,
    ariaLabel,
    ariaLabelledBy,
    ariaPressed,
    ariaExpanded,
    ariaSelected,
    ariaChecked,
    ariaHasPopup,
    ariaControls,
    ariaActiveDescendant,
    ariaDescribedBy,
    ariaErrorMessage,
    ariaInvalid,
    ariaRequired,
    ariaCurrent,
    tabIndex,
    id,
    className,
    dataAttributes,
    translate,
    render,
    passive,
    testId,
    suppressDefaultFocusRing,
    focusRing = "outside",
    style,
    onPress,
    onPressIn,
    onPressOut,
    onLongPress,
    onHoverIn,
    onHoverOut,
    onFocus,
    onBlur,
    onKeyDown,
    children,
  } = props;

  const volouxCtx = useContext(VolouxContext);
  const dragSlopPx = volouxCtx?.config.interaction.press.dragSlopPx ?? 6;
  const syntheticMouseDelayMs =
    volouxCtx?.config.interaction.press.touchSyntheticMouseDelayMs ?? 500;
  const focusVisibility = volouxCtx?.config.interaction.focusRing.visibility ?? "keyboard-only";

  const [{ hasKeyboardFocus }, controller] = useMvcController<
    PressablePrimitiveState,
    PressablePrimitiveController
  >(() => new PressablePrimitiveController());
  // Browsers take the focus from a button that is disabled, so that the next key reaches nothing.
  // One that disables itself, such as "Next page" on the last page, keeps it until the user leaves.
  const isFocusKept = disabled === true && accessibleDisabled !== true && hasKeyboardFocus;
  const isNativeDisabled = disabled === true && accessibleDisabled !== true && !hasKeyboardFocus;
  const isAccessibleDisabled = accessibleDisabled === true || ariaDisabled === true || isFocusKept;
  const isEffectivelyDisabled = PressablePrimitiveController.isEffectivelyDisabled(
    disabled,
    isAccessibleDisabled,
  );
  const nodeRef = useRef<HTMLElement | null>(null);
  const pressOriginRef = useRef<{
    readonly x: number;
    readonly y: number;
    readonly pointerType: string;
  } | null>(null);
  const cancelledByDragRef = useRef(false);
  /** Whether the next click ends a press that has started on this element. */
  const hasStartedPressRef = useRef(false);
  const isUnderRestingPointerRef = useRef(false);
  const dragCancelResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => (): void => {
      if (dragCancelResetTimerRef.current !== null) {
        clearTimeout(dragCancelResetTimerRef.current);
        dragCancelResetTimerRef.current = null;
      }
    },
    [],
  );

  const assignRef = useCallback(
    (node: HTMLElement | null): void => {
      nodeRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const handleClick = useCallback(
    (event: MouseEvent<HTMLElement>): void => {
      if (NestedEventGuard.isFromControl(event)) {
        return;
      }
      const hasStartedPress = hasStartedPressRef.current;
      hasStartedPressRef.current = false;
      if (isEffectivelyDisabled) {
        event.preventDefault();
        return;
      }
      if (cancelledByDragRef.current) {
        if (dragCancelResetTimerRef.current !== null) {
          clearTimeout(dragCancelResetTimerRef.current);
          dragCancelResetTimerRef.current = null;
        }
        cancelledByDragRef.current = false;
        // A drag released outside the element never produces a click, so the flag can outlive it.
        // Keyboard and screen-reader activation (`detail` 0) is never part of a drag.
        if (event.detail > 0) {
          event.preventDefault();
          return;
        }
      }
      // When a finger presses something that disappears at once, such as a backdrop, the browser
      // clicks what lies behind it.
      if (
        event.detail > 0 &&
        !hasStartedPress &&
        InputModalityController.isSyntheticMouseEvent(syntheticMouseDelayMs)
      ) {
        event.preventDefault();
        return;
      }
      // No click follows a long press that is released beside the element. The next one is meant
      // when it comes from a screen reader.
      if (controller.consumeLongPressFired() && event.detail > 0) {
        return;
      }
      onPress?.();
    },
    [controller, isEffectivelyDisabled, onPress, syntheticMouseDelayMs],
  );

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (isEffectivelyDisabled) {
        return;
      }
      if (NestedEventGuard.isFromControl(event)) {
        // Browsers click the element around both when such a press ends beside the control.
        cancelledByDragRef.current = true;
        return;
      }
      // Only the primary button presses. A right/middle click opens a native menu that swallows
      // the pointerup, which left the press state stuck and fired onLongPress under the menu.
      if (event.button > 0) {
        return;
      }
      if (
        event.pointerType === "mouse" &&
        InputModalityController.isSyntheticMouseEvent(syntheticMouseDelayMs)
      ) {
        return;
      }
      if (dragCancelResetTimerRef.current !== null) {
        clearTimeout(dragCancelResetTimerRef.current);
        dragCancelResetTimerRef.current = null;
      }
      cancelledByDragRef.current = false;
      hasStartedPressRef.current = true;
      pressOriginRef.current = {
        x: event.clientX,
        y: event.clientY,
        pointerType: event.pointerType,
      };
      if (nodeRef.current !== null) {
        nodeRef.current.dataset.pressed = "true";
      }
      controller.startPress(onPressIn, onLongPress);
    },
    [controller, isEffectivelyDisabled, onLongPress, onPressIn, syntheticMouseDelayMs],
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (isUnderRestingPointerRef.current) {
        isUnderRestingPointerRef.current = false;
        onHoverIn?.();
      }
      const origin = pressOriginRef.current;
      if (origin === null || dragSlopPx <= 0) {
        return;
      }
      const dx = event.clientX - origin.x;
      const dy = event.clientY - origin.y;
      if (Math.hypot(dx, dy) > dragSlopPx) {
        pressOriginRef.current = null;
        cancelledByDragRef.current = true;
        hasStartedPressRef.current = false;
        if (nodeRef.current !== null) {
          delete nodeRef.current.dataset.pressed;
        }
        controller.endPress(isEffectivelyDisabled, onPressOut);
      }
    },
    [controller, dragSlopPx, isEffectivelyDisabled, onHoverIn, onPressOut],
  );

  const handlePointerUp = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (event.pointerType === "touch") {
        InputModalityController.recordTouchEnd();
      }
      pressOriginRef.current = null;
      if (cancelledByDragRef.current) {
        if (dragCancelResetTimerRef.current !== null) {
          clearTimeout(dragCancelResetTimerRef.current);
        }
        dragCancelResetTimerRef.current = setTimeout(() => {
          cancelledByDragRef.current = false;
          dragCancelResetTimerRef.current = null;
        }, 0);
      }
      if (nodeRef.current !== null) {
        delete nodeRef.current.dataset.pressed;
      }
      controller.endPress(isEffectivelyDisabled, onPressOut);
    },
    [controller, isEffectivelyDisabled, onPressOut],
  );

  const handlePointerCancel = useCallback((): void => {
    pressOriginRef.current = null;
    hasStartedPressRef.current = false;
    if (cancelledByDragRef.current) {
      if (dragCancelResetTimerRef.current !== null) {
        clearTimeout(dragCancelResetTimerRef.current);
      }
      dragCancelResetTimerRef.current = setTimeout(() => {
        cancelledByDragRef.current = false;
        dragCancelResetTimerRef.current = null;
      }, 0);
    }
    if (nodeRef.current !== null) {
      delete nodeRef.current.dataset.pressed;
    }
    controller.endPress(isEffectivelyDisabled, onPressOut);
  }, [controller, isEffectivelyDisabled, onPressOut]);

  const handleContextMenu = useCallback((): void => {
    // A click with Ctrl on a Mac is a press of the primary button, but its release goes to the
    // menu. A finger that is held down stays on the element.
    if (pressOriginRef.current?.pointerType === "mouse") {
      handlePointerCancel();
    }
  }, [handlePointerCancel]);

  const handlePointerEnter = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (event.pointerType === "touch") {
        return;
      }
      // A row that the keyboard scrolls under a resting mouse is hovered once the mouse moves.
      isUnderRestingPointerRef.current = !InputModalityController.trackPointer(event);
      if (!isUnderRestingPointerRef.current) {
        onHoverIn?.();
      }
    },
    [onHoverIn],
  );

  const handlePointerLeave = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (event.pointerType === "touch") {
        return;
      }
      pressOriginRef.current = null;
      if (nodeRef.current !== null) {
        delete nodeRef.current.dataset.pressed;
      }
      const wasHovered = !isUnderRestingPointerRef.current;
      isUnderRestingPointerRef.current = false;
      controller.leavePress(isEffectivelyDisabled, onPressOut, wasHovered ? onHoverOut : undefined);
    },
    [controller, isEffectivelyDisabled, onHoverOut, onPressOut],
  );

  const handleFocus = useCallback(
    (event: FocusEvent<HTMLElement>): void => {
      if (event.target !== event.currentTarget) {
        return;
      }
      const showRing =
        focusVisibility === "always" ||
        InputModalityController.shouldShowFocusVisible(event.target);
      if (nodeRef.current !== null) {
        if (showRing) {
          nodeRef.current.dataset.focusVisible = "true";
        } else {
          delete nodeRef.current.dataset.focusVisible;
        }
      }
      controller.setKeyboardFocus(
        InputModalityController.getModality() !== "pointer",
        isEffectivelyDisabled,
      );
      onFocus?.();
    },
    [controller, focusVisibility, isEffectivelyDisabled, onFocus],
  );

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLElement>): void => {
      if (event.target !== event.currentTarget) {
        return;
      }
      if (nodeRef.current !== null) {
        delete nodeRef.current.dataset.focusVisible;
      }
      controller.setKeyboardFocus(false, isEffectivelyDisabled);
      onBlur?.();
    },
    [controller, isEffectivelyDisabled, onBlur],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>): void => {
      // Something inside of the element has the focus, such as a link in the label of a check box.
      if (event.target !== event.currentTarget) {
        return;
      }
      controller.setKeyboardFocus(true, isEffectivelyDisabled);
      if (!isFocusKept) {
        onKeyDown?.(event);
      }
      if (isEffectivelyDisabled) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
        }
        return;
      }
      // A consumer that handled the key in its own onKeyDown (and said so with preventDefault)
      // owns the activation; pressing again here would run the action twice.
      if (event.defaultPrevented) {
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        if (href === undefined) {
          // Submit/reset buttons keep their native activation (Enter on keydown, Space on keyup):
          // it raises the click that both calls onPress and submits or resets the form.
          if (type === "submit" || type === "reset") {
            return;
          }
          event.preventDefault();
          // A held Space auto-repeats keydown; a native button activates once, on release.
          if (event.key === " " && event.repeat) {
            return;
          }
          onPress?.();
        } else if (event.key === " ") {
          event.preventDefault();
          if (event.repeat) {
            return;
          }
          onPress?.();
        }
      }
    },
    [controller, onKeyDown, isEffectivelyDisabled, isFocusKept, href, onPress, type],
  );

  const safeHref = PressablePrimitiveController.sanitizeHref(href);
  const showDefaultFocusRing =
    suppressDefaultFocusRing !== true &&
    style?.outline === undefined &&
    style?.outlineStyle === undefined;
  const isLink = href !== undefined;
  // Safari focuses a button or link that is clicked, and stops there with Tab, only when it has a
  // tab index. So does every browser with a link whose address is gone because it is disabled.
  // An app's own element stays as it is, since it may be a label.
  const ownTabIndex = tabIndex ?? (render === undefined || isLink ? 0 : undefined);
  const hitExpansion = PressablePrimitiveController.resolveHitExpansion(expandHitTarget, hitSlop);

  const computedStyle: CSSProperties = useMemo(
    () =>
      PressablePrimitiveController.resolveWebStyle(
        style,
        isLink,
        isEffectivelyDisabled,
        suppressDefaultFocusRing,
      ),
    [isEffectivelyDisabled, isLink, suppressDefaultFocusRing, style],
  );

  const computedRel = PressablePrimitiveController.resolveRel(target, rel);

  const commonDataProps: Record<string, unknown> = {
    ...dataAttributes,
    "data-disabled": isEffectivelyDisabled ? "true" : undefined,
    "data-testid": testId,
    "data-vx-focus-ring": showDefaultFocusRing ? focusRing : undefined,
    "data-vx-hit-expand": hitExpansion,
    "data-vx-pressable": showDefaultFocusRing ? "true" : undefined,
  };

  if (passive === true) {
    return (
      <SlotPrimitive
        ref={assignRef}
        render={render ?? <span />}
        slotProps={{ style: PressablePrimitiveController.PASSIVE_STYLE }}
      >
        {children}
      </SlotPrimitive>
    );
  }

  if (render !== undefined) {
    const slotProps: Record<string, unknown> = {
      ...commonDataProps,
      "aria-activedescendant": ariaActiveDescendant,
      "aria-busy": ariaBusy === true ? true : undefined,
      "aria-checked": ariaChecked,
      "aria-controls": ariaControls,
      "aria-current": ariaCurrent,
      "aria-describedby": ariaDescribedBy,
      "aria-disabled": isEffectivelyDisabled ? true : undefined,
      "aria-errormessage": ariaErrorMessage,
      "aria-expanded": ariaExpanded,
      "aria-haspopup": ariaHasPopup,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      "aria-pressed": ariaPressed,
      "aria-selected": ariaSelected,
      className,
      href: isLink && !isEffectivelyDisabled ? safeHref : undefined,
      id,
      onBlur: handleBlur,
      onClick: handleClick,
      onContextMenu: handleContextMenu,
      onFocus: handleFocus,
      onKeyDown: handleKeyDown,
      onPointerCancel: handlePointerCancel,
      onPointerDown: handlePointerDown,
      onPointerEnter: handlePointerEnter,
      onPointerLeave: handlePointerLeave,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      rel: isLink ? computedRel : undefined,
      role,
      style: computedStyle,
      tabIndex: isNativeDisabled ? -1 : ownTabIndex,
      target: isLink ? target : undefined,
      translate,
    };
    return (
      <SlotPrimitive ref={assignRef} render={render} slotProps={slotProps}>
        {children}
      </SlotPrimitive>
    );
  }

  if (isLink) {
    return (
      <a
        {...commonDataProps}
        aria-busy={ariaBusy === true ? true : undefined}
        aria-checked={ariaChecked}
        aria-controls={ariaControls}
        aria-current={ariaCurrent}
        aria-describedby={ariaDescribedBy}
        aria-disabled={isEffectivelyDisabled ? true : undefined}
        aria-errormessage={ariaErrorMessage}
        aria-expanded={ariaExpanded}
        aria-haspopup={ariaHasPopup}
        aria-invalid={ariaInvalid === true ? true : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-pressed={ariaPressed}
        aria-required={ariaRequired === true ? true : undefined}
        aria-selected={ariaSelected}
        className={className}
        href={isEffectivelyDisabled ? undefined : safeHref}
        id={id}
        onBlur={handleBlur}
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        onPointerCancel={handlePointerCancel}
        onPointerDown={handlePointerDown}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        ref={assignRef}
        rel={computedRel}
        role={role}
        style={computedStyle}
        tabIndex={isNativeDisabled ? -1 : ownTabIndex}
        target={target}
        translate={translate}
      >
        {children}
      </a>
    );
  }

  const sharedButtonProps = {
    ...commonDataProps,
    "aria-activedescendant": ariaActiveDescendant,
    "aria-busy": ariaBusy === true ? true : undefined,
    "aria-checked": ariaChecked,
    "aria-controls": ariaControls,
    "aria-current": ariaCurrent,
    "aria-describedby": ariaDescribedBy,
    "aria-disabled": isAccessibleDisabled ? true : undefined,
    "aria-errormessage": ariaErrorMessage,
    "aria-expanded": ariaExpanded,
    "aria-haspopup": ariaHasPopup,
    "aria-invalid": ariaInvalid === true ? true : undefined,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-pressed": ariaPressed,
    "aria-required": ariaRequired === true ? true : undefined,
    "aria-selected": ariaSelected,
    className,
    disabled: isNativeDisabled,
    id,
    onBlur: handleBlur,
    onClick: handleClick,
    onContextMenu: handleContextMenu,
    onFocus: handleFocus,
    onKeyDown: handleKeyDown,
    onPointerCancel: handlePointerCancel,
    onPointerDown: handlePointerDown,
    onPointerEnter: handlePointerEnter,
    onPointerLeave: handlePointerLeave,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    role,
    style: computedStyle,
    tabIndex: isNativeDisabled ? tabIndex : ownTabIndex,
    translate,
  };

  if (type === "submit") {
    return (
      <button {...sharedButtonProps} ref={assignRef} type="submit">
        {children}
      </button>
    );
  }

  if (type === "reset") {
    return (
      <button {...sharedButtonProps} ref={assignRef} type="reset">
        {children}
      </button>
    );
  }

  return (
    <button {...sharedButtonProps} ref={assignRef} type="button">
      {children}
    </button>
  );
}
