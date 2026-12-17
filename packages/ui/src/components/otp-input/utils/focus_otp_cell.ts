import { DomInteractionController } from "../../../shared/index.js";

export function focusOtpCell(node: unknown): void {
  DomInteractionController.focusDomElement(node);
}
