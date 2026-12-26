import { InlineCode, Stack, Surface, Text } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common_arg_types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const TONES = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const SIZES = ["xs", "sm", "md"] as const;

const meta = {
  title: "Components/Typography/InlineCode",
  component: InlineCode,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Monospace inline code token for embedding commands, identifiers, and prop values inside running prose, with optional click-to-copy support.",
      },
    },
  },
  argTypes: {
    tone: commonArgTypes.tone,
    size: {
      control: "radio",
      options: SIZES,
      description: "Typographic size tier matched to surrounding prose.",
      table: { category: "Appearance" },
    },
    copyable: {
      control: "boolean",
      description: "Enables click-to-copy clipboard interaction on the code span.",
      table: { category: "Behavior" },
    },
    copyValue: {
      control: "text",
      description: "Explicit clipboard string copied instead of rendered children text.",
      table: { category: "Content" },
    },
    copiedLabel: {
      control: "text",
      description: "Confirmation label announced briefly after copying.",
      table: { category: "Accessibility" },
    },
    children: {
      control: "text",
      description: "Inline code text rendered inside the code span.",
      table: { category: "Content" },
    },
    style: { table: { disable: true } },
  },
  args: { tone: "neutral", size: "sm", copyable: false, children: "pnpm add @voloux/ui" },
} satisfies Meta<typeof InlineCode>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const InProseAndCopyable: Story = {
  render: () => (
    <Surface tier="raised" radius="lg" padding="4">
      <Stack gap="3">
        <Text size="sm">
          Run <InlineCode copyable>pnpm exec tsc --noEmit</InlineCode> to verify types before
          opening a pull request.
        </Text>
        <Text size="sm">
          Set <InlineCode tone="brand">tier=&quot;overlay&quot;</InlineCode> for floating surfaces
          or <InlineCode tone="warning">disabled</InlineCode> to suppress interaction.
        </Text>
      </Stack>
    </Surface>
  ),
};

export const SizesAndTones: Story = {
  render: () => (
    <Stack gap="4">
      <Stack direction="horizontal" gap="3" align="center" wrap>
        {SIZES.map((size) => (
          <InlineCode key={size} size={size}>
            size=&quot;{size}&quot;
          </InlineCode>
        ))}
      </Stack>
      <Stack direction="horizontal" gap="2" wrap>
        {TONES.map((tone) => (
          <InlineCode key={tone} tone={tone}>
            {tone}
          </InlineCode>
        ))}
      </Stack>
    </Stack>
  ),
};
