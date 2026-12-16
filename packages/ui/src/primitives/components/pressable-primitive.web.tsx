import { useCallback, useEffect, useMemo, useRef } from "react";

import type { CSSProperties, KeyboardEvent, MouseEvent, PointerEvent, ReactElement } from "react";

import type { PressablePrimitiveProps } from "../types/pressable-primitive-props.js";

const LONG_PRESS_MS = 500;

export function PressablePrimitive(props: PressablePrimitiveProps): ReactElement {
  const {
    ref,
    href,
    target,
    rel,
    disabled,
    ariaDisabled,
    ariaBusy,
    type,
    role,
    ariaLabel,
    ariaPressed,
    ariaExpanded,
    ariaSelected,
    ariaChecked,
    ariaHasPopup,
    ariaControls,
    ariaDescribedBy,
    ariaCurrent,
    tabIndex,
    id,
    testId,
    suppressDefaultFocusRing,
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

  const isDisabled = disabled === true;
  const isEffectivelyDisabled = isDisabled || ariaDisabled === true;
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef(false);
  const isPressedRef = useRef(false);

  const clearLongPressTimer = useCallback((): void => {
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearLongPressTimer, [clearLongPressTimer]);

  const assignRef = useCallback(
    (node: HTMLElement | null): void => {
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
      if (isEffectivelyDisabled) {
        event.preventDefault();
        return;
      }
      if (longPressFiredRef.current) {
        longPressFiredRef.current = false;
        return;
      }
      onPress?.();
    },
    [isEffectivelyDisabled, onPress],
  );

  const startPress = useCallback((): void => {
    longPressFiredRef.current = false;
    isPressedRef.current = true;
    onPressIn?.();
    if (onLongPress !== undefined) {
      clearLongPressTimer();
      longPressTimerRef.current = setTimeout(() => {
        longPressFiredRef.current = true;
        onLongPress();
      }, LONG_PRESS_MS);
    }
  }, [onPressIn, onLongPress, clearLongPressTimer]);

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (isEffectivelyDisabled) {
        return;
      }
      // Only the primary button presses. A right/middle click opens a native menu that swallows
      // the pointerup, which left the press state stuck and fired onLongPress under the menu.
      if (event.button > 0) {
        return;
      }
      startPress();
    },
    [isEffectivelyDisabled, startPress],
  );

  const handlePointerUp = useCallback((): void => {
    clearLongPressTimer();
    isPressedRef.current = false;
    if (isEffectivelyDisabled) {
      return;
    }
    onPressOut?.();
  }, [clearLongPressTimer, isEffectivelyDisabled, onPressOut]);

  const handlePointerCancel = useCallback((): void => {
    clearLongPressTimer();
    isPressedRef.current = false;
    if (isEffectivelyDisabled) {
      return;
    }
    onPressOut?.();
  }, [clearLongPressTimer, isEffectivelyDisabled, onPressOut]);

  const handlePointerLeave = useCallback((): void => {
    clearLongPressTimer();
    if (isPressedRef.current) {
      isPressedRef.current = false;
      if (!isEffectivelyDisabled) {
        onPressOut?.();
      }
    }
    onHoverOut?.();
  }, [clearLongPressTimer, isEffectivelyDisabled, onHoverOut, onPressOut]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>): void => {
      onKeyDown?.(event);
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
    [onKeyDown, isEffectivelyDisabled, href, onPress, type],
  );

  const showDefaultFocusRing = suppressDefaultFocusRing !== true && style?.outline === undefined;
  const isLink = href !== undefined;

  const computedStyle: CSSProperties = useMemo(() => {
    const base: CSSProperties = isLink
      ? { cursor: isEffectivelyDisabled ? "not-allowed" : "pointer", userSelect: "none" }
      : {
          font: "inherit",
          color: "inherit",
          appearance: "none",
          margin: 0,
          padding: 0,
          border: "none",
          background: "none",
          textAlign: "inherit",
          letterSpacing: "inherit",
          cursor: isEffectivelyDisabled ? "not-allowed" : "pointer",
          userSelect: "none",
        };
    if (suppressDefaultFocusRing === true) {
      base.outline = "none";
    }
    if (style !== undefined) {
      const merged: CSSProperties = { ...base, ...style };
      if (typeof style.lineHeight === "number" && style.lineHeight > 4) {
        merged.lineHeight = `${String(style.lineHeight)}px`;
      }
      return merged;
    }
    return base;
  }, [isEffectivelyDisabled, isLink, suppressDefaultFocusRing, style]);

  const computedRel = target === "_blank" && rel === undefined ? "noopener noreferrer" : rel;

  if (isLink) {
    return (
      <a
        aria-busy={ariaBusy === true ? true : undefined}
        aria-checked={ariaChecked}
        aria-controls={ariaControls}
        aria-current={ariaCurrent}
        aria-describedby={ariaDescribedBy}
        aria-disabled={isEffectivelyDisabled ? true : undefined}
        aria-expanded={ariaExpanded}
        aria-haspopup={ariaHasPopup}
        aria-label={ariaLabel}
        aria-pressed={ariaPressed}
        aria-selected={ariaSelected}
        data-testid={testId}
        data-vx-pressable={showDefaultFocusRing ? "true" : undefined}
        href={isEffectivelyDisabled ? undefined : href}
        id={id}
        onBlur={onBlur}
        onClick={handleClick}
        onFocus={onFocus}
        onKeyDown={handleKeyDown}
        onPointerCancel={handlePointerCancel}
        onPointerDown={handlePointerDown}
        onPointerEnter={onHoverIn}
        onPointerLeave={handlePointerLeave}
        onPointerUp={handlePointerUp}
        ref={assignRef}
        rel={computedRel}
        role={role}
        style={computedStyle}
        tabIndex={isDisabled ? -1 : tabIndex}
        target={target}
      >
        {children}
      </a>
    );
  }

  const sharedButtonProps = {
    "aria-busy": ariaBusy === true ? true : undefined,
    "aria-checked": ariaChecked,
    "aria-controls": ariaControls,
    "aria-current": ariaCurrent,
    "aria-describedby": ariaDescribedBy,
    "aria-disabled": ariaDisabled === true ? true : undefined,
    "aria-expanded": ariaExpanded,
    "aria-haspopup": ariaHasPopup,
    "aria-label": ariaLabel,
    "aria-pressed": ariaPressed,
    "aria-selected": ariaSelected,
    "data-testid": testId,
    "data-vx-pressable": showDefaultFocusRing ? "true" : undefined,
    disabled: isDisabled,
    id,
    onBlur,
    onClick: handleClick,
    onFocus,
    onKeyDown: handleKeyDown,
    onPointerCancel: handlePointerCancel,
    onPointerDown: handlePointerDown,
    onPointerEnter: onHoverIn,
    onPointerLeave: handlePointerLeave,
    onPointerUp: handlePointerUp,
    role,
    style: computedStyle,
    tabIndex,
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
