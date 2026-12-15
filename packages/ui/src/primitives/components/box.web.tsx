import { useCallback } from "react";

import type { CSSProperties, ReactElement } from "react";

import type { BoxProps } from "../types/box-props.js";

export function Box(props: BoxProps): ReactElement {
  const { ref } = props;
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

  const Tag = props.as ?? "div";
  const rawStyle = props.style;
  let style: CSSProperties | undefined = rawStyle;
  if (
    rawStyle !== undefined &&
    typeof rawStyle.lineHeight === "number" &&
    rawStyle.lineHeight > 4
  ) {
    style = { ...rawStyle, lineHeight: `${String(rawStyle.lineHeight)}px` };
  }

  return (
    <Tag
      aria-busy={props.ariaBusy}
      aria-checked={props.ariaChecked}
      aria-current={props.ariaCurrent}
      aria-describedby={props.ariaDescribedBy}
      aria-disabled={props.ariaDisabled}
      aria-expanded={props.ariaExpanded}
      aria-hidden={props.ariaHidden}
      aria-label={props.ariaLabel}
      aria-labelledby={props.ariaLabelledBy}
      aria-level={props.ariaLevel}
      aria-live={props.ariaLive}
      aria-modal={props.ariaModal}
      aria-orientation={props.ariaOrientation}
      aria-posinset={props.ariaPosInSet}
      aria-pressed={props.ariaPressed}
      aria-selected={props.ariaSelected}
      aria-setsize={props.ariaSetSize}
      aria-sort={props.ariaSort}
      aria-valuemax={props.ariaValueMax}
      aria-valuemin={props.ariaValueMin}
      aria-valuenow={props.ariaValueNow}
      aria-valuetext={props.ariaValueText}
      data-testid={props.testId}
      dir={props.dir}
      id={props.id}
      onBlur={props.onBlur}
      onClick={props.onClick}
      onDoubleClick={props.onDoubleClick}
      onContextMenu={props.onContextMenu}
      onFocus={props.onFocus}
      onKeyDown={props.onKeyDown}
      onLostPointerCapture={props.onLostPointerCapture}
      onPointerCancel={props.onPointerCancel}
      onPointerDown={props.onPointerDown}
      onPointerEnter={props.onPointerEnter}
      onPointerLeave={props.onPointerLeave}
      onPointerMove={props.onPointerMove}
      onPointerUp={props.onPointerUp}
      onWheel={props.onWheel}
      ref={assignRef}
      role={props.role}
      style={style}
      tabIndex={props.tabIndex}
    >
      {props.children}
    </Tag>
  );
}
