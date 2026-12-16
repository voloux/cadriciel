import { resolveLogicalDirection } from "@voloux/ui/core";

function resolveDrawerDimension(size: "sm" | "md" | "lg" | "full"): number | string {
  switch (size) {
    case "sm": {
      return 280;
    }
    case "md": {
      return 380;
    }
    case "lg": {
      return 520;
    }
    case "full": {
      return "100%";
    }
  }
}

export function resolveDrawerLayout(
  side: "start" | "end" | "top" | "bottom",
  size: "sm" | "md" | "lg" | "full",
  writingDirection: "ltr" | "rtl",
): {
  readonly physicalSide: "left" | "right" | "top" | "bottom";
  readonly justifyContent: "flex-start" | "flex-end";
  readonly alignItems: "flex-start" | "flex-end" | "stretch";
  readonly width: number | string;
  readonly height: number | string;
} {
  const dimension = resolveDrawerDimension(size);

  if (side === "top") {
    return {
      physicalSide: "top",
      justifyContent: "flex-start",
      alignItems: "flex-start",
      width: "100%",
      height: dimension,
    };
  }

  if (side === "bottom") {
    return {
      physicalSide: "bottom",
      justifyContent: "flex-start",
      alignItems: "flex-end",
      width: "100%",
      height: dimension,
    };
  }

  const physical = resolveLogicalDirection(side, writingDirection);
  return {
    physicalSide: physical,
    // The backdrop row carries `dir`, so main-axis placement is logical, not physical.
    justifyContent: side === "start" ? "flex-start" : "flex-end",
    alignItems: "stretch",
    width: dimension,
    height: "100%",
  };
}
