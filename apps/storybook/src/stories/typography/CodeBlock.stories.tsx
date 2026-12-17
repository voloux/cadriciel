import { CodeBlock, Stack } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const SAMPLE_SNIPPET = `import type { VolouxConfig } from "@voloux/ui/config";

export const config: VolouxConfig = {
  $schema: "https://voloux.dev/schemas/config-v1.json",
  version: "1.0",
  preset: "liquid-glass",
  palette: { brand: "#2563EB", neutral: "#64748B" },
  typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 16 },
  geometry: { spacingUnit: 4, radiusBase: 10 },
  color: { scheme: "system", contrast: "standard" },
};`;

const DIFF_SNIPPET = `export function resolveScale(density: "compact" | "comfortable" | "spacious") {
  const baseUnit = 4;
  if (density === "compact") {
    return baseUnit * 2;
  }
  if (density === "spacious") {
    return baseUnit * 4;
  }
  return baseUnit * 3;
}`;

const meta = {
  title: "Components/Typography/CodeBlock",
  component: CodeBlock,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Syntax-ready multiline code block with line numbers, diff highlighting, word-wrap toggle, collapsible overflow, and one-click clipboard copy.",
      },
    },
  },
  argTypes: {
    code: {
      control: "text",
      description: "Source code string displayed inside the block.",
      table: { category: "Content" },
    },
    language: {
      control: "text",
      description: "Language badge label shown in the code block header.",
      table: { category: "Content" },
    },
    title: {
      control: "text",
      description: "Optional filename or title rendered in the header bar.",
      table: { category: "Content" },
    },
    showLineNumbers: {
      control: "boolean",
      description: "Displays a gutter with 1-indexed line numbers.",
      table: { category: "Appearance" },
    },
    wordWrap: {
      control: "boolean",
      description: "Wraps long lines instead of scrolling horizontally.",
      table: { category: "Behavior" },
    },
    showWrapToggle: {
      control: "boolean",
      description: "Shows an interactive toggle button for line wrapping in the header.",
      table: { category: "Behavior" },
    },
    maxLines: {
      control: { type: "number", min: 0, max: 20, step: 1 },
      description: "Maximum visible lines before collapsing with an expand control.",
      table: { category: "Appearance" },
    },
    defaultExpanded: {
      control: "boolean",
      description: "Initial expanded state when maxLines is set.",
      table: { category: "State" },
    },
    copyable: {
      control: "boolean",
      description: "Renders a copy-to-clipboard button in the header.",
      table: { category: "Behavior" },
    },
    style: { table: { disable: true } },
  },
  args: {
    code: SAMPLE_SNIPPET,
    language: "typescript",
    title: "voloux.config.ts",
    showLineNumbers: true,
    wordWrap: false,
    showWrapToggle: true,
    copyable: true,
  },
} satisfies Meta<typeof CodeBlock>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const HighlightedAndDiffLines: Story = {
  args: {
    code: DIFF_SNIPPET,
    language: "typescript",
    title: "resolve-scale.ts",
    showLineNumbers: true,
    highlightLines: [2],
    removedLines: [4],
    addedLines: [6, 7],
    copyable: true,
  },
};

export const CollapsibleLongSnippet: Story = {
  render: () => (
    <Stack gap="4">
      <CodeBlock
        title="deploy.sh"
        language="bash"
        showLineNumbers
        maxLines={4}
        defaultExpanded={false}
        copyable
        code={[
          "#!/usr/bin/env bash",
          "set -euo pipefail",
          "pnpm install --frozen-lockfile",
          "pnpm --filter @voloux/ui/tokens build",
          "pnpm --filter @voloux/ui/surface build",
          "pnpm --filter @voloux/ui build",
          "pnpm --filter @voloux/storybook build",
          "echo 'Build complete'",
        ].join("\n")}
      />
    </Stack>
  ),
};
