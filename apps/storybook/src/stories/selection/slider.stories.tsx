import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Slider, Stack, Text } from "@voloux/ui";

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
  title: "Components/Selection/Slider",
  component: Slider,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Single-thumb continuous or stepped slider with optional tick marks, live value tooltips, custom formatters, keyboard stepping, and semantic tones.",
      },
    },
  },
  argTypes: {
    min: {
      control: "number",
      description: "Minimum selectable numeric bound.",
      table: { category: "Behavior" },
    },
    max: {
      control: "number",
      description: "Maximum selectable numeric bound.",
      table: { category: "Behavior" },
    },
    step: {
      control: "number",
      description: "Discrete increment step applied on drag and keyboard arrow presses.",
      table: { category: "Behavior" },
    },
    value: {
      control: "number",
      description: "Controlled numeric slider value.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "number",
      description: "Initial uncontrolled numeric slider value.",
      table: { category: "Content" },
    },
    disabled: {
      control: "boolean",
      description: "Disables pointer drag and keyboard interaction.",
      table: { category: "State" },
    },
    showTicks: {
      control: "boolean",
      description: "Renders step tick markers along the slider track.",
      table: { category: "Appearance" },
    },
    showValueTooltip: {
      control: "boolean",
      description: "Displays a live value tooltip above the slider thumb.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: toneOptions,
      description: "Semantic color tone applied to the filled track and thumb.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the slider thumb.",
      table: { category: "Accessibility" },
    },
    formatValue: { table: { disable: true } },
    onChange: {
      action: "changed",
      description: "Callback fired with the updated numeric value.",
      table: { category: "Events" },
    },
  },
  args: {
    min: 0,
    max: 100,
    step: 1,
    defaultValue: 45,
    disabled: false,
    showTicks: false,
    showValueTooltip: true,
    tone: "brand",
    ariaLabel: "Volume level",
  },
} satisfies Meta<typeof Slider>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SteppedWithTicks: Story = {
  args: {
    min: 0,
    max: 100,
    step: 20,
    defaultValue: 60,
    showTicks: true,
    showValueTooltip: true,
    formatValue: (val: number) => `${val}%`,
    ariaLabel: "Opacity percentage",
  },
};

function ControlledSliderDemo() {
  const [concurrency, setConcurrency] = useState(8);

  return (
    <Stack gap="3">
      <Slider
        ariaLabel="Worker concurrency"
        formatValue={(val) => `${val}x`}
        max={32}
        min={2}
        onChange={setConcurrency}
        showTicks
        showValueTooltip
        step={2}
        tone="info"
        value={concurrency}
      />
      <Text size="sm">Configured workers: {concurrency}</Text>
    </Stack>
  );
}

export const ControlledWithFormatter: Story = {
  render: () => <ControlledSliderDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const slider = canvas.getByRole("slider", { name: "Worker concurrency" });
    await expect(slider).toHaveAttribute("aria-valuenow", "8");
    slider.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(slider).toHaveAttribute("aria-valuenow", "10");
    await expect(canvas.getByText("Configured workers: 10")).toBeTruthy();
  },
};

export const TonesAndDisabled: Story = {
  render: () => (
    <Stack gap="4">
      <Slider ariaLabel="Accent slider" defaultValue={65} tone="accent" />
      <Slider ariaLabel="Success slider" defaultValue={80} tone="success" />
      <Slider ariaLabel="Warning slider" defaultValue={55} tone="warning" />
      <Slider ariaLabel="Danger slider" defaultValue={25} tone="danger" />
      <Slider ariaLabel="Disabled slider" defaultValue={40} disabled />
    </Stack>
  ),
};
