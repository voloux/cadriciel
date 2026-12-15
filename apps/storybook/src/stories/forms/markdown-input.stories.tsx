import { useState } from "react";

import { FormField, MarkdownInput, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const modeOptions = ["write", "preview", "split"] as const;

const sampleMarkdown = [
  "# Voloux v2.0 Changelog",
  "",
  "Uniform token compilation across **125 components** with zero-runtime drift.",
  "",
  "- Added `CurrencyInput` integer minor-unit formatting",
  "- Improved keyboard navigation across `OtpInput` and `PinPad`",
  "- Enforced WCAG contrast guards in dark and high-contrast schemes",
].join("\n");

const meta = {
  title: "Components/Forms/MarkdownInput",
  component: MarkdownInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Markdown authoring control supporting write, preview, and split-pane modes with formatting toolbar shortcuts and character-limit enforcement.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled Markdown source text.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled Markdown text.",
      table: { category: "Content" },
    },
    mode: {
      control: "inline-radio",
      options: modeOptions,
      description: "Controlled editor view mode (write, preview, or split).",
      table: { category: "Appearance" },
    },
    defaultMode: {
      control: "inline-radio",
      options: modeOptions,
      description: "Initial uncontrolled editor view mode.",
      table: { category: "Appearance" },
    },
    maxLength: {
      control: "number",
      description: "Maximum allowed character count for the Markdown document.",
      table: { category: "Behavior" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown when the editor is empty.",
      table: { category: "Content" },
    },
    disabled: {
      control: "boolean",
      description: "Disables editing and toolbar controls.",
      table: { category: "State" },
    },
    readOnly: {
      control: "boolean",
      description: "Prevents content edits while keeping text selectable.",
      table: { category: "State" },
    },
    invalid: {
      control: "boolean",
      description: "Displays validation error styling around the editor.",
      table: { category: "State" },
    },
    rows: {
      control: "number",
      description: "Visible row height of the Markdown textarea.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the Markdown editor.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired whenever the Markdown text changes.",
      table: { category: "Events" },
    },
    onModeChange: {
      action: "modeChanged",
      description: "Callback fired when the user switches between write, preview, and split modes.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    defaultValue: sampleMarkdown,
    defaultMode: "split",
    maxLength: 2000,
    placeholder: "Write Markdown documentation...",
    disabled: false,
    readOnly: false,
    invalid: false,
    rows: 8,
    ariaLabel: "Markdown editor",
  },
} satisfies Meta<typeof MarkdownInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ViewModes: Story = {
  render: () => (
    <Stack gap="5">
      <FormField label="Write Mode">
        <MarkdownInput defaultValue={sampleMarkdown} defaultMode="write" rows={5} />
      </FormField>
      <FormField label="Preview Mode">
        <MarkdownInput defaultValue={sampleMarkdown} defaultMode="preview" rows={5} />
      </FormField>
      <FormField label="Split Mode">
        <MarkdownInput defaultValue={sampleMarkdown} defaultMode="split" rows={5} />
      </FormField>
    </Stack>
  ),
};

export const States: Story = {
  render: () => (
    <Stack gap="5">
      <FormField label="Invalid Markdown" error="Documentation body cannot be empty.">
        <MarkdownInput defaultValue="" invalid rows={4} />
      </FormField>
      <FormField label="Read-Only Specification">
        <MarkdownInput defaultValue="Read-only **specification** content." readOnly rows={3} />
      </FormField>
      <FormField label="Disabled Markdown Input">
        <MarkdownInput defaultValue="Archived release note." disabled rows={3} />
      </FormField>
    </Stack>
  ),
};

function ControlledMarkdownExample() {
  const [markdown, setMarkdown] = useState(sampleMarkdown);
  const [mode, setMode] = useState<"write" | "preview" | "split">("split");

  return (
    <Stack gap="3">
      <FormField label="Controlled Markdown Composer">
        <MarkdownInput
          value={markdown}
          onChange={setMarkdown}
          mode={mode}
          onModeChange={setMode}
          maxLength={1000}
          rows={7}
        />
      </FormField>
      <Text>
        Active mode: {mode} | Length: {markdown.length} / 1000
      </Text>
    </Stack>
  );
}

export const ControlledWithModeState: Story = { render: () => <ControlledMarkdownExample /> };
