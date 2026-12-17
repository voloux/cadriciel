import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Select, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type SelectOptions = ComponentProps<typeof Select>["options"];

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

const regionOptions: SelectOptions = [
  { value: "us-east-1", label: "US East (Virginia)", description: "Low latency for North America" },
  { value: "us-west-2", label: "US West (Oregon)", description: "Pacific region cluster" },
  { value: "eu-central-1", label: "EU Central (Frankfurt)", description: "GDPR-resident cluster" },
  { value: "ap-northeast-1", label: "Asia Pacific (Tokyo)", description: "East Asia edge" },
  {
    value: "sa-east-1",
    label: "South America (Sao Paulo)",
    description: "Maintenance window active",
    disabled: true,
  },
];

const groupedOptions: SelectOptions = [
  {
    label: "Americas",
    options: [
      { value: "us-east-1", label: "US East (Virginia)" },
      { value: "us-west-2", label: "US West (Oregon)" },
    ],
  },
  {
    label: "Europe & Asia",
    options: [
      { value: "eu-central-1", label: "EU Central (Frankfurt)" },
      { value: "ap-northeast-1", label: "Asia Pacific (Tokyo)" },
    ],
  },
];

const meta = {
  title: "Components/Selection/Select",
  component: Select,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Single-select dropdown supporting grouped options, descriptions, optional live search filtering, keyboard navigation, three sizes, and semantic tones.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled selected option value.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled selected option value.",
      table: { category: "Content" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown when no option is selected.",
      table: { category: "Content" },
    },
    searchable: {
      control: "boolean",
      description: "Renders a search input inside the dropdown to filter options.",
      table: { category: "Behavior" },
    },
    searchPlaceholder: {
      control: "text",
      description: "Placeholder text inside the dropdown search filter.",
      table: { category: "Content" },
    },
    emptyText: {
      control: "text",
      description: "Fallback copy shown when no options match the search query.",
      table: { category: "Content" },
    },
    disabled: {
      control: "boolean",
      description: "Disables opening the select dropdown.",
      table: { category: "State" },
    },
    size: {
      control: "inline-radio",
      options: ["sm", "md", "lg"],
      description: "Trigger height and typography density.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: toneOptions,
      description: "Semantic color tone applied to focus rings and selected option checkmarks.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the select trigger and listbox.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the newly selected option value.",
      table: { category: "Events" },
    },
  },
  args: {
    options: regionOptions,
    placeholder: "Select a deployment region",
    searchable: false,
    searchPlaceholder: "Filter regions...",
    emptyText: "No matching regions",
    disabled: false,
    size: "md",
    tone: "brand",
    ariaLabel: "Deployment region",
  },
} satisfies Meta<typeof Select>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const GroupedAndSearchable: Story = {
  args: {
    options: groupedOptions,
    searchable: true,
    defaultValue: "eu-central-1",
    searchPlaceholder: "Search cloud regions...",
  },
};

function ControlledSelectDemo() {
  const [region, setRegion] = useState("us-east-1");

  return (
    <Stack gap="3">
      <Select
        ariaLabel="Controlled region select"
        onChange={setRegion}
        options={regionOptions}
        searchable
        value={region}
      />
      <Text size="sm">Selected region: {region}</Text>
    </Stack>
  );
}

export const ControlledState: Story = {
  render: () => <ControlledSelectDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("combobox", { name: "Controlled region select" });
    await userEvent.click(trigger);
    const frankfurtOption = canvas.getByRole("option", { name: /EU Central \(Frankfurt\)/i });
    await userEvent.click(frankfurtOption);
    await expect(canvas.getByText("Selected region: eu-central-1")).toBeTruthy();
  },
};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="3">
      {toneOptions.map((tone) => (
        <Select
          ariaLabel={`Select tone ${tone}`}
          defaultValue="us-east-1"
          key={tone}
          options={regionOptions}
          tone={tone}
        />
      ))}
    </Stack>
  ),
};

export const SizesAndDisabled: Story = {
  render: () => (
    <Stack gap="4">
      <Select ariaLabel="Small select" defaultValue="us-east-1" options={regionOptions} size="sm" />
      <Select
        ariaLabel="Medium select"
        defaultValue="us-west-2"
        options={regionOptions}
        size="md"
      />
      <Select
        ariaLabel="Large select"
        defaultValue="eu-central-1"
        options={regionOptions}
        size="lg"
      />
      <Select
        ariaLabel="Disabled select"
        defaultValue="us-east-1"
        disabled
        options={regionOptions}
      />
    </Stack>
  ),
};
