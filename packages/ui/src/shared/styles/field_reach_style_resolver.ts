import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FieldReach } from "../types/field_reach.js";

/**
 * Lets a text field reach up to the edges of its frame while its text stays where it is. Browsers
 * then handle a press beside the text themselves: they put the cursor next to it, and select text
 * from there. `FieldPressController` takes care of what else is in the frame.
 */
export class FieldReachStyleResolver {
  /** For a field that is placed in its frame itself. */
  static resolve(reach: FieldReach = {}): PrimitiveStyle {
    return {
      ...FieldReachStyleResolver.resolveBox(reach),
      ...FieldReachStyleResolver.resolvePadding(reach),
    };
  }

  /** For the box around a field, which is as wide as the field and its padding. */
  static resolveBox({ start = 0, end = 0, block }: FieldReach = {}): PrimitiveStyle {
    return {
      alignSelf: "stretch",
      marginInlineStart: 0 - start,
      marginInlineEnd: 0 - end,
      ...(block === undefined ? undefined : { marginBlock: 0 - block }),
    };
  }

  /** For the field in that box. */
  static resolvePadding({ start = 0, end = 0, block, own = 0 }: FieldReach = {}): PrimitiveStyle {
    return {
      paddingInlineStart: start + own,
      paddingInlineEnd: end + own,
      ...(block === undefined ? undefined : { paddingBlock: block }),
    };
  }
}
