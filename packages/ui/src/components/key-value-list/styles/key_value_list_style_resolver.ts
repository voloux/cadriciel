import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export class KeyValueListStyleResolver extends BaseStyleResolver<
  {
    readonly columns: 1 | 2 | 3 | 4;
    readonly dividers: boolean;
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  },
  PrimitiveStyle
> {
  static resolveListStyle(options: {
    readonly columns: 1 | 2 | 3 | 4;
    readonly dividers: boolean;
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "grid",
      gridTemplateColumns: `repeat(${String(options.columns)}, minmax(0, 1fr))`,
      columnGap: options.tokens.spacing["4"] ?? 16,
      rowGap: options.dividers ? 0 : (options.tokens.spacing["2"] ?? 8),
      margin: 0,
      padding: 0,
      width: "100%",
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  resolve(input: {
    readonly columns: 1 | 2 | 3 | 4;
    readonly dividers: boolean;
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return KeyValueListStyleResolver.resolveListStyle(input);
  }
}
