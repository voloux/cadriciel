import { useState } from "react";

import { Button, Highlight, Stack, Surface, Text } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common-arg-types.js";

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

const meta = {
  title: "Components/Typography/Highlight",
  component: Highlight,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Highlights matching substrings within body copy using semantic tone markers, supporting multiple queries, case sensitivity, and active match navigation.",
      },
    },
  },
  argTypes: {
    text: {
      control: "text",
      description: "Full source text scanned for query matches.",
      table: { category: "Content" },
    },
    activeMatchIndex: {
      control: { type: "number", min: 0, max: 5, step: 1 },
      description: "Zero-based index of the currently focused search match.",
      table: { category: "State" },
    },
    caseSensitive: {
      control: "boolean",
      description: "Requires exact character casing when matching queries.",
      table: { category: "Behavior" },
    },
    tone: commonArgTypes.tone,
    style: { table: { disable: true } },
  },
  args: {
    text: "Voloux compiles design tokens into adaptive surface tokens and semantic typography tokens.",
    queries: ["tokens", "surface"],
    activeMatchIndex: 0,
    caseSensitive: false,
    tone: "brand",
  },
} satisfies Meta<typeof Highlight>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function ActiveMatchNavigationDemo() {
  const [activeIndex, setActiveIndex] = useState(0);
  const totalMatches = 3;

  return (
    <Stack gap="3">
      <Stack direction="horizontal" gap="2" align="center">
        <Button
          size="sm"
          emphasis="outline"
          onPress={() => {
            setActiveIndex((current) => (current - 1 + totalMatches) % totalMatches);
          }}
        >
          Previous match
        </Button>
        <Button
          size="sm"
          emphasis="outline"
          onPress={() => {
            setActiveIndex((current) => (current + 1) % totalMatches);
          }}
        >
          Next match
        </Button>
        <Text size="xs" muted tabularNumerals>
          Match {activeIndex + 1} of {totalMatches}
        </Text>
      </Stack>
      <Surface tier="raised" radius="lg" padding="4">
        <Highlight
          text="Token compilation converts raw token presets into runtime token scales."
          queries={["token"]}
          activeMatchIndex={activeIndex}
          tone="warning"
        />
      </Surface>
    </Stack>
  );
}

export const ActiveMatchNavigation: Story = { render: () => <ActiveMatchNavigationDemo /> };

export const CaseSensitivityAndTones: Story = {
  render: () => (
    <Stack gap="3">
      <Surface tier="raised" radius="md" padding="4">
        <Stack gap="2">
          <Text size="xs" muted>
            Case-sensitive (&quot;OKLCH&quot; only matches uppercase)
          </Text>
          <Highlight
            text="OKLCH provides better uniformity than legacy oklch approximations."
            queries={["OKLCH"]}
            caseSensitive
            tone="success"
          />
        </Stack>
      </Surface>
      <Surface tier="raised" radius="md" padding="4">
        <Stack gap="2">
          {TONES.map((tone) => (
            <Highlight
              key={tone}
              text={`Semantic highlight accent for the ${tone} tone.`}
              queries={[tone]}
              tone={tone}
            />
          ))}
        </Stack>
      </Surface>
    </Stack>
  ),
};
