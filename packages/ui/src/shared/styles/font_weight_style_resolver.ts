import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export class FontWeightStyleResolver extends BaseStyleResolver<
  number,
  NonNullable<PrimitiveStyle["fontWeight"]>
> {
  static resolve(weight: number): NonNullable<PrimitiveStyle["fontWeight"]> {
    if (weight <= 150) {
      return 100;
    }
    if (weight <= 250) {
      return 200;
    }
    if (weight <= 350) {
      return 300;
    }
    if (weight <= 450) {
      return 400;
    }
    if (weight <= 550) {
      return 500;
    }
    if (weight <= 650) {
      return 600;
    }
    if (weight <= 750) {
      return 700;
    }
    if (weight <= 850) {
      return 800;
    }
    return 900;
  }

  resolve(weight: number): NonNullable<PrimitiveStyle["fontWeight"]> {
    return FontWeightStyleResolver.resolve(weight);
  }
}
