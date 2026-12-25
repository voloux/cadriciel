import type { PrimitiveStyle } from "@voloux/ui/primitives";

/**
 * Styles the box inside a grid row that folds open and shut.
 *
 * It cuts its content off only while the row moves. Once the row is open, the shadows and focus
 * rings of the content may reach past it.
 */
export class FoldStyleResolver {
  static resolveInner(isSettled: boolean): PrimitiveStyle {
    // Without `flexShrink: 0`, `minWidth: 0` would let React Native squash the content.
    return { flexShrink: 0, minWidth: 0, minHeight: 0, overflow: isSettled ? "visible" : "hidden" };
  }
}
