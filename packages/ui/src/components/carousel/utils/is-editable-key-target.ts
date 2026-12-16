const TEXT_ENTRY_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/**
 * True when a key event comes from a control that consumes arrow / Home / End keys itself (text
 * fields, selects, contenteditable), so container-level key handling must stand down.
 */
export function isEditableKeyTarget(event: unknown): boolean {
  if (typeof event !== "object" || event === null || !("target" in event)) {
    return false;
  }
  const target: unknown = event.target;
  if (typeof target !== "object" || target === null) {
    return false;
  }
  if ("isContentEditable" in target && target.isContentEditable === true) {
    return true;
  }
  return (
    "tagName" in target &&
    typeof target.tagName === "string" &&
    TEXT_ENTRY_TAGS.has(target.tagName.toUpperCase())
  );
}
