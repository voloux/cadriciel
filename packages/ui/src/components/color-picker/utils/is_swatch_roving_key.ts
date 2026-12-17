import type { ColorSwatchRovingKey } from "../types/color_swatch_roving_key.js";

export function isSwatchRovingKey(key: string): key is ColorSwatchRovingKey {
  return (
    key === "ArrowRight" ||
    key === "ArrowLeft" ||
    key === "ArrowUp" ||
    key === "ArrowDown" ||
    key === "Home" ||
    key === "End"
  );
}
