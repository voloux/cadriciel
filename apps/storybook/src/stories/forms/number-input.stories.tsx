import { useState } from "react";

import { FormField, NumberInput, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const emphasisOptions = ["solid", "soft", "outline", "ghost", "glass"] as const;

const meta = {
  title: "Components/Forms/NumberInput",
  component: NumberInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Numeric input with increment and decrement steppers, keyboard arrow support, min/max clamping, and configurable decimal precision.",
      },
    },
  },
  argTypes: {
    value: {
      control: "number",
      description: "Controlled numeric value.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "number",
      description: "Initial uncontrolled numeric value.",
      table: { category: "Content" },
    },
    min: {
      control: "number",
      description: "Lower inclusive bound for the numeric value.",
      table: { category: "Behavior" },
    },
    max: {
      control: "number",
      description: "Upper inclusive bound for the numeric value.",
      table: { category: "Behavior" },
    },
    step: {
      control: "number",
      description: "Increment and decrement delta applied by stepper controls and arrow keys.",
      table: { category: "Behavior" },
    },
    precision: {
      control: "number",
      description: "Fixed number of decimal places formatted after edits.",
      table: { category: "Behavior" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown when empty.",
      table: { category: "Content" },
    },
    invalid: {
      control: "boolean",
      description: "Marks the input as failing validation.",
      table: { category: "State" },
    },
    disabled: {
      control: "boolean",
      description: "Disables text entry and stepper buttons.",
      table: { category: "State" },
    },
    readOnly: {
      control: "boolean",
      description: "Prevents editing while keeping the value readable and focusable.",
      table: { category: "State" },
    },
    required: {
      control: "boolean",
      description: "Marks the input as required for form validation.",
      table: { category: "State" },
    },
    emphasis: {
      control: "select",
      options: emphasisOptions,
      description: "Surface visual emphasis style.",
      table: { category: "Appearance" },
    },
    name: {
      control: "text",
      description: "Form field name attribute.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced by screen readers.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the updated numeric value.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    defaultValue: 24,
    min: 0,
    max: 100,
    step: 1,
    precision: 0,
    placeholder: "Enter quantity",
    emphasis: "outline",
    invalid: false,
    disabled: false,
    readOnly: false,
    required: false,
    ariaLabel: "Quantity",
  },
} satisfies Meta<typeof NumberInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const PrecisionAndStepVariants: Story = {
  render: () => (
    <Stack gap="4">
      <FormField label="Integer Step (step = 5, range 0–100)">
        <NumberInput defaultValue={25} min={0} max={100} step={5} precision={0} />
      </FormField>
      <FormField label="Decimal Precision (step = 0.25, precision = 2)">
        <NumberInput defaultValue={1.5} min={0} max={10} step={0.25} precision={2} />
      </FormField>
      <FormField label="Negative Range (range -50 to 50)">
        <NumberInput defaultValue={-12} min={-50} max={50} step={2} />
      </FormField>
    </Stack>
  ),
};

export const ValidationAndStates: Story = {
  render: () => (
    <Stack gap="4">
      <FormField label="Invalid Value" error="Must be at least 10 seats.">
        <NumberInput defaultValue={4} min={10} max={500} invalid />
      </FormField>
      <FormField label="Read-Only Limit">
        <NumberInput defaultValue={1000} readOnly />
      </FormField>
      <FormField label="Disabled Input">
        <NumberInput defaultValue={42} disabled />
      </FormField>
    </Stack>
  ),
};

function ControlledNumberExample() {
  const [seats, setSeats] = useState(12);
  const unitPrice = 29;

  return (
    <Stack gap="3">
      <FormField label="Team Seats" hint="Billed monthly at $29 per seat.">
        <NumberInput
          value={seats}
          onChange={setSeats}
          min={1}
          max={250}
          step={1}
          ariaLabel="Team seats"
        />
      </FormField>
      <Text>
        Selected seats: {seats} | Estimated monthly total: ${seats * unitPrice}
      </Text>
    </Stack>
  );
}

export const ControlledSeatCalculator: Story = { render: () => <ControlledNumberExample /> };
