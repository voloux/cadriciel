import type { AccordionNavKey } from "../types/accordion_nav_key.js";

export function isAccordionNavKey(key: string): key is AccordionNavKey {
  return key === "ArrowUp" || key === "ArrowDown" || key === "Home" || key === "End";
}
