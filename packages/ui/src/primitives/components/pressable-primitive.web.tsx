import { useCallback, useEffect, useMemo, useRef } from "react";

import type { CSSProperties, KeyboardEvent, MouseEvent, ReactElement } from "react";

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

  const handlePointerDown = useCallback((): void => {
    if (isEffectivelyDisabled) {
      return;
    }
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
  }, [isEffectivelyDisabled, onPressIn, onLongPress, clearLongPressTimer]);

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
      if (event.key === "Enter" || event.key === " ") {
        if (href === undefined) {
          if (event.key === "Enter" && (type === "submit" || type === "reset")) {
            return;
          }
          event.preventDefault();
          onPress?.();
        } else if (event.key === " ") {
          event.preventDefault();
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
