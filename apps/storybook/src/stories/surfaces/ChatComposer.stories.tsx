import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { ChatComposer, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type ChatComposerAttachment = NonNullable<
  ComponentProps<typeof ChatComposer>["attachments"]
>[number];
type ChatComposerSuggestion = NonNullable<ComponentProps<typeof ChatComposer>["mentions"]>[number];

const sampleMentions: readonly ChatComposerSuggestion[] = [
  { id: "m-1", label: "elena", description: "Staff Engineer", trigger: "@" },
  { id: "m-2", label: "marcus", description: "Design Lead", trigger: "@" },
  { id: "m-3", label: "sora", description: "Product Manager", trigger: "@" },
];

const sampleCommands: readonly ChatComposerSuggestion[] = [
  { id: "c-1", label: "summarize", description: "Summarize the thread", trigger: "/" },
  { id: "c-2", label: "assign", description: "Assign a reviewer", trigger: "/" },
  { id: "c-3", label: "schedule", description: "Schedule a follow-up", trigger: "/" },
];

const initialAttachments: readonly ChatComposerAttachment[] = [
  { id: "a-1", name: "contrast-audit.png", sizeLabel: "420 KB", kind: "image" },
  { id: "a-2", name: "release-notes.md", sizeLabel: "14 KB", kind: "file" },
];

const meta = {
  title: "Components/Surfaces/ChatComposer",
  component: ChatComposer,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Multi-line chat input composer with mention and slash-command autocomplete, attachment chips, voice-note recording state, and streaming stop controls.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled draft text value.",
      table: { category: "State" },
    },
    defaultValue: {
      control: "text",
      description: "Initial draft text when uncontrolled.",
      table: { category: "State" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder prompt displayed when the input is empty.",
      table: { category: "Content" },
    },
    disabled: {
      control: "boolean",
      description: "Disables text entry, attachments, and send actions.",
      table: { category: "State" },
    },
    streaming: {
      control: "boolean",
      description: "Replaces the send button with an active stop-generation control.",
      table: { category: "State" },
    },
    enableVoiceNote: {
      control: "boolean",
      description: "Displays the microphone toggle for voice-note recording.",
      table: { category: "Behavior" },
    },
    recording: {
      control: "boolean",
      description: "Controlled active voice-recording state.",
      table: { category: "State" },
    },
    maxRows: {
      control: { type: "number", min: 2, max: 12, step: 1 },
      description: "Maximum visible text rows before the input scrolls vertically.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the message text input.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback invoked whenever the draft text changes.",
      table: { category: "Events" },
    },
    onSend: {
      action: "sent",
      description: "Callback invoked with the submitted message text.",
      table: { category: "Events" },
    },
    onStop: {
      action: "stopped",
      description: "Callback invoked when the stop-generation button is pressed while streaming.",
      table: { category: "Events" },
    },
    onRemoveAttachment: {
      action: "attachmentRemoved",
      description: "Callback invoked with the ID of a removed attachment.",
      table: { category: "Events" },
    },
    onSelectSuggestion: {
      action: "suggestionSelected",
      description: "Callback invoked when a mention or command suggestion is chosen.",
      table: { category: "Events" },
    },
    onRecordingChange: {
      action: "recordingChanged",
      description: "Callback invoked when voice-note recording toggles.",
      table: { category: "Events" },
    },
  },
  args: {
    defaultValue: "",
    placeholder: "Message #design-systems (type @ to mention or / for commands)...",
    disabled: false,
    streaming: false,
    attachments: initialAttachments,
    mentions: sampleMentions,
    commands: sampleCommands,
    enableVoiceNote: true,
    maxRows: 6,
  },
} satisfies Meta<typeof ChatComposer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

const InteractiveControlledComposerDemo = () => {
  const [draft, setDraft] = useState("Sharing the updated audit files ");
  const [attachments, setAttachments] =
    useState<readonly ChatComposerAttachment[]>(initialAttachments);
  const [sentMessages, setSentMessages] = useState<readonly string[]>([]);
  const [recording, setRecording] = useState(false);

  return (
    <Stack gap="3">
      <ChatComposer
        attachments={attachments}
        commands={sampleCommands}
        enableVoiceNote
        mentions={sampleMentions}
        onChange={setDraft}
        onRecordingChange={setRecording}
        onRemoveAttachment={(attachmentId) => {
          setAttachments((prev) => prev.filter((item) => item.id !== attachmentId));
        }}
        onSend={(text) => {
          if (text.trim().length > 0) {
            setSentMessages((prev) => [...prev, text]);
            setDraft("");
          }
        }}
        placeholder="Write a reply..."
        recording={recording}
        value={draft}
      />
      <Text size="xs" tone="secondary">
        Recording: {recording ? "Active" : "Idle"} | Sent count: {sentMessages.length}
      </Text>
    </Stack>
  );
};

export const InteractiveControlledComposer: Story = {
  render: () => <InteractiveControlledComposerDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText("Message input");

    await userEvent.type(input, "Ready for release.");
    const sendButton = canvas.getByRole("button", { name: "Send message" });
    await userEvent.click(sendButton);

    await expect(canvas.getByText(/Sent count: 1/i)).toBeInTheDocument();
  },
};

export const StreamingAndDisabledStates: Story = {
  render: () => (
    <Stack gap="4">
      <Stack gap="1">
        <Text size="sm" weight="medium">
          Streaming Response (Stop Control Active)
        </Text>
        <ChatComposer
          defaultValue="Generating summary..."
          placeholder="Assistant is responding..."
          streaming
        />
      </Stack>
      <Stack gap="1">
        <Text size="sm" weight="medium">
          Disabled Composer
        </Text>
        <ChatComposer disabled placeholder="You do not have permission to post in this channel." />
      </Stack>
    </Stack>
  ),
};
