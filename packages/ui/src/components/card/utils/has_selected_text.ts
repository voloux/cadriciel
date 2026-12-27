import { DomInteractionController } from "../../../shared/index.js";

/** Whether text of an element is selected, as after dragging the mouse over it. */
export function hasSelectedText(node: unknown): boolean {
  if (!DomInteractionController.isHtmlElement(node)) {
    return false;
  }
  const selection = DomInteractionController.getHostDocument(node)?.getSelection() ?? null;
  return selection !== null && !selection.isCollapsed && node.contains(selection.anchorNode);
}
