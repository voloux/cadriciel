import { useState } from "react";

import { FormField, RichTextEditor, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Forms/RichTextEditor",
  component: RichTextEditor,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Structured rich text composer featuring inline formatting toolbar controls, slash-command insertion, and validation/read-only states.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled document content string.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled document content.",
      table: { category: "Content" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder prompt displayed when the document is empty.",
      table: { category: "Content" },
    },
    disabled: {
      control: "boolean",
      description: "Disables editing and formatting controls.",
      table: { category: "State" },
    },
    readOnly: {
      control: "boolean",
      description: "Prevents document edits while keeping content readable.",
      table: { category: "State" },
    },
    invalid: {
      control: "boolean",
      description: "Applies validation error styling to the editor frame.",
      table: { category: "State" },
    },
    minRows: {
      control: "number",
      description: "Minimum visible text rows for the editing surface.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the rich text editor.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired whenever the document content changes.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    defaultValue:
      "## Design Review Summary\n\nAll **optical surfaces** passed automated AAA contrast verification.",
    placeholder: "Write formatted notes or type / for commands...",
    disabled: false,
    readOnly: false,
    invalid: false,
    minRows: 5,
    ariaLabel: "Rich text document editor",
  },
} satisfies Meta<typeof RichTextEditor>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ValidationAndReadOnlyStates: Story = {
  render: () => (
    <Stack gap="5">
      <FormField label="Invalid Document" error="Description must include acceptance criteria.">
        <RichTextEditor defaultValue="Draft" invalid minRows={3} />
      </FormField>
      <FormField label="Read-Only Published Memo">
        <RichTextEditor
          defaultValue="Approved by Design Systems Architecture on December 15."
          readOnly
          minRows={3}
        />
      </FormField>
      <FormField label="Disabled Editor">
        <RichTextEditor defaultValue="Locked during release freeze." disabled minRows={3} />
      </FormField>
    </Stack>
  ),
};

function ControlledRichTextExample() {
  const [content, setContent] = useState(
    "Type `/` to open slash commands or use toolbar formatting controls.",
  );

  return (
    <Stack gap="3">
      <FormField label="Release Announcement">
        <RichTextEditor value={content} onChange={setContent} minRows={6} />
      </FormField>
      <Text>Character count: {content.length}</Text>
    </Stack>
  );
}

export const ControlledEditor: Story = { render: () => <ControlledRichTextExample /> };
