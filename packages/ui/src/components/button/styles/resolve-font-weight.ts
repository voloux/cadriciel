import type { PrimitiveStyle } from "@voloux/ui/primitives";

type FontWeightValue = NonNullable<PrimitiveStyle["fontWeight"]>;

export function resolveFontWeight(weight: number): FontWeightValue {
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
