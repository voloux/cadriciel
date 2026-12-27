import { NestedEventGuard } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { CARD_INTERACTIVE_ROLES } from "../constants/card_interactive_roles.js";
import { CARD_INTERACTIVE_TAGS } from "../constants/card_interactive_tags.js";
import { hasGetAttribute } from "./has_get_attribute.js";

export function isNestedInteractiveEvent(event: unknown): boolean {
  if (typeof event !== "object" || event === null) {
    return false;
  }
  if (NestedEventGuard.isFromPanel(event)) {
    return true;
  }

  const currentTarget = "currentTarget" in event ? event.currentTarget : null;
  const path = DomInteractionController.getEventPath(event);
  const candidates: unknown[] = [];

  if (path.length > 0) {
    for (const node of path) {
      if (node === currentTarget) {
        break;
      }
      candidates.push(node);
    }
  } else if ("target" in event) {
    let node: unknown = event.target;
    while (typeof node === "object" && node !== null && node !== currentTarget) {
      candidates.push(node);
      node = "parentElement" in node ? node.parentElement : null;
    }
  }

  for (const node of candidates) {
    if (typeof node !== "object" || node === null) {
      continue;
    }
    if ("tagName" in node && typeof node.tagName === "string") {
      if (CARD_INTERACTIVE_TAGS.has(node.tagName.toUpperCase())) {
        return true;
      }
    }
    if ("isContentEditable" in node && node.isContentEditable === true) {
      return true;
    }
    if (hasGetAttribute(node)) {
      const editable = node.getAttribute("contenteditable");
      if (editable === "" || editable === "true" || editable === "plaintext-only") {
        return true;
      }
      const rawRole = node.getAttribute("role");
      if (typeof rawRole === "string" && CARD_INTERACTIVE_ROLES.has(rawRole.toLowerCase())) {
        return true;
      }
      // A line between two texts has the same role as the handle between two panes.
      const isHandle = rawRole === "separator" && node.getAttribute("tabindex") !== null;
      if (isHandle || node.getAttribute("data-vx-press-area") === "true") {
        return true;
      }
    }
  }

  return false;
}
