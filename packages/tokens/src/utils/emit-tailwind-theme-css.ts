import type { CompiledTokenSet } from "../types/compiled-token-set.js";

export function emitTailwindThemeCss(tokens: CompiledTokenSet): string {
  return [
    "@theme {",
    `  --color-brand: var(--vx-brand-9);`,
    `  --color-neutral: var(--vx-neutral-9);`,
    `  --color-canvas: var(--vx-canvas);`,
    `  --color-foreground: var(--vx-fg);`,
    `  --radius-sm: ${tokens.radii.sm}px;`,
    `  --radius-md: ${tokens.radii.md}px;`,
    `  --radius-lg: ${tokens.radii.lg}px;`,
    `  --font-sans: var(--vx-font-sans);`,
    `  --font-mono: var(--vx-font-mono);`,
    "}",
    "",
  ].join("\n");
}
