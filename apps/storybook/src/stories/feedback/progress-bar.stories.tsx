import { useState } from "react";

import { Button, ProgressBar, Stack, Text } from "@voloux/ui";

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
const sizes = ["sm", "md", "lg"] as const;

const meta = {
  title: "Components/Feedback/ProgressBar",
  component: ProgressBar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Linear progress indicator supporting determinate values, secondary buffer tracks, segmented steps, and indeterminate animation.",
      },
    },
  },
  argTypes: {
    value: {
      control: { type: "range", min: 0, max: 100, step: 1 },
      description: "Current completion percentage from 0 to 100.",
      table: { category: "State" },
    },
    bufferValue: {
      control: { type: "range", min: 0, max: 100, step: 1 },
      description: "Secondary buffered percentage rendered ahead of the primary fill.",
      table: { category: "State" },
    },
    indeterminate: {
      control: "boolean",
      description: "Displays a continuous animated sweep when completion is unknown.",
      table: { category: "State" },
    },
    segments: {
      control: { type: "number", min: 0, max: 10 },
      description: "Splits the track into discrete step segments when greater than 0.",
      table: { category: "Appearance" },
    },
    showLabel: {
      control: "boolean",
      description: "Displays the label and percentage readout alongside the track.",
      table: { category: "Appearance" },
    },
    label: {
      control: "text",
      description: "Visible caption describing the ongoing operation.",
      table: { category: "Content" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied to the progress fill.",
      table: { category: "Appearance" },
    },
    size: {
      control: "select",
      options: sizes,
      description: "Track thickness preset.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name for the progressbar role when no visible label is shown.",
      table: { category: "Accessibility" },
    },
    ariaValueText: {
      control: "text",
      description: "Human-readable value description announced by screen readers.",
      table: { category: "Accessibility" },
    },
  },
  args: {
    value: 64,
    indeterminate: false,
    showLabel: true,
    label: "Uploading assets",
    tone: "brand",
    size: "md",
  },
} satisfies Meta<typeof ProgressBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SizesAndTones: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="3">
        <Text size="sm" weight="medium">
          Sizes
        </Text>
        {sizes.map((size) => (
          <ProgressBar
            key={size}
            label={`Size: ${size}`}
            showLabel
            size={size}
            tone="brand"
            value={70}
          />
        ))}
      </Stack>

      <Stack gap="3">
        <Text size="sm" weight="medium">
          Semantic Tones
        </Text>
        {tones.map((tone, index) => (
          <ProgressBar
            key={tone}
            label={tone}
            showLabel
            tone={tone}
            value={Math.min(100, 30 + index * 11)}
          />
        ))}
      </Stack>
    </Stack>
  ),
};

export const IndeterminateBufferAndSegments: Story = {
  render: () => (
    <Stack gap="4">
      <ProgressBar indeterminate label="Preparing workspace..." showLabel tone="info" />
      <ProgressBar
        bufferValue={82}
        label="Streaming media buffer"
        showLabel
        tone="brand"
        value={48}
      />
      <ProgressBar
        label="Onboarding steps (3 of 5)"
        segments={5}
        showLabel
        tone="success"
        value={60}
      />
    </Stack>
  ),
};

function InteractiveProgressDemo() {
  const [progress, setProgress] = useState(25);

  return (
    <Stack gap="4">
      <ProgressBar
        label="Build pipeline"
        showLabel
        tone={progress === 100 ? "success" : "brand"}
        value={progress}
      />
      <Stack direction="horizontal" gap="2">
        <Button
          emphasis="outline"
          onPress={() => {
            setProgress((prev) => Math.max(0, prev - 15));
          }}
          size="sm"
        >
          -15%
        </Button>
        <Button
          emphasis="solid"
          onPress={() => {
            setProgress((prev) => Math.min(100, prev + 15));
          }}
          size="sm"
        >
          +15%
        </Button>
        <Button
          emphasis="ghost"
          onPress={() => {
            setProgress(0);
          }}
          size="sm"
        >
          Reset
        </Button>
      </Stack>
    </Stack>
  );
}

export const InteractiveProgress: Story = { render: () => <InteractiveProgressDemo /> };
