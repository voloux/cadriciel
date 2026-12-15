import { StructuralIcon, TextPrimitive, structuralIconPaths } from "@voloux/primitives";

import type { ReactNode } from "react";

import type { StructuralIconName } from "@voloux/primitives";

function isStructuralIconName(value: string): value is StructuralIconName {
  return Object.hasOwn(structuralIconPaths, value);
}

export function renderIconSlot(
  icon: ReactNode,
  options?: {
    readonly size?: number | undefined;
    readonly color?: string | undefined;
    readonly strokeWidth?: number | undefined;
  },
): ReactNode {
  if (typeof icon === "string") {
    if (isStructuralIconName(icon)) {
      return (
        <StructuralIcon
          color={options?.color}
          name={icon}
          size={options?.size}
          strokeWidth={options?.strokeWidth}
        />
      );
    }
    return (
      <TextPrimitive as="span" style={{ fontSize: options?.size, color: options?.color }}>
        {icon}
      </TextPrimitive>
    );
  }
  return icon;
}
