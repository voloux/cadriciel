import { useState } from "react";

import { CheckboxGroup, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type CheckboxGroupOptions = ComponentProps<typeof CheckboxGroup>["options"];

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

const permissionOptions: CheckboxGroupOptions = [
  {
    value: "read",
    label: "Read repositories",
    description: "Clone repositories and inspect commit history.",
  },
  {
    value: "write",
    label: "Push commits",
    description: "Create branches and push updates to pull requests.",
  },
  {
    value: "deploy",
    label: "Deploy environments",
    description: "Promote staging artifacts to production.",
  },
  {
    value: "admin",
    label: "Manage billing",
    description: "Restricted to workspace owners.",
    disabled: true,
  },
];

const meta = {
  title: "Components/Selection/CheckboxGroup",
  component: CheckboxGroup,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Coordinated multi-select checkbox group supporting list and card layouts, horizontal/vertical orientation, select-all toggle, and min/max selection bounds.",
      },
    },
  },
  argTypes: {
    label: {
      control: "text",
      description: "Group legend label describing the set of choices.",
      table: { category: "Content" },
    },
    description: {
      control: "text",
      description: "Helper text displayed beneath the group label.",
      table: { category: "Content" },
    },
    selectAllLabel: {
      control: "text",
      description: "Label for an optional parent select-all checkbox.",
      table: { category: "Content" },
    },
    variant: {
      control: "inline-radio",
      options: ["list", "card"],
      description: "Visual layout style for group options.",
      table: { category: "Appearance" },
    },
    orientation: {
      control: "inline-radio",
      options: ["vertical", "horizontal"],
      description: "Layout axis for arranging group items.",
      table: { category: "Appearance" },
    },
    min: {
      control: "number",
      description: "Minimum number of selections required.",
      table: { category: "Behavior" },
    },
    max: {
      control: "number",
      description: "Maximum number of selections allowed simultaneously.",
      table: { category: "Behavior" },
    },
    tone: {
      control: "select",
      options: toneOptions,
      description: "Semantic color tone applied to checked items in the group.",
      table: { category: "Appearance" },
    },
    disabled: {
      control: "boolean",
      description: "Disables every checkbox within the group.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible group label used when no visible label is provided.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the updated array of selected option values.",
      table: { category: "Events" },
    },
  },
  args: {
    label: "Access Permissions",
    description: "Choose capabilities granted to this API token.",
    options: permissionOptions,
    defaultValue: ["read"],
    variant: "list",
    orientation: "vertical",
    tone: "brand",
    disabled: false,
  },
} satisfies Meta<typeof CheckboxGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CardVariantAndHorizontal: Story = {
  render: () => (
    <Stack gap="6">
      <CheckboxGroup
        defaultValue={["read", "write"]}
        description="Selectable cards for richer multi-option layouts."
        label="Card Variant"
        options={permissionOptions}
        variant="card"
      />
      <CheckboxGroup
        defaultValue={["read"]}
        label="Horizontal Orientation"
        options={[
          { value: "read", label: "Read" },
          { value: "write", label: "Write" },
          { value: "deploy", label: "Deploy" },
        ]}
        orientation="horizontal"
      />
    </Stack>
  ),
};

function ControlledConstraintsDemo() {
  const [values, setValues] = useState<readonly string[]>(["read", "write"]);

  return (
    <Stack gap="3">
      <CheckboxGroup
        description="Select between 1 and 2 scopes, or toggle all available scopes."
        label="Token Scopes (min 1, max 2)"
        max={2}
        min={1}
        onChange={setValues}
        options={[
          { value: "read", label: "Read" },
          { value: "write", label: "Write" },
          { value: "deploy", label: "Deploy" },
          { value: "audit", label: "Audit Logs" },
        ]}
        selectAllLabel="Select all scopes"
        value={values}
      />
      <Text size="sm">Active scopes: {values.join(", ")}</Text>
    </Stack>
  );
}

export const ControlledWithSelectAllAndBounds: Story = {
  render: () => <ControlledConstraintsDemo />,
};

export const DisabledGroup: Story = {
  args: { disabled: true, defaultValue: ["read", "write"], label: "Locked Permissions" },
};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="4">
      {toneOptions.map((tone) => (
        <CheckboxGroup
          defaultValue={["read"]}
          key={tone}
          label={`Tone: ${tone}`}
          options={[
            { value: "read", label: "Read" },
            { value: "write", label: "Write" },
          ]}
          orientation="horizontal"
          tone={tone}
        />
      ))}
    </Stack>
  ),
};
