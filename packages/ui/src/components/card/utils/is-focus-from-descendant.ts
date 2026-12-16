/**
 * Focus events bubble in React. True when the event reached this handler from a focused descendant
 * rather than from the element the handler is attached to.
 */
export function isFocusFromDescendant(event: unknown): boolean {
  return (
    typeof event === "object" &&
    event !== null &&
    "target" in event &&
    "currentTarget" in event &&
    event.target !== event.currentTarget
  );
}
