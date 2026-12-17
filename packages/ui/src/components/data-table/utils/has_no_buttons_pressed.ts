export function hasNoButtonsPressed(event: unknown): boolean {
  return typeof event === "object" && event !== null && "buttons" in event && event.buttons === 0;
}
