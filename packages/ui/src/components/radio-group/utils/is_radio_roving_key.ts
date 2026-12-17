import type { RadioRovingKey } from "../types/radio_roving_key.js";

export function isRadioRovingKey(key: string): key is RadioRovingKey {
  return (
    key === "ArrowRight" ||
    key === "ArrowLeft" ||
    key === "ArrowDown" ||
    key === "ArrowUp" ||
    key === "Home" ||
    key === "End"
  );
}
