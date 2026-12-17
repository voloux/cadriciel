export function hasShiftKey(event: unknown): boolean {
  return (
    typeof event === "object" && event !== null && "shiftKey" in event && event.shiftKey === true
  );
}
