import { useState } from "react";

import { ChatThread, Stack, Text, VolouxProvider } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type ChatMessage = ComponentProps<typeof ChatThread>["messages"][number];

const conversationMessages: readonly ChatMessage[] = [
  {
    id: "m-1",
    senderId: "elena",
    senderName: "Elena Rostova",
    avatarText: "ER",
    dateLabel: "Today",
    timestamp: "09:42",
    body: "Morning! I pushed the updated token contrast ramp for dark mode surfaces.",
  },
  {
    id: "m-2",
    senderId: "me",
    senderName: "You",
    avatarText: "YO",
    isCurrentUser: true,
    timestamp: "09:44",
    status: "read",
    replyToSender: "Elena Rostova",
    replyToPreview: "Morning! I pushed the updated token contrast ramp...",
    body: "Awesome — checking the diff in Storybook right now. Elevated panels look much crisper.",
  },
  {
    id: "m-3",
    senderId: "marcus",
    senderName: "Marcus Vance",
    avatarText: "MV",
    timestamp: "09:46",
    body: "Agreed. Can we also verify focus rings against the glass emphasis buttons?",
  },
  {
    id: "m-4",
    senderId: "me",
    senderName: "You",
    avatarText: "YO",
    isCurrentUser: true,
    timestamp: "09:47",
    status: "delivered",
    body: "On it — adding a keyboard focus check to the uniformity matrix.",
  },
];

const meta = {
  title: "Components/Surfaces/ChatThread",
  component: ChatThread,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Conversational message stream supporting date dividers, reply quotes, delivery statuses, typing indicators, unread jump banners, and RTL layouts.",
      },
    },
  },
  argTypes: {
    currentUserId: {
      control: "text",
      description: "Identifier matching outgoing messages sent by the current user.",
      table: { category: "State" },
    },
    unreadCount: {
      control: { type: "number", min: 0, max: 50, step: 1 },
      description: "Number of unread messages displayed in the jump-to-latest banner.",
      table: { category: "State" },
    },
    emptyText: {
      control: "text",
      description: "Fallback message rendered when the thread contains no messages.",
      table: { category: "Content" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the chat message log.",
      table: { category: "Accessibility" },
    },
    onReply: {
      action: "replied",
      description: "Callback invoked with the message selected for reply.",
      table: { category: "Events" },
    },
    onJumpToLatest: {
      action: "jumpedToLatest",
      description: "Callback invoked when the user activates the unread jump banner.",
      table: { category: "Events" },
    },
  },
  args: {
    messages: conversationMessages,
    currentUserId: "me",
    typingUsers: ["Elena Rostova"],
    unreadCount: 0,
    emptyText: "No messages yet. Start the conversation below.",
    ariaLabel: "Design systems channel messages",
  },
} satisfies Meta<typeof ChatThread>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

const UnreadBannerAndStatusesDemo = () => {
  const [unreadCount, setUnreadCount] = useState(4);
  const [replyTarget, setReplyTarget] = useState<string | null>(null);

  const statusMessages: readonly ChatMessage[] = [
    ...conversationMessages,
    {
      id: "m-5",
      senderId: "me",
      senderName: "You",
      isCurrentUser: true,
      timestamp: "09:48",
      status: "sending",
      body: "Uploading the contrast verification screenshot...",
    },
    {
      id: "m-6",
      senderId: "me",
      senderName: "You",
      isCurrentUser: true,
      timestamp: "09:49",
      status: "failed",
      body: "Attachment failed to upload due to network timeout.",
    },
  ];

  return (
    <Stack gap="3">
      <ChatThread
        currentUserId="me"
        messages={statusMessages}
        onJumpToLatest={() => {
          setUnreadCount(0);
        }}
        onReply={(message) => {
          setReplyTarget(`${message.senderName}: "${message.body}"`);
        }}
        typingUsers={["Elena Rostova", "Marcus Vance"]}
        unreadCount={unreadCount}
      />
      {replyTarget !== null ? (
        <Text muted size="xs">
          Replying to {replyTarget}
        </Text>
      ) : null}
    </Stack>
  );
};

export const UnreadBannerAndStatuses: Story = { render: () => <UnreadBannerAndStatusesDemo /> };

export const EmptyThread: Story = {
  args: {
    messages: [],
    typingUsers: [],
    unreadCount: 0,
    emptyText: "No messages in #release-readiness yet.",
  },
};

export const RtlDirection: Story = {
  name: "RTL Direction",
  render: () => (
    <VolouxProvider config={{ layout: { direction: "rtl" } }}>
      <ChatThread
        ariaLabel="رسائل فريق التصميم"
        currentUserId="me"
        messages={[
          {
            id: "rtl-1",
            senderId: "layla",
            senderName: "ليلى منصور",
            avatarText: "لم",
            dateLabel: "اليوم",
            timestamp: "10:15",
            body: "صباح الخير! تم تحديث رموز الألوان للوضع الداكن بنجاح.",
          },
          {
            id: "rtl-2",
            senderId: "me",
            senderName: "أنت",
            avatarText: "أن",
            isCurrentUser: true,
            timestamp: "10:17",
            status: "read",
            body: "ممتاز — سأراجع التباين في Storybook الآن.",
          },
        ]}
        typingUsers={["ليلى منصور"]}
        unreadCount={0}
      />
    </VolouxProvider>
  ),
};
