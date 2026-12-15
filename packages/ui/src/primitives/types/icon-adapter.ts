import type { ReactNode } from "react";

export interface IconAdapter {
  readonly renderIcon: (params: {
    readonly name: string;
    readonly size: number;
    readonly color: string;
    readonly strokeWidth: number;
    readonly lineCap: "round" | "square";
    readonly ariaLabel?: string | undefined;
    readonly testId?: string | undefined;
  }) => ReactNode;
}
