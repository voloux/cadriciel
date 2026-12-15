import {
  Icon,
  TextPrimitive,
  isBootstrapIconName,
  structuralToBootstrapIconMap,
} from "@voloux/ui/primitives";

import type { ReactNode } from "react";

import type { StructuralIconName } from "@voloux/ui/primitives";

function isStructuralIconName(value: string): value is StructuralIconName {
  return Object.hasOwn(structuralToBootstrapIconMap, value);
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
    if (isBootstrapIconName(icon)) {
      return <Icon color={options?.color} name={icon} size={options?.size} />;
    }
    if (isStructuralIconName(icon)) {
      return (
        <Icon
          color={options?.color}
          name={structuralToBootstrapIconMap[icon]}
          size={options?.size}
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
