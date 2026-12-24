import { BaseView } from "../../core/mvc/index.js";

import type { CompiledTokenSet } from "../types/compiled_token_set.js";
import type { SemanticTone } from "../types/semantic_tone.js";

/**
 * Emits a Tailwind CSS v4 `@theme` block that maps Tailwind's design tokens onto the Voloux custom
 * properties written by `WebCssView`. Colors reference the `--vx-*` variables, so utilities such as
 * `bg-brand`, `text-danger-foreground`, or `border-border` follow the active scheme.
 */
export class TailwindThemeCssView extends BaseView<CompiledTokenSet, string> {
  static readonly TONES: readonly SemanticTone[] = [
    "neutral",
    "brand",
    "secondary",
    "accent",
    "success",
    "warning",
    "danger",
    "info",
  ];

  static render(tokens: CompiledTokenSet): string {
    return new TailwindThemeCssView().render(tokens);
  }

  render(tokens: CompiledTokenSet): string {
    const toneLines = TailwindThemeCssView.TONES.flatMap((tone) => [
      `  --color-${tone}: var(--vx-${tone}-9);`,
      `  --color-${tone}-hover: var(--vx-${tone}-10);`,
      `  --color-${tone}-subtle: var(--vx-${tone}-3);`,
      `  --color-${tone}-text: var(--vx-${tone}-11);`,
      `  --color-${tone}-foreground: var(--vx-${tone}-on-solid);`,
    ]);
    return [
      "@theme {",
      ...toneLines,
      `  --color-canvas: var(--vx-canvas);`,
      `  --color-surface: var(--vx-surface);`,
      `  --color-surface-recessed: var(--vx-surface-recessed);`,
      `  --color-fill-subtle: var(--vx-fill-subtle);`,
      `  --color-fill-medium: var(--vx-fill-medium);`,
      `  --color-fill-strong: var(--vx-fill-strong);`,
      `  --color-fill-brand-subtle: var(--vx-fill-brand-subtle);`,
      `  --color-fill-brand-medium: var(--vx-fill-brand-medium);`,
      `  --color-fill-brand-strong: var(--vx-fill-brand-strong);`,
      `  --color-foreground: var(--vx-fg);`,
      `  --color-muted-foreground: var(--vx-fg-muted);`,
      `  --color-border: var(--vx-border-subtle);`,
      `  --color-border-strong: var(--vx-border-strong);`,
      `  --color-ring: var(--vx-focus-ring);`,
      `  --radius-xs: ${tokens.radii.xs}px;`,
      `  --radius-sm: ${tokens.radii.sm}px;`,
      `  --radius-md: ${tokens.radii.md}px;`,
      `  --radius-lg: ${tokens.radii.lg}px;`,
      `  --radius-xl: ${tokens.radii.xl}px;`,
      `  --spacing: ${tokens.config.geometry.spacingUnit}px;`,
      `  --font-sans: var(--vx-font-sans);`,
      `  --font-serif: var(--vx-font-serif);`,
      `  --font-mono: var(--vx-font-mono);`,
      `  --font-display: var(--vx-font-display);`,
      "}",
      "",
    ].join("\n");
  }
}
