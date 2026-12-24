import { BaseStyleResolver } from "@voloux/ui/core";

/**
 * Keeps a configured weight exact, because variable fonts have every step in between (`450`,
 * `510`). A font without that step falls back to its nearest one. The React Native primitives round
 * the weight themselves, since the platform only knows multiples of 100.
 */
export class FontWeightStyleResolver extends BaseStyleResolver<number, number> {
  static resolve(weight: number): number {
    return Math.min(1000, Math.max(1, weight));
  }

  resolve(weight: number): number {
    return FontWeightStyleResolver.resolve(weight);
  }
}
