import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { DiffViewer, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type DiffViewerMode = NonNullable<ComponentProps<typeof DiffViewer>["mode"]>;
type DiffCommentTarget = Parameters<
  NonNullable<ComponentProps<typeof DiffViewer>["onAddComment"]>
>[0];

const modes = ["unified", "split"] as const;

const beforeSnippet = `import { createTheme } from "@voloux/ui/tokens";

export const appTheme = createTheme({
  name: "voloux-default",
  surfaceTier: "base",
  accent: "#4f46e5",
  radius: 8,
  motion: {
    durationMs: 180,
    easing: "ease-out",
  },
});`;

const afterSnippet = `import { createTheme } from "@voloux/ui/tokens";

export const appTheme = createTheme({
  name: "voloux-default",
  surfaceTier: "raised",
  accent: "#6366f1",
  radius: 12,
  highContrast: true,
  motion: {
    durationMs: 150,
    easing: "cubic-bezier(0.2, 0, 0, 1)",
  },
});`;

const meta = {
  title: "Components/Surfaces/DiffViewer",
  component: DiffViewer,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Syntax-highlighted code diff viewer supporting unified and split comparison modes, collapsible context folds, and per-line review comment triggers.",
      },
    },
  },
  argTypes: {
    before: {
      control: "text",
      description: "Original source text prior to edits.",
      table: { category: "Content" },
    },
    after: {
      control: "text",
      description: "Updated source text after edits.",
      table: { category: "Content" },
    },
    mode: {
      control: "select",
      options: modes,
      description: "Controlled diff layout mode (unified or split).",
      table: { category: "State" },
    },
    defaultMode: {
      control: "select",
      options: modes,
      description: "Initial diff layout mode when uncontrolled.",
      table: { category: "State" },
    },
    contextLines: {
      control: { type: "number", min: 0, max: 10, step: 1 },
      description: "Number of unchanged surrounding lines shown around each diff hunk.",
      table: { category: "Appearance" },
    },
    title: {
      control: "text",
      description: "File path or heading used in the header and for syntax highlighting detection.",
      table: { category: "Content" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the diff viewer region.",
      table: { category: "Accessibility" },
    },
    onModeChange: {
      action: "modeChanged",
      description: "Callback invoked when switching between unified and split modes.",
      table: { category: "Events" },
    },
    onAddComment: {
      action: "commentAdded",
      description: "Callback invoked with line metadata when the user triggers a line comment.",
      table: { category: "Events" },
    },
  },
  args: {
    before: beforeSnippet,
    after: afterSnippet,
    defaultMode: "unified",
    contextLines: 2,
    title: "packages/ui/src/tokens/app-theme.ts",
  },
} satisfies Meta<typeof DiffViewer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const unifiedRadio = canvas.getByRole("radio", { name: /unified/i });
    const splitRadio = canvas.getByRole("radio", { name: /split/i });

    await expect(unifiedRadio).toHaveAttribute("aria-checked", "true");
    await userEvent.click(splitRadio);
    await expect(splitRadio).toHaveAttribute("aria-checked", "true");
    await expect(unifiedRadio).toHaveAttribute("aria-checked", "false");

    await userEvent.click(unifiedRadio);
    await expect(unifiedRadio).toHaveAttribute("aria-checked", "true");
  },
};

export const SplitModeComparison: Story = {
  args: {
    before: beforeSnippet,
    after: afterSnippet,
    defaultMode: "split",
    contextLines: 3,
    title: "packages/ui/src/tokens/app-theme.ts (Split View)",
  },
};

const InteractiveModeAndLineCommentsDemo = () => {
  const [mode, setMode] = useState<DiffViewerMode>("unified");
  const [lastComment, setLastComment] = useState<DiffCommentTarget | null>(null);

  return (
    <Stack gap="3">
      <DiffViewer
        after={afterSnippet}
        before={beforeSnippet}
        contextLines={1}
        mode={mode}
        onAddComment={setLastComment}
        onModeChange={setMode}
        title="packages/ui/src/tokens/app-theme.ts"
      />
      <Text size="xs" tone="secondary">
        Mode: {mode} | Last commented line:{" "}
        {lastComment !== null
          ? `${lastComment.side} L${lastComment.lineNumber} (${lastComment.content.trim()})`
          : "None"}
      </Text>
    </Stack>
  );
};

export const InteractiveModeAndLineComments: Story = {
  render: () => <InteractiveModeAndLineCommentsDemo />,
};

export const EmptyDiff: Story = {
  args: {
    before: beforeSnippet,
    after: beforeSnippet,
    defaultMode: "unified",
    contextLines: 2,
    title: "packages/ui/src/tokens/app-theme.ts (No Changes)",
  },
};
