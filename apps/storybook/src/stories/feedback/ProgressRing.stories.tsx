import { useState } from "react";

import { Button, ProgressRing, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const tones = [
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
  title: "Components/Feedback/ProgressRing",
  component: ProgressRing,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Circular SVG progress gauge with smooth stroke-dashoffset arc transitions, rolling numeric percentage labels, custom diameters and stroke widths, and indeterminate spinning.",
      },
    },
  },
  argTypes: {
    value: {
      control: { type: "range", min: 0, max: 100, step: 1 },
      description: "Current completion percentage from 0 to 100.",
      table: { category: "State" },
    },
    size: {
      control: { type: "number", min: 24, max: 120, step: 4 },
      description: "Outer diameter of the circular ring in pixels.",
      table: { category: "Appearance" },
    },
    strokeWidth: {
      control: { type: "number", min: 2, max: 12, step: 1 },
      description: "Ring stroke thickness in pixels.",
      table: { category: "Appearance" },
    },
    indeterminate: {
      control: "boolean",
      description: "Animates continuously when completion percentage is unknown.",
      table: { category: "State" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied to the active arc.",
      table: { category: "Appearance" },
    },
    showLabel: {
      control: "boolean",
      description: "Renders the numeric percentage centered inside the ring.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name describing what progress is being measured.",
      table: { category: "Accessibility" },
    },
    ariaValueText: {
      control: "text",
      description: "Human-readable value text announced by assistive technologies.",
      table: { category: "Accessibility" },
    },
  },
  args: {
    value: 72,
    size: 56,
    strokeWidth: 5,
    indeterminate: false,
    tone: "brand",
    showLabel: true,
    ariaLabel: "Upload completion",
  },
} satisfies Meta<typeof ProgressRing>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SemanticTones: Story = {
  render: () => (
    <Stack direction="horizontal" gap="4" wrap>
      {tones.map((tone, index) => (
        <Stack align="center" gap="2" key={tone}>
          <ProgressRing
            ariaLabel={`${tone} progress`}
            showLabel
            size={56}
            tone={tone}
            value={Math.min(100, 25 + index * 12)}
          />
          <Text size="xs">{tone}</Text>
        </Stack>
      ))}
    </Stack>
  ),
};

export const SizesAndIndeterminate: Story = {
  render: () => (
    <Stack direction="horizontal" gap="5" wrap>
      <ProgressRing ariaLabel="Small ring" size={32} strokeWidth={3} value={40} />
      <ProgressRing ariaLabel="Medium ring" showLabel size={56} strokeWidth={5} value={68} />
      <ProgressRing ariaLabel="Large ring" showLabel size={84} strokeWidth={7} value={92} />
      <ProgressRing ariaLabel="Loading ring" indeterminate size={56} strokeWidth={5} tone="info" />
    </Stack>
  ),
};

function InteractiveRingDemo() {
  const [value, setValue] = useState(40);

  return (
    <Stack gap="4">
      <ProgressRing
        ariaLabel="Task progress"
        showLabel
        size={72}
        strokeWidth={6}
        tone={value === 100 ? "success" : "brand"}
        value={value}
      />
      <Stack direction="horizontal" gap="2">
        <Button
          emphasis="outline"
          onPress={() => {
            setValue((prev) => Math.max(0, prev - 20));
          }}
          size="sm"
        >
          -20%
        </Button>
        <Button
          emphasis="solid"
          onPress={() => {
            setValue((prev) => Math.min(100, prev + 20));
          }}
          size="sm"
        >
          +20%
        </Button>
      </Stack>
    </Stack>
  );
}

export const InteractiveControl: Story = { render: () => <InteractiveRingDemo /> };
