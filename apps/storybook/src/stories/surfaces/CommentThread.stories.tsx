import { useState } from "react";

import { CommentThread, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type CommentNode = ComponentProps<typeof CommentThread>["comments"][number];

const initialComments: readonly CommentNode[] = [
  {
    id: "c-1",
    author: "Elena Rostova",
    timestamp: "12m ago",
    body: "Should we clamp the image cropper zoom slider at 3x or allow up to 5x for high-DPI assets?",
    reactions: [
      { emoji: "👍", count: 3, reacted: true },
      { emoji: "👀", count: 1 },
    ],
    replies: [
      {
        id: "c-1-1",
        author: "Marcus Vance",
        timestamp: "8m ago",
        body: "3x is a good default, and callers can override `maxZoom` when they have 4K source assets.",
        reactions: [{ emoji: "✅", count: 2 }],
      },
      {
        id: "c-1-2",
        author: "Sora Takahashi",
        timestamp: "4m ago",
        body: "Agreed — keeping `maxZoom` configurable avoids breaking mobile crop ergonomics.",
      },
    ],
  },
  {
    id: "c-2",
    author: "Nadia Al-Mansoor",
    timestamp: "1h ago",
    resolved: true,
    body: "Verified that keyboard navigation reaches the resolve and collapse controls in tab order.",
    reactions: [{ emoji: "✅", count: 4, reacted: true }],
  },
];

const meta = {
  title: "Components/Surfaces/CommentThread",
  component: CommentThread,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Nested review discussion thread with collapsible reply trees, emoji reactions, inline reply composers, and resolve toggles.",
      },
    },
  },
  argTypes: {
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the comment thread region.",
      table: { category: "Accessibility" },
    },
    onReply: {
      action: "replied",
      description: "Callback invoked with parent comment ID and reply text.",
      table: { category: "Events" },
    },
    onToggleResolve: {
      action: "resolveToggled",
      description: "Callback invoked when a comment thread is marked resolved or reopened.",
      table: { category: "Events" },
    },
    onReact: {
      action: "reacted",
      description: "Callback invoked with comment ID and selected reaction emoji.",
      table: { category: "Events" },
    },
  },
  args: { comments: initialComments, ariaLabel: "Design review comments" },
} satisfies Meta<typeof CommentThread>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const DefaultCollapsedThread: Story = {
  args: { comments: initialComments, defaultCollapsedIds: ["c-1"] },
};

const InteractiveReviewWorkflowDemo = () => {
  const [comments, setComments] = useState<readonly CommentNode[]>(initialComments);
  const [lastEvent, setLastEvent] = useState("Interact with reply, resolve, or react controls.");

  const handleReply = (parentId: string, body: string): void => {
    const nextReply: CommentNode = {
      id: `reply-${Date.now()}`,
      author: "You",
      timestamp: "Just now",
      body,
    };
    setComments((prev) =>
      prev.map((comment) =>
        comment.id === parentId
          ? { ...comment, replies: [...(comment.replies ?? []), nextReply] }
          : comment,
      ),
    );
    setLastEvent(`Added reply to ${parentId}`);
  };

  const handleToggleResolve = (commentId: string, resolved: boolean): void => {
    setComments((prev) =>
      prev.map((comment) => (comment.id === commentId ? { ...comment, resolved } : comment)),
    );
    setLastEvent(`Marked ${commentId} as ${resolved ? "resolved" : "unresolved"}`);
  };

  const handleReact = (commentId: string, emoji: string): void => {
    setLastEvent(`Reacted with ${emoji} on ${commentId}`);
  };

  return (
    <Stack gap="3">
      <CommentThread
        comments={comments}
        onReact={handleReact}
        onReply={handleReply}
        onToggleResolve={handleToggleResolve}
      />
      <Text muted size="xs">
        {lastEvent}
      </Text>
    </Stack>
  );
};

export const InteractiveReviewWorkflow: Story = { render: () => <InteractiveReviewWorkflowDemo /> };

export const EmptyComments: Story = {
  args: { comments: [], ariaLabel: "Empty review comments", emptyText: "No review comments yet." },
};
