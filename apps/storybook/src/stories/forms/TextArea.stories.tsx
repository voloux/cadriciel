import { useState } from "react";

import { Stack, Text, TextArea } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const emphasisOptions = ["solid", "soft", "outline", "ghost", "glass"] as const;
const countModeOptions = ["characters", "words", "both"] as const;

const meta = {
  title: "Components/Forms/TextArea",
  component: TextArea,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Multiline text input with optional auto-growing height, live character/word counters, and Cmd/Ctrl+Enter submission shortcut.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled multiline text value.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled text value.",
      table: { category: "Content" },
    },
    label: {
      control: "text",
      description: "Visible label rendered above the text area.",
      table: { category: "Content" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown when empty.",
      table: { category: "Content" },
    },
    rows: {
      control: "number",
      description: "Initial visible row count.",
      table: { category: "Appearance" },
    },
    maxRows: {
      control: "number",
      description: "Upper row limit when autoGrow is enabled.",
      table: { category: "Appearance" },
    },
    autoGrow: {
      control: "boolean",
      description: "Automatically expands vertical height to fit typed lines up to maxRows.",
      table: { category: "Behavior" },
    },
    maxLength: {
      control: "number",
      description: "Maximum permitted character length.",
      table: { category: "Behavior" },
    },
    autoCapitalize: {
      control: "select",
      options: ["none", "sentences", "words", "characters"],
      description: "Letters that an on-screen keyboard writes as capitals by itself.",
      table: { category: "Behavior" },
    },
    autoCorrect: {
      control: "boolean",
      description: "Lets a keyboard replace words that it takes for typing errors.",
      table: { category: "Behavior" },
    },
    spellCheck: {
      control: "boolean",
      description: "Marks unknown words.",
      table: { category: "Behavior" },
    },
    countMode: {
      control: "inline-radio",
      options: countModeOptions,
      description: "Controls whether the footer displays character count, word count, or both.",
      table: { category: "Appearance" },
    },
    invalid: {
      control: "boolean",
      description: "Marks the text area as failing validation.",
      table: { category: "State" },
    },
    disabled: {
      control: "boolean",
      description: "Disables editing and dims the surface.",
      table: { category: "State" },
    },
    readOnly: {
      control: "boolean",
      description: "Prevents editing while keeping text selectable.",
      table: { category: "State" },
    },
    required: {
      control: "boolean",
      description: "Marks the text area as required for form submission.",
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
      description: "Callback fired when the text content changes.",
      table: { category: "Events" },
    },
    onSubmitShortcut: {
      action: "submitShortcut",
      description: "Callback fired when the user presses Cmd/Ctrl + Enter inside the field.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    label: "Release Notes",
    placeholder: "Summarize key changes, migration steps, and breaking updates...",
    rows: 4,
    maxRows: 10,
    autoGrow: true,
    maxLength: 280,
    countMode: "characters",
    emphasis: "outline",
    invalid: false,
    disabled: false,
    readOnly: false,
    required: false,
  },
} satisfies Meta<typeof TextArea>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CountModes: Story = {
  render: () => (
    <Stack gap="4">
      <TextArea
        label="Character Counter"
        defaultValue="Tracks exact character length against a 160-character budget."
        maxLength={160}
        countMode="characters"
        rows={3}
      />
      <TextArea
        label="Word Counter"
        defaultValue="Counts words for editorial summaries and release abstracts."
        countMode="words"
        rows={3}
      />
      <TextArea
        label="Both Characters and Words"
        defaultValue="Displays both character and word metrics simultaneously."
        maxLength={240}
        countMode="both"
        rows={3}
      />
    </Stack>
  ),
};

export const StatesAndEmphases: Story = {
  render: () => (
    <Stack gap="4">
      <TextArea label="Invalid State" defaultValue="Too short" invalid required rows={2} />
      <TextArea
        label="Read-Only Transcript"
        defaultValue="System audit record locked after approval."
        readOnly
        rows={2}
      />
      <TextArea
        label="Disabled Input"
        defaultValue="Editing is disabled for archived milestones."
        disabled
        rows={2}
      />
      <TextArea
        label="Glass Emphasis"
        emphasis="glass"
        placeholder="Floating composer surface..."
        rows={3}
      />
    </Stack>
  ),
};

function ControlledTextAreaExample() {
  const [notes, setNotes] = useState("Added optical refraction tokens across all form surfaces.");
  const [lastSubmitted, setLastSubmitted] = useState<string | null>(null);

  return (
    <Stack gap="3">
      <TextArea
        label="Comment (Cmd/Ctrl + Enter to submit)"
        value={notes}
        onChange={setNotes}
        onSubmitShortcut={(submitted) => {
          setLastSubmitted(submitted);
        }}
        autoGrow
        rows={3}
        maxRows={8}
        maxLength={200}
        countMode="both"
      />
      <Text>
        {lastSubmitted !== null
          ? `Last submitted (${lastSubmitted.length} chars): ${lastSubmitted}`
          : "Press Cmd/Ctrl + Enter inside the field to trigger onSubmitShortcut."}
      </Text>
    </Stack>
  );
}

export const ControlledAutoGrow: Story = { render: () => <ControlledTextAreaExample /> };
