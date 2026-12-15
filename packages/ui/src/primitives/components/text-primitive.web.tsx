import { useCallback, useMemo } from "react";

import type { CSSProperties, ReactElement } from "react";

import type { TextPrimitiveProps } from "../types/text-primitive-props.js";

const INLINE_TEXT_TAGS = new Set([
  "span",
  "label",
  "code",
  "mark",
  "kbd",
  "cite",
  "strong",
  "em",
  "small",
]);

function buildTextStyle(
  baseStyle: TextPrimitiveProps["style"],
  numberOfLines: number | undefined,
  selectable: boolean | undefined,
  tag: string,
): CSSProperties | undefined {
  const hasTruncation = numberOfLines !== undefined && numberOfLines > 0;
  const hasSelectable = selectable !== undefined;

  if (baseStyle === undefined && !hasTruncation && !hasSelectable) {
    return undefined;
  }

  const result: CSSProperties = baseStyle !== undefined ? { ...baseStyle } : {};

  if (
    baseStyle !== undefined &&
    typeof baseStyle.lineHeight === "number" &&
    baseStyle.lineHeight > 4
  ) {
    result.lineHeight = `${String(baseStyle.lineHeight)}px`;
  }

  if (selectable === false) {
    result.userSelect = "none";
  } else if (selectable === true) {
    result.userSelect = "text";
  }

  if (hasTruncation) {
    if (numberOfLines === 1) {
      if (INLINE_TEXT_TAGS.has(tag) && baseStyle?.display === undefined) {
        result.display = "inline-block";
        if (baseStyle?.maxWidth === undefined) {
          result.maxWidth = "100%";
        }
      }
      result.overflow = "hidden";
      result.textOverflow = "ellipsis";
      result.whiteSpace = "nowrap";
    } else {
      result.display = "-webkit-box";
      result.overflow = "hidden";
      result.textOverflow = "ellipsis";
      Object.assign(result, { WebkitBoxOrient: "vertical" });
      result.WebkitLineClamp = numberOfLines;
    }
  }

  return result;
}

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
  const computedStyle = useMemo(
    () => buildTextStyle(props.style, props.numberOfLines, props.selectable, tag),
    [props.style, props.numberOfLines, props.selectable, tag],
  );

  if (props.as === "label") {
    return (
      <label
        aria-label={props.ariaLabel}
        data-testid={props.testId}
        htmlFor={props.htmlFor}
        id={props.id}
        ref={assignRef}
        role={props.role}
        style={computedStyle}
      >
        {props.children}
      </label>
    );
  }

  const Tag = props.as ?? "span";

  return (
    <Tag
      aria-label={props.ariaLabel}
      data-testid={props.testId}
      id={props.id}
      ref={assignRef}
      role={props.role}
      style={computedStyle}
    >
      {props.children}
    </Tag>
  );
}
