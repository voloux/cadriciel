import { useCallback, useContext, useEffect, useRef } from "react";

import { NativeScrollStyleResolver } from "@voloux/ui/core";
import { VolouxContext } from "@voloux/ui/surface";

import { DragOwnershipController } from "../../../controllers/drag_ownership_controller.js";
import { SlotPrimitive } from "../../slot-primitive/components/SlotPrimitive.web.js";
import { BoxController } from "../controllers/box_controller.js";
import { MousePressController } from "../controllers/mouse_press_controller.js";

import type { CSSProperties, ReactElement } from "react";

import type { BoxPointerEvent } from "../types/box_pointer_event.js";
import type { BoxProps } from "../types/box_props.js";

export function Box(props: BoxProps): ReactElement {
  const { ref, holdsTouch, onLostPointerCapture, onWheel, swipeDirections } = props;
  const { onPointerCancel, onPointerDown, onPointerLeave, onPointerMove, onPointerUp } = props;
  const scrollbar = useContext(VolouxContext)?.config.layout.scrollbar;
  const nodeRef = useRef<HTMLElement | null>(null);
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

  const Tag = props.as ?? "div";

  // React registers `wheel` as a passive listener, which silently ignores preventDefault(): the
  // page kept scrolling while a focused stepper, map, or cropper consumed the same wheel input.
  // The handler is therefore attached natively as non-passive, and only while one is provided.
  const onWheelRef = useRef(onWheel);
  useEffect(() => {
    onWheelRef.current = onWheel;
  }, [onWheel]);
  const hasWheelHandler = onWheel !== undefined;
  useEffect(() => {
    const node = nodeRef.current;
    if (node === null || !hasWheelHandler) {
      return undefined;
    }
    const handleWheel = (event: WheelEvent): void => {
      onWheelRef.current?.(event);
    };
    node.addEventListener("wheel", handleWheel, { passive: false });
    return (): void => {
      node.removeEventListener("wheel", handleWheel);
    };
  }, [hasWheelHandler, Tag]);

  // For the same reason, touches that must not scroll the page are listened to natively.
  const touchOptionsRef = useRef({ holdsTouch, swipeDirections });
  useEffect(() => {
    touchOptionsRef.current = { holdsTouch, swipeDirections };
  }, [holdsTouch, swipeDirections]);
  const watchesTouches = holdsTouch !== undefined || swipeDirections !== undefined;
  useEffect(() => {
    const node = nodeRef.current;
    if (node === null || !watchesTouches) {
      return undefined;
    }
    return DragOwnershipController.watchTouches(node, () => touchOptionsRef.current);
  }, [watchesTouches, Tag]);

  const handleLostPointerCapture = useCallback(
    (event: BoxPointerEvent): void => {
      if (DragOwnershipController.isOwnEvent(event)) {
        onLostPointerCapture?.(event);
      }
    },
    [onLostPointerCapture],
  );
  const handlePointerLeave = useCallback(
    (event: BoxPointerEvent): void => {
      if (!DragOwnershipController.isHeld(event)) {
        onPointerLeave?.(event);
      }
    },
    [onPointerLeave],
  );

  // Whoever hears a press, its moves, and its end handles a drag.
  const isDragged =
    onPointerDown !== undefined &&
    onPointerMove !== undefined &&
    (onPointerUp !== undefined || onPointerCancel !== undefined);
  const pressHandlersRef = useRef({ onPointerCancel, onPointerLeave, onPointerMove });
  useEffect(() => {
    pressHandlersRef.current = { onPointerCancel, onPointerLeave, onPointerMove };
  }, [onPointerCancel, onPointerLeave, onPointerMove]);
  const handleDragStart = (event: BoxPointerEvent): void => {
    onPointerDown?.(event);
    if (nodeRef.current !== null) {
      MousePressController.follow(nodeRef.current, event, () => pressHandlersRef.current);
    }
  };

  const ownStyle: CSSProperties | undefined = BoxController.resolveWebStyle(props.style);
  // iOS would open the preview of a link or an image after a long press.
  const style: CSSProperties | undefined =
    holdsTouch === undefined ? ownStyle : { WebkitTouchCallout: "none", ...ownStyle };
  // Browsers add an area that scrolls to the tab order when nothing in it is.
  const isScroller = NativeScrollStyleResolver.resolveAxis(props.style ?? {}) !== undefined;
  const drawsFocusRing =
    (props.tabIndex !== undefined || isScroller) &&
    props.style?.outline === undefined &&
    props.style?.outlineStyle === undefined;
  const defaultFocusRing = props.tabIndex === undefined ? "inside" : "outside";
  const sharedProps: Record<string, unknown> = {
    ...props.dataAttributes,
    "aria-busy": props.ariaBusy,
    "aria-checked": props.ariaChecked,
    "aria-colcount": props.ariaColCount,
    "aria-colindex": props.ariaColIndex,
    "aria-current": props.ariaCurrent,
    "aria-describedby": props.ariaDescribedBy,
    "aria-disabled": props.ariaDisabled,
    "aria-errormessage": props.ariaErrorMessage,
    "aria-expanded": props.ariaExpanded,
    "aria-hidden": props.ariaHidden,
    "aria-invalid": props.ariaInvalid === true ? true : undefined,
    "aria-label": props.ariaLabel,
    "aria-labelledby": props.ariaLabelledBy,
    "aria-level": props.ariaLevel,
    "aria-live": props.ariaLive,
    "aria-modal": props.ariaModal,
    "aria-multiselectable": props.ariaMultiSelectable,
    "aria-orientation": props.ariaOrientation,
    "aria-posinset": props.ariaPosInSet,
    "aria-pressed": props.ariaPressed,
    "aria-required": props.ariaRequired === true ? true : undefined,
    "aria-rowcount": props.ariaRowCount,
    "aria-rowindex": props.ariaRowIndex,
    "aria-selected": props.ariaSelected,
    "aria-setsize": props.ariaSetSize,
    "aria-sort": props.ariaSort,
    "aria-valuemax": props.ariaValueMax,
    "aria-valuemin": props.ariaValueMin,
    "aria-valuenow": props.ariaValueNow,
    "aria-valuetext": props.ariaValueText,
    className: props.className,
    "data-testid": props.testId,
    "data-vx-focus-ring": drawsFocusRing ? (props.focusRing ?? defaultFocusRing) : undefined,
    "data-vx-holds-touch": holdsTouch === undefined ? undefined : "true",
    "data-vx-scroll-column": NativeScrollStyleResolver.isScrollingColumn(props.style ?? {})
      ? "true"
      : undefined,
    "data-vx-scrollbar": isScroller ? scrollbar : undefined,
    dir: props.dir,
    id: props.id,
    inert: props.inert === true ? true : undefined,
    onBlur: props.onBlur,
    onClick: props.onClick,
    onContextMenu: props.onContextMenu,
    onDoubleClick: props.onDoubleClick,
    onFocus: props.onFocus,
    onKeyDown: props.onKeyDown,
    onLostPointerCapture: onLostPointerCapture === undefined ? undefined : handleLostPointerCapture,
    onMouseDown: props.onMouseDown,
    onPointerCancel,
    onPointerDown: isDragged ? handleDragStart : onPointerDown,
    onPointerEnter: props.onPointerEnter,
    onPointerLeave: onPointerLeave === undefined ? undefined : handlePointerLeave,
    onPointerMove,
    onPointerUp,
    role: props.role,
    style,
    tabIndex: props.tabIndex,
    translate: props.translate,
  };

  if (props.render !== undefined) {
    return (
      <SlotPrimitive ref={assignRef} render={props.render} slotProps={sharedProps}>
        {props.children}
      </SlotPrimitive>
    );
  }

  return (
    <Tag {...sharedProps} ref={assignRef}>
      {props.children}
    </Tag>
  );
}
