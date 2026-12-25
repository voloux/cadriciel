import { cloneElement, isValidElement } from "react";

import { mergeProps } from "@voloux/ui/core";

import type { ReactElement } from "react";

import type { SlotPrimitiveProps } from "../types/slot_primitive_props.js";

export function SlotPrimitive(props: SlotPrimitiveProps): ReactElement | null {
  const { render, children, ref, slotProps } = props;
  const baseProps: Record<string, unknown> = {
    ...slotProps,
    ...(ref !== undefined ? { ref } : {}),
    ...(render !== undefined && children !== undefined ? { children } : {}),
  };

  if (typeof render === "function") {
    return render(baseProps);
  }

  let targetElement: ReactElement | null = null;
  if (isValidElement(render)) {
    targetElement = render;
  } else if (isValidElement(children)) {
    targetElement = children;
  }

  if (targetElement === null) {
    return null;
  }

  const rawChildProps: unknown = targetElement.props;
  const childProps: Record<string, unknown> =
    typeof rawChildProps === "object" && rawChildProps !== null ? { ...rawChildProps } : {};

  const merged = mergeProps(baseProps, childProps);
  return cloneElement(targetElement, merged);
}
