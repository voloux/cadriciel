import { Children, Fragment, isValidElement } from "react";

import type { ReactNode } from "react";

import type { ButtonGroupChild } from "../types/button_group_child.js";

/** Children of a group in display order, looking inside fragments and skipping empty ones. */
export function flattenGroupChildren(
  children: ReactNode,
  keyPrefix = "",
): readonly ButtonGroupChild[] {
  return Children.toArray(children).flatMap((node, index): readonly ButtonGroupChild[] => {
    if (!isValidElement<{ readonly children?: ReactNode }>(node)) {
      return [{ key: `${keyPrefix}${String(index)}`, node }];
    }
    const key = `${keyPrefix}${node.key ?? String(index)}`;
    return node.type === Fragment
      ? flattenGroupChildren(node.props.children, `${key}/`)
      : [{ key, node }];
  });
}
