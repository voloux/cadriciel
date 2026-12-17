import { useState } from "react";

import { CodeBlock, FormField, RichTextEditor, Stack } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const RICH_DEFAULT_DOCUMENT = [
  "## Design Review Summary",
  "",
  "All **optical surfaces** passed *automated* <u>AAA contrast</u> and `OKLCH` checks with ~~legacy tokens~~ removed.",
  "",
  "- Verified web, Electron, and React Native parity",
  "- Added live Markdown formatting and slash commands",
  "- [x] Complete headless editing engine",
  "- [ ] Publish release notes at [Voloux Docs](https://voloux.dev)",
  "",
  "> Format text naturally as you type, or press `/` to insert a block.",
  "",
  "```ts",
  "export const ready = true;",
  "```",
].join("\n");

const meta = {
  title: "Components/Forms/RichTextEditor",
  component: RichTextEditor,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Dependency-free rich text editor that formats Markdown as you type, with a WYSIWYG surface on web and Electron and live-styled Markdown on React Native.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled Markdown string value.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled Markdown value.",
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
    maxRows: {
      control: "number",
      description: "Maximum visible text rows before scrolling.",
      table: { category: "Appearance" },
    },
    maxLength: {
      control: "number",
      description: "Maximum grapheme count allowed in the document.",
      table: { category: "Content" },
    },
    showCount: {
      control: "boolean",
      description: "Displays the word and character count footer.",
      table: { category: "Appearance" },
    },
    toolbar: {
      control: "select",
      options: ["full", "compact", "none"],
      description: "Toolbar density (`none` hides the toolbar while keeping keyboard shortcuts).",
      table: { category: "Appearance" },
    },
    autoFocus: {
      control: "boolean",
      description: "Focuses the editor surface on mount.",
      table: { category: "Behavior" },
    },
    spellCheck: {
      control: "boolean",
      description: "Enables or disables platform spell checking.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the rich text editor.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the serialized Markdown string after every edit.",
      table: { category: "Events" },
    },
    onFocus: {
      action: "focused",
      description: "Callback fired when the editing surface receives focus.",
      table: { category: "Events" },
    },
    onBlur: {
      action: "blurred",
      description: "Callback fired when the editing surface loses focus.",
      table: { category: "Events" },
    },
    onLinkActivate: {
      action: "linkActivated",
      description: "Handler called when a link is activated with Mod+click.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    defaultValue: RICH_DEFAULT_DOCUMENT,
    placeholder: "Write formatted notes or type / for blocks...",
    disabled: false,
    readOnly: false,
    invalid: false,
    minRows: 6,
    showCount: true,
    toolbar: "full",
    ariaLabel: "Rich text document editor",
  },
} satisfies Meta<typeof RichTextEditor>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CompactAndMaxLength: Story = {
  render: () => (
    <FormField label="Short Release Note" hint="Compact toolbar with a 200-character limit.">
      <RichTextEditor
        defaultValue="Ships **live Markdown formatting** with zero third-party dependencies."
        maxLength={200}
        maxRows={6}
        minRows={4}
        showCount
        toolbar="compact"
      />
    </FormField>
  ),
};

export const ValidationAndReadOnlyStates: Story = {
  render: () => (
    <Stack gap="5">
      <FormField label="Invalid Document" error="Description must include acceptance criteria.">
        <RichTextEditor defaultValue="Draft" invalid minRows={3} />
      </FormField>
      <FormField label="Read-Only Published Memo">
        <RichTextEditor
          defaultValue="Approved by **Design Systems Architecture** on December 15."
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
    "## Release Announcement\n\nType `# `, `**bold**`, `- `, or `/` to format **live**.",
  );

  return (
    <Stack gap="3">
      <FormField label="Release Announcement">
        <RichTextEditor value={content} onChange={setContent} minRows={6} showCount />
      </FormField>
      <CodeBlock code={content} language="markdown" title="Serialized Markdown" />
    </Stack>
  );
}

export const ControlledEditor: Story = { render: () => <ControlledRichTextExample /> };
