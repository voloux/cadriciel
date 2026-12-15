import { useState } from "react";
import { fn } from "storybook/test";

import { Badge, Button, Stack, SwipeableRow, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

interface InboxMessage {
  readonly id: string;
  readonly sender: string;
  readonly subject: string;
  readonly pinned: boolean;
}

const initialMessages: readonly InboxMessage[] = [
  { id: "m1", sender: "Elena Rostova", subject: "Q3 Design System Roadmap Review", pinned: false },
  { id: "m2", sender: "Marcus Vance", subject: "Incident #412 Post-Mortem Notes", pinned: true },
  {
    id: "m3",
    sender: "Priya Nair",
    subject: "Updated Accessibility Audit Checklist",
    pinned: false,
  },
];

const actionTones = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;

type SwipeActionTone = (typeof actionTones)[number];

interface SwipeableRowStoryArgs extends ComponentProps<typeof SwipeableRow> {
  readonly tone?: SwipeActionTone | undefined;
}

const meta = {
  title: "Components/Collections/SwipeableRow",
  component: SwipeableRow,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Gesture-enabled list row revealing semantic leading and trailing actions on horizontal swipe with configurable distance and velocity thresholds.",
      },
    },
  },
  argTypes: {
    thresholdPx: {
      control: { type: "number", min: 24, max: 160, step: 8 },
      description: "Horizontal swipe distance in pixels required to commit an action.",
      table: { category: "Behavior" },
    },
    velocityThreshold: {
      control: { type: "number", min: 0.1, max: 2, step: 0.1 },
      description: "Minimum pointer velocity required to commit a quick flick gesture.",
      table: { category: "Behavior" },
    },
    disabled: {
      control: "boolean",
      description: "Disables swipe gestures and action triggers for the row.",
      table: { category: "State" },
    },
    tone: {
      control: "select",
      options: actionTones,
      description: "Semantic tone applied to the primary leading swipe action.",
      table: { category: "Appearance" },
    },
    onSwipeCommit: {
      action: "swipeCommitted",
      description: "Callback invoked when a swipe gesture crosses the commit threshold.",
      table: { category: "Events" },
    },
    leadingActions: { table: { disable: true } },
    trailingActions: { table: { disable: true } },
    children: { table: { disable: true } },
  },
  args: {
    thresholdPx: 64,
    velocityThreshold: 0.5,
    disabled: false,
    tone: "accent",
    leadingActions: [
      { id: "pin", label: "Pin", tone: "info", onAction: fn() },
      { id: "star", label: "Highlight", tone: "accent", onAction: fn() },
    ],
    trailingActions: [
      { id: "archive", label: "Archive", tone: "warning", onAction: fn() },
      { id: "delete", label: "Delete", tone: "danger", onAction: fn() },
    ],
    children: (
      <Stack gap="1" style={{ padding: "12px 16px" }}>
        <Text size="sm" weight="semibold">
          Elena Rostova
        </Text>
        <Text size="xs" tone="secondary">
          Drag left or right on this row to reveal leading and trailing swipe actions.
        </Text>
      </Stack>
    ),
  },
} satisfies Meta<SwipeableRowStoryArgs>;

export default meta;
type Story = StoryObj<SwipeableRowStoryArgs>;

export const Playground: Story = {
  render: (args) => {
    const { tone, leadingActions, ...rowProps } = args;
    const themedLeadingActions =
      tone === undefined || leadingActions === undefined
        ? leadingActions
        : leadingActions.map((action) => (action.id === "star" ? { ...action, tone } : action));
    return <SwipeableRow {...rowProps} leadingActions={themedLeadingActions} />;
  },
};

export const InteractiveInbox: Story = {
  render: function InteractiveInboxStory() {
    const [messages, setMessages] = useState<readonly InboxMessage[]>(initialMessages);
    const [lastAction, setLastAction] = useState<string>("None yet");

    const togglePin = (id: string) => {
      setMessages((prev) =>
        prev.map((msg) => (msg.id === id ? { ...msg, pinned: !msg.pinned } : msg)),
      );
      setLastAction(`Toggled pin on ${id}`);
    };

    const removeMessage = (id: string, verb: string) => {
      setMessages((prev) => prev.filter((msg) => msg.id !== id));
      setLastAction(`${verb} ${id}`);
    };

    return (
      <Stack gap="3" style={{ maxWidth: 480 }}>
        <Stack align="center" direction="horizontal" justify="between">
          <Text size="xs" tone="secondary">
            Last action: {lastAction}
          </Text>
          <Button
            emphasis="ghost"
            onPress={() => {
              setMessages(initialMessages);
              setLastAction("Reset inbox");
            }}
            size="sm"
          >
            Reset
          </Button>
        </Stack>

        {messages.length === 0 ? (
          <Text size="sm" tone="secondary">
            Inbox cleared. Click Reset to restore messages.
          </Text>
        ) : (
          <Stack gap="2">
            {messages.map((message) => (
              <SwipeableRow
                key={message.id}
                leadingActions={[
                  {
                    id: "pin",
                    label: message.pinned ? "Unpin" : "Pin",
                    tone: "info",
                    onAction: () => {
                      togglePin(message.id);
                    },
                  },
                ]}
                trailingActions={[
                  {
                    id: "archive",
                    label: "Archive",
                    tone: "warning",
                    onAction: () => {
                      removeMessage(message.id, "Archived");
                    },
                  },
                  {
                    id: "delete",
                    label: "Delete",
                    tone: "danger",
                    onAction: () => {
                      removeMessage(message.id, "Deleted");
                    },
                  },
                ]}
              >
                <Stack
                  align="center"
                  direction="horizontal"
                  justify="between"
                  style={{ padding: "12px 16px" }}
                >
                  <Stack gap="1">
                    <Text size="sm" weight="semibold">
                      {message.sender}
                    </Text>
                    <Text size="xs" tone="secondary">
                      {message.subject}
                    </Text>
                  </Stack>
                  {message.pinned ? <Badge tone="info">Pinned</Badge> : null}
                </Stack>
              </SwipeableRow>
            ))}
          </Stack>
        )}
      </Stack>
    );
  },
};

export const DisabledRow: Story = {
  args: {
    disabled: true,
    children: (
      <Stack gap="1" style={{ padding: "12px 16px" }}>
        <Text size="sm" weight="semibold">
          Locked Audit Entry
        </Text>
        <Text size="xs" tone="secondary">
          Swipe gestures are disabled for compliance-locked rows.
        </Text>
      </Stack>
    ),
  },
};
