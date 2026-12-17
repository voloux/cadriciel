import type { TabsRovingKey } from "../types/tabs_roving_key.js";

export function isTabsRovingKey(key: string): key is TabsRovingKey {
  return (
    key === "ArrowRight" ||
    key === "ArrowLeft" ||
    key === "ArrowDown" ||
    key === "ArrowUp" ||
    key === "Home" ||
    key === "End"
  );
}
