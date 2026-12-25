import { useCallback, useMemo } from "react";

import { TextPrimitiveController } from "../controllers/text_primitive_controller.js";

import type { CSSProperties, ReactElement } from "react";

import type { TextPrimitiveProps } from "../types/text_primitive_props.js";

export function TextPrimitive(props: TextPrimitiveProps): ReactElement {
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

  const tag = props.as ?? "span";
  const computedStyle: CSSProperties | undefined = useMemo(
    () =>
      TextPrimitiveController.buildWebTextStyle(
        props.style,
        props.numberOfLines,
        props.selectable,
        tag,
      ),
    [props.style, props.numberOfLines, props.selectable, tag],
  );

  if (props.as === "label") {
    return (
      <label
        {...(props.dataAttributes ?? {})}
        aria-label={props.ariaLabel}
        className={props.className}
        data-testid={props.testId}
        dir={props.dir}
        htmlFor={props.htmlFor}
        id={props.id}
        ref={assignRef}
        role={props.role}
        style={computedStyle}
        translate={props.translate}
      >
        {props.children}
      </label>
    );
  }

  const Tag = props.as ?? "span";

  return (
    <Tag
      {...(props.dataAttributes ?? {})}
      aria-label={props.ariaLabel}
      className={props.className}
      data-testid={props.testId}
      dir={props.dir}
      id={props.id}
      ref={assignRef}
      role={props.role}
      style={computedStyle}
      translate={props.translate}
    >
      {props.children}
    </Tag>
  );
}
