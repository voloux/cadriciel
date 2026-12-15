export function resolveLogicalDirection(
  logical: "start" | "end",
  writingDirection: "ltr" | "rtl",
): "left" | "right" {
  if (writingDirection === "rtl") {
    return logical === "start" ? "right" : "left";
  }
  return logical === "start" ? "left" : "right";
}
