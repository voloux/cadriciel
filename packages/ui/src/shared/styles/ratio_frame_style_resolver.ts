import type { PrimitiveStyle } from "@voloux/ui/primitives";

/**
 * A frame with an aspect ratio, and a box for its content that is exactly as tall.
 *
 * For a height of 100%, Safari rounds the ratio, which makes the content up to 1.6% too tall, and
 * it forgets the padding, the borders, and the limits of the frame. A box that grows has none of
 * these faults. A grid or an absolute position would fit as well, but would take the width of the
 * content away from a frame in a container that hugs it.
 */
export class RatioFrameStyleResolver {
  static readonly FRAME: PrimitiveStyle = { display: "flex", flexDirection: "column" };
  static readonly CONTENT: PrimitiveStyle = { flex: 1, alignSelf: "stretch", minHeight: 0 };
}
