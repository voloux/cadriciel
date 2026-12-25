import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TimelineStatus } from "../types/timeline_status.js";

export class TimelineStyleResolver extends BaseStyleResolver<
  {
    readonly isHorizontal: boolean;
    readonly rowGap: number;
    readonly fontFamily: string;
    readonly foreground: string;
    readonly style?: PrimitiveStyle | undefined;
  },
  PrimitiveStyle
> {
  static resolveListStyle(options: {
    readonly isHorizontal: boolean;
    readonly rowGap: number;
    readonly fontFamily: string;
    readonly foreground: string;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: options.isHorizontal ? "row" : "column",
      alignItems: options.isHorizontal ? "flex-start" : "stretch",
      gap: 0,
      // Steps without room for their words go on in the next row.
      flexWrap: options.isHorizontal ? "wrap" : undefined,
      rowGap: options.isHorizontal ? options.rowGap : undefined,
      margin: 0,
      padding: 0,
      fontFamily: options.fontFamily,
      color: options.foreground,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveNodeEmphasis(status: TimelineStatus): "solid" | "soft" | "outline" {
    if (status === "completed" || status === "error") {
      return "solid";
    }
    if (status === "active") {
      return "soft";
    }
    return "outline";
  }

  resolve(input: {
    readonly isHorizontal: boolean;
    readonly rowGap: number;
    readonly fontFamily: string;
    readonly foreground: string;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return TimelineStyleResolver.resolveListStyle(input);
  }
}
