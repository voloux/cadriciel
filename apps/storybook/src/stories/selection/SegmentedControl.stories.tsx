import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { SegmentedControl, Stack, Text, VolouxProvider } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type SegmentedControlOptions = ComponentProps<typeof SegmentedControl>["options"];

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

const viewOptions: SegmentedControlOptions = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter", disabled: true },
];

const meta = {
  title: "Components/Selection/SegmentedControl",
  component: SegmentedControl,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Single-select segmented tab-like radio bar with animated active thumb indicator, roving keyboard navigation, RTL layout support, and semantic tones.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled active segment value.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled active segment value.",
      table: { category: "Content" },
    },
    fullWidth: {
      control: "boolean",
      description: "Stretches segments equally across the full container width.",
      table: { category: "Appearance" },
    },
    size: {
      control: "inline-radio",
      options: ["sm", "md", "lg"],
      description: "Control height and horizontal padding scale.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: toneOptions,
      description: "Semantic color tone applied to the active segment indicator.",
      table: { category: "Appearance" },
    },
    disabled: {
      control: "boolean",
      description: "Disables switching across all segments.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the radiogroup.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the newly selected segment value.",
      table: { category: "Events" },
    },
  },
  args: {
    options: viewOptions,
    defaultValue: "week",
    fullWidth: false,
    size: "md",
    tone: "brand",
    disabled: false,
    ariaLabel: "Calendar view range",
  },
} satisfies Meta<typeof SegmentedControl>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SizesAndFullWidth: Story = {
  render: () => (
    <Stack gap="4">
      <SegmentedControl
        ariaLabel="Small segmented control"
        defaultValue="day"
        options={viewOptions}
        size="sm"
      />
      <SegmentedControl
        ariaLabel="Medium segmented control"
        defaultValue="week"
        options={viewOptions}
        size="md"
      />
      <SegmentedControl
        ariaLabel="Large segmented control"
        defaultValue="month"
        options={viewOptions}
        size="lg"
      />
      <SegmentedControl
        ariaLabel="Full width segmented control"
        defaultValue="week"
        fullWidth
        options={[
          { value: "list", label: "List" },
          { value: "board", label: "Board" },
          { value: "timeline", label: "Timeline" },
        ]}
      />
    </Stack>
  ),
};

function ControlledSegmentedDemo() {
  const [period, setPeriod] = useState("week");

  return (
    <Stack gap="3">
      <SegmentedControl
        ariaLabel="Reporting interval"
        onChange={setPeriod}
        options={[
          { value: "day", label: "24 Hours" },
          { value: "week", label: "7 Days" },
          { value: "month", label: "30 Days" },
        ]}
        tone="info"
        value={period}
      />
      <Text size="sm">Active interval: {period}</Text>
    </Stack>
  );
}

export const ControlledWithTones: Story = {
  render: () => <ControlledSegmentedDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const weekOption = canvas.getByRole("radio", { name: "7 Days" });
    const monthOption = canvas.getByRole("radio", { name: "30 Days" });
    await expect(weekOption).toHaveAttribute("aria-checked", "true");
    await userEvent.click(monthOption);
    await expect(monthOption).toHaveAttribute("aria-checked", "true");
    await expect(canvas.getByText("Active interval: month")).toBeTruthy();
  },
};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="3">
      {toneOptions.map((tone) => (
        <SegmentedControl
          ariaLabel={`SegmentedControl tone ${tone}`}
          defaultValue="week"
          key={tone}
          options={[
            { value: "day", label: "Day" },
            { value: "week", label: tone },
            { value: "month", label: "Month" },
          ]}
          tone={tone}
        />
      ))}
    </Stack>
  ),
};

export const RtlDirection: Story = {
  name: "RTL Direction",
  render: () => (
    <VolouxProvider config={{ layout: { direction: "rtl" } }}>
      <Stack gap="4">
        <SegmentedControl
          ariaLabel="نطاق عرض التقويم"
          defaultValue="week"
          options={[
            { value: "day", label: "يوم" },
            { value: "week", label: "أسبوع" },
            { value: "month", label: "شهر" },
          ]}
          tone="accent"
        />
        <SegmentedControl
          ariaLabel="عرض كامل من اليمين إلى اليسار"
          defaultValue="board"
          fullWidth
          options={[
            { value: "list", label: "قائمة" },
            { value: "board", label: "لوحة" },
            { value: "timeline", label: "جدول زمني" },
          ]}
        />
      </Stack>
    </VolouxProvider>
  ),
};

export const DisabledControl: Story = {
  args: { disabled: true, defaultValue: "week", ariaLabel: "Disabled segmented control" },
};
