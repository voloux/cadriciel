import type { RestrictedGlobalEntry } from "../types/restricted_global_entry.js";

export const NODE_ONLY_GLOBALS: readonly RestrictedGlobalEntry[] = [
  {
    name: "process",
    message:
      "Node global `process` is disallowed outside Node-targeted code. Pass configuration explicitly or use the Node preset.",
  },
  {
    name: "Buffer",
    message:
      "Node global `Buffer` is disallowed outside Node-targeted code. Use `Uint8Array` / `TextEncoder` or the Node preset.",
  },
  { name: "global", message: "Use `globalThis` instead of the Node-only `global` identifier." },
  {
    name: "__dirname",
    message: "CommonJS `__dirname` is disallowed. Use `import.meta.url` in Node-targeted modules.",
  },
  {
    name: "__filename",
    message: "CommonJS `__filename` is disallowed. Use `import.meta.url` in Node-targeted modules.",
  },
  {
    name: "require",
    message: "CommonJS `require` is disallowed. Use static ES `import` statements.",
  },
  { name: "module", message: "CommonJS `module` is disallowed. Use ES `export` statements." },
  { name: "exports", message: "CommonJS `exports` is disallowed. Use ES `export` statements." },
  {
    name: "setImmediate",
    message:
      "Node-only `setImmediate` is disallowed outside Node-targeted code. Use `queueMicrotask` or `setTimeout`.",
  },
  {
    name: "clearImmediate",
    message: "Node-only `clearImmediate` is disallowed outside Node-targeted code.",
  },
];
