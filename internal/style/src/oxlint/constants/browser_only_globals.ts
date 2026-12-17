import type { RestrictedGlobalEntry } from "../types/restricted_global_entry.js";

export const BROWSER_ONLY_GLOBALS: readonly RestrictedGlobalEntry[] = [
  {
    name: "window",
    message:
      "Browser global `window` is disallowed outside Web-targeted code. Use `globalThis` or the Web preset.",
  },
  {
    name: "self",
    message:
      "Browser/Worker global `self` is disallowed outside Web-targeted code. Use `globalThis` or the Web preset.",
  },
  {
    name: "document",
    message: "Browser global `document` is disallowed outside Web-targeted code.",
  },
  {
    name: "localStorage",
    message: "Browser global `localStorage` is disallowed outside Web-targeted code.",
  },
  {
    name: "sessionStorage",
    message: "Browser global `sessionStorage` is disallowed outside Web-targeted code.",
  },
  {
    name: "indexedDB",
    message: "Browser global `indexedDB` is disallowed outside Web-targeted code.",
  },
  {
    name: "location",
    message: "Browser global `location` is disallowed outside Web-targeted code.",
  },
  { name: "history", message: "Browser global `history` is disallowed outside Web-targeted code." },
  { name: "alert", message: "Browser global `alert` is disallowed." },
  { name: "confirm", message: "Browser global `confirm` is disallowed." },
  { name: "prompt", message: "Browser global `prompt` is disallowed." },
  {
    name: "HTMLElement",
    message: "Browser global `HTMLElement` is disallowed outside Web-targeted code.",
  },
  {
    name: "MutationObserver",
    message: "Browser global `MutationObserver` is disallowed outside Web-targeted code.",
  },
  {
    name: "ResizeObserver",
    message: "Browser global `ResizeObserver` is disallowed outside Web-targeted code.",
  },
  {
    name: "IntersectionObserver",
    message: "Browser global `IntersectionObserver` is disallowed outside Web-targeted code.",
  },
  {
    name: "requestAnimationFrame",
    message: "Browser global `requestAnimationFrame` is disallowed outside Web-targeted code.",
  },
  {
    name: "cancelAnimationFrame",
    message: "Browser global `cancelAnimationFrame` is disallowed outside Web-targeted code.",
  },
  {
    name: "matchMedia",
    message: "Browser global `matchMedia` is disallowed outside Web-targeted code.",
  },
  {
    name: "getComputedStyle",
    message: "Browser global `getComputedStyle` is disallowed outside Web-targeted code.",
  },
  {
    name: "XMLHttpRequest",
    message:
      "Browser global `XMLHttpRequest` is disallowed outside Web-targeted code. Use `fetch`.",
  },
  {
    name: "event",
    message: "Use the explicit event parameter instead of the deprecated global `event`.",
  },
];
