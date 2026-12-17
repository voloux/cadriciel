import { useState } from "react";

import { FormField, Stack, TextField } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Forms/FormField",
  component: FormField,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Accessible form field wrapper pairing a label, required indicator, helper hint, validation error message, and optional live character counter with any input control.",
      },
    },
  },
  argTypes: {
    fieldId: {
      control: "text",
      description: "Explicit DOM id linking the label and helper/error messages to the control.",
      table: { category: "Accessibility" },
    },
    label: {
      control: "text",
      description: "Visible field label describing the input.",
      table: { category: "Content" },
    },
    required: {
      control: "boolean",
      description: "Displays a required indicator alongside the label.",
      table: { category: "State" },
    },
    disabled: {
      control: "boolean",
      description: "Applies disabled visual styling to the field chrome.",
      table: { category: "State" },
    },
    hint: {
      control: "text",
      description: "Supplemental helper copy rendered below the control.",
      table: { category: "Content" },
    },
    error: {
      control: "text",
      description: "Validation error message replacing the hint when present.",
      table: { category: "Content" },
    },
    characterCount: {
      control: "number",
      description: "Current character count displayed in the footer counter.",
      table: { category: "Content" },
    },
    maxCharacters: {
      control: "number",
      description: "Maximum allowed characters shown alongside the current count.",
      table: { category: "Behavior" },
    },
    testId: {
      control: "text",
      description: "Test identifier attached to the field wrapper.",
      table: { category: "Accessibility" },
    },
    children: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    label: "Workspace Name",
    hint: "Used in URLs and billing invoices.",
    required: true,
    disabled: false,
  },
  render: (args) => (
    <FormField {...args}>
      <TextField
        placeholder="voloux-studio"
        disabled={args.disabled}
        invalid={args.error !== undefined && args.error.length > 0}
      />
    </FormField>
  ),
} satisfies Meta<typeof FormField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ValidationStates: Story = {
  render: () => (
    <Stack gap="5">
      <FormField label="Project Slug" hint="Lowercase letters, numbers, and hyphens only." required>
        <TextField defaultValue="design-system" />
      </FormField>
      <FormField
        label="Billing Email"
        error="Enter a valid work email address before continuing."
        required
      >
        <TextField defaultValue="not-an-email" invalid />
      </FormField>
      <FormField label="Organization ID" hint="Assigned automatically upon creation." disabled>
        <TextField defaultValue="org_01J9VOLOUX" disabled />
      </FormField>
    </Stack>
  ),
};

function CharacterCountExample() {
  const [bio, setBio] = useState("Building tactile interfaces.");
  const maxCharacters = 80;
  const isOverLimit = bio.length > maxCharacters;

  return (
    <FormField
      label="Short Bio"
      hint="Shown on your public contributor card."
      error={isOverLimit ? "Bio exceeds the 80-character limit." : undefined}
      characterCount={bio.length}
      maxCharacters={maxCharacters}
    >
      <TextField value={bio} onChange={setBio} invalid={isOverLimit} />
    </FormField>
  );
}

export const LiveCharacterCount: Story = { render: () => <CharacterCountExample /> };
