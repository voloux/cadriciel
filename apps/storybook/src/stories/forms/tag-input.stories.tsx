import { useState } from "react";

import { Button, FormField, Stack, TagInput, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Forms/TagInput",
  component: TagInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Tokenized tag entry input supporting customizable delimiters, maximum tag limits, duplicate prevention, and keyboard chip removal.",
      },
    },
  },
  argTypes: {
    tags: {
      control: "object",
      description: "Controlled array of active tag strings.",
      table: { category: "Content" },
    },
    defaultTags: {
      control: "object",
      description: "Initial uncontrolled array of tags.",
      table: { category: "Content" },
    },
    maxTags: {
      control: "number",
      description: "Maximum number of tags permitted in the list.",
      table: { category: "Behavior" },
    },
    delimiters: {
      control: "object",
      description: "Key or character delimiters that commit the current text as a tag.",
      table: { category: "Behavior" },
    },
    allowDuplicates: {
      control: "boolean",
      description: "Allows identical tag values to be added multiple times when enabled.",
      table: { category: "Behavior" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown inside the text input.",
      table: { category: "Content" },
    },
    disabled: {
      control: "boolean",
      description: "Disables adding and removing tags.",
      table: { category: "State" },
    },
    invalid: {
      control: "boolean",
      description: "Applies validation error styling to the container.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the tag input.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the updated tag array whenever tags are added or removed.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    defaultTags: ["design-tokens", "accessibility", "motion"],
    maxTags: 8,
    delimiters: [",", "Enter"],
    allowDuplicates: false,
    placeholder: "Add a tag and press Enter...",
    disabled: false,
    invalid: false,
    ariaLabel: "Component tags",
  },
} satisfies Meta<typeof TagInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ConstraintsAndDelimiters: Story = {
  render: () => (
    <Stack gap="4">
      <FormField
        label="Max 3 Tags (Comma or Space Delimited)"
        hint="Limit reached after 3 entries."
      >
        <TagInput
          defaultTags={["ios", "web"]}
          maxTags={3}
          delimiters={[",", " ", "Enter"]}
          placeholder="Add one more platform..."
        />
      </FormField>
      <FormField label="Duplicates Allowed">
        <TagInput
          defaultTags={["priority", "priority"]}
          allowDuplicates
          placeholder="Type a repeated tag..."
        />
      </FormField>
    </Stack>
  ),
};

export const States: Story = {
  render: () => (
    <Stack gap="4">
      <FormField label="Invalid Tag List" error="At least one release label is required.">
        <TagInput defaultTags={[]} invalid placeholder="Add release label..." />
      </FormField>
      <FormField label="Disabled Tags">
        <TagInput defaultTags={["locked", "archived"]} disabled />
      </FormField>
    </Stack>
  ),
};

function ControlledTagInputExample() {
  const [tags, setTags] = useState<readonly string[]>(["react", "typescript", "voloux"]);

  return (
    <Stack gap="3">
      <FormField label="Package Keywords" hint={`${tags.length} of 6 keywords used.`}>
        <TagInput tags={tags} onChange={setTags} maxTags={6} placeholder="Add keyword..." />
      </FormField>
      <Stack direction="horizontal" gap="3" align="center">
        <Button
          emphasis="outline"
          onPress={() => {
            setTags([]);
          }}
        >
          Clear All
        </Button>
        <Text>Serialized: {tags.length > 0 ? tags.join(", ") : "(none)"}</Text>
      </Stack>
    </Stack>
  );
}

export const ControlledTags: Story = { render: () => <ControlledTagInputExample /> };
