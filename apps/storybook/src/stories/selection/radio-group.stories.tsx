import { useState } from "react";

import { RadioGroup, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type RadioGroupOptions = ComponentProps<typeof RadioGroup>["options"];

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

const planOptions: RadioGroupOptions = [
  {
    value: "starter",
    label: "Starter",
    description: "Up to 3 team members and community support.",
  },
  { value: "pro", label: "Pro", description: "Unlimited collaborators, SSO, and audit logs." },
  { value: "enterprise", label: "Enterprise", description: "Dedicated cluster and custom SLAs." },
  {
    value: "legacy",
    label: "Legacy Tier",
    description: "No longer available for new workspaces.",
    disabled: true,
  },
];

const meta = {
  title: "Components/Selection/RadioGroup",
  component: RadioGroup,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Mutually exclusive radio selection group with roving arrow-key navigation, list and card layouts, horizontal/vertical axes, and semantic tones.",
      },
    },
  },
  argTypes: {
    label: {
      control: "text",
      description: "Visible legend label for the radio group.",
      table: { category: "Content" },
    },
    value: {
      control: "text",
      description: "Controlled selected radio option value.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled selected radio option value.",
      table: { category: "Content" },
    },
    orientation: {
      control: "inline-radio",
      options: ["vertical", "horizontal"],
      description: "Layout direction for radio options.",
      table: { category: "Appearance" },
    },
    variant: {
      control: "inline-radio",
      options: ["list", "card"],
      description: "Visual presentation style for each radio choice.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: toneOptions,
      description: "Semantic color tone applied to the selected radio indicator.",
      table: { category: "Appearance" },
    },
    disabled: {
      control: "boolean",
      description: "Disables selection across the entire radio group.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible group label used when no visible label is rendered.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the newly selected option value.",
      table: { category: "Events" },
    },
  },
  args: {
    label: "Billing Plan",
    options: planOptions,
    defaultValue: "pro",
    orientation: "vertical",
    variant: "list",
    tone: "brand",
    disabled: false,
  },
} satisfies Meta<typeof RadioGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CardAndHorizontalVariants: Story = {
  render: () => (
    <Stack gap="6">
      <RadioGroup defaultValue="pro" label="Card Variant" options={planOptions} variant="card" />
      <RadioGroup
        defaultValue="monthly"
        label="Billing Cadence (Horizontal)"
        options={[
          { value: "monthly", label: "Monthly" },
          { value: "quarterly", label: "Quarterly" },
          { value: "annual", label: "Annual" },
        ]}
        orientation="horizontal"
      />
    </Stack>
  ),
};

function ControlledRadioDemo() {
  const [selectedPlan, setSelectedPlan] = useState("starter");

  return (
    <Stack gap="3">
      <RadioGroup
        label="Workspace Tier"
        onChange={setSelectedPlan}
        options={planOptions}
        tone="success"
        value={selectedPlan}
        variant="card"
      />
      <Text size="sm">Selected plan: {selectedPlan}</Text>
    </Stack>
  );
}

export const ControlledSelection: Story = { render: () => <ControlledRadioDemo /> };

export const DisabledState: Story = {
  args: { disabled: true, defaultValue: "enterprise", label: "Locked Plan Selection" },
};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="4">
      {toneOptions.map((tone) => (
        <RadioGroup
          defaultValue="a"
          key={tone}
          label={`Tone: ${tone}`}
          options={[
            { value: "a", label: "Option A" },
            { value: "b", label: "Option B" },
          ]}
          orientation="horizontal"
          tone={tone}
        />
      ))}
    </Stack>
  ),
};
