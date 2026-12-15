import { useState } from "react";

import { RangeSlider, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const toneOptions = [
  "neutral",
  "brand",
  "accent",
  "secondary",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const meta = {
  title: "Components/Selection/RangeSlider",
  component: RangeSlider,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Dual-thumb range slider with configurable step intervals, minimum thumb separation (minGap), value tooltips, and semantic color tones.",
      },
    },
  },
  argTypes: {
    min: {
      control: "number",
      description: "Minimum selectable bound on the track.",
      table: { category: "Behavior" },
    },
    max: {
      control: "number",
      description: "Maximum selectable bound on the track.",
      table: { category: "Behavior" },
    },
    step: {
      control: "number",
      description: "Discrete increment applied to thumb drag and keyboard arrows.",
      table: { category: "Behavior" },
    },
    minGap: {
      control: "number",
      description: "Minimum allowed numeric distance between the start and end thumbs.",
      table: { category: "Behavior" },
    },
    disabled: {
      control: "boolean",
      description: "Disables pointer and keyboard interaction on both thumbs.",
      table: { category: "State" },
    },
    showValueTooltip: {
      control: "boolean",
      description: "Displays formatted numeric tooltips above active thumbs.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: toneOptions,
      description: "Semantic color tone applied to the active track fill and thumbs.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible group label for the dual-thumb slider.",
      table: { category: "Accessibility" },
    },
    ariaLabelStart: {
      control: "text",
      description: "Accessible label announced for the lower-bound thumb.",
      table: { category: "Accessibility" },
    },
    ariaLabelEnd: {
      control: "text",
      description: "Accessible label announced for the upper-bound thumb.",
      table: { category: "Accessibility" },
    },
    formatValue: { table: { disable: true } },
    onChange: {
      action: "changed",
      description: "Callback fired with the updated [start, end] tuple.",
      table: { category: "Events" },
    },
  },
  args: {
    min: 0,
    max: 1000,
    step: 25,
    minGap: 100,
    defaultValue: [200, 750],
    disabled: false,
    showValueTooltip: true,
    tone: "brand",
    ariaLabel: "Price range",
    ariaLabelStart: "Minimum price",
    ariaLabelEnd: "Maximum price",
  },
} satisfies Meta<typeof RangeSlider>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function ControlledPriceRangeDemo() {
  const [range, setRange] = useState<readonly [number, number]>([250, 700]);

  return (
    <Stack gap="3">
      <RangeSlider
        ariaLabel="Monthly budget range"
        ariaLabelEnd="Maximum monthly budget"
        ariaLabelStart="Minimum monthly budget"
        formatValue={(val) => `$${val}`}
        max={1000}
        min={0}
        minGap={100}
        onChange={setRange}
        showValueTooltip
        step={50}
        tone="success"
        value={range}
      />
      <Text size="sm">
        Budget window: ${range[0]} – ${range[1]}
      </Text>
    </Stack>
  );
}

export const ControlledWithMinGap: Story = { render: () => <ControlledPriceRangeDemo /> };

export const TonesAndPrecision: Story = {
  render: () => (
    <Stack gap="4">
      <RangeSlider
        ariaLabel="Temperature bounds"
        defaultValue={[18, 24]}
        formatValue={(val) => `${val}°C`}
        max={40}
        min={0}
        minGap={2}
        step={1}
        tone="info"
      />
      <RangeSlider
        ariaLabel="Accent bandwidth allocation"
        defaultValue={[20, 80]}
        formatValue={(val) => `${val}%`}
        max={100}
        min={0}
        minGap={10}
        step={5}
        tone="accent"
      />
      <RangeSlider
        ariaLabel="Latency SLA window"
        defaultValue={[100, 400]}
        formatValue={(val) => `${val}ms`}
        max={1000}
        min={0}
        minGap={50}
        step={25}
        tone="warning"
      />
    </Stack>
  ),
};

export const DisabledState: Story = { args: { disabled: true, defaultValue: [300, 650] } };
