import { useState } from "react";

import { NotificationCenter, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type NotificationItem = ComponentProps<typeof NotificationCenter>["items"][number];
type NotificationFilter = NonNullable<ComponentProps<typeof NotificationCenter>["filter"]>;

const filters = ["all", "unread"] as const;

const initialNotifications: readonly NotificationItem[] = [
  {
    id: "n-1",
    title: "Production deployment succeeded",
    description: "v2.14.0 rolled out to us-east1 and eu-west1 with zero errors.",
    category: "Deployments",
    timestamp: "3m ago",
    read: false,
    tone: "success",
  },
  {
    id: "n-2",
    title: "Review requested on PR #482",
    description: "Elena Rostova requested your review on Media & Surfaces stories.",
    category: "Code Review",
    timestamp: "19m ago",
    read: false,
    tone: "brand",
  },
  {
    id: "n-3",
    title: "API rate limit approaching 85%",
    description: "Staging webhook worker averaged 420 req/s over the last 10 minutes.",
    category: "Alerts",
    timestamp: "1h ago",
    read: false,
    tone: "warning",
  },
  {
    id: "n-4",
    title: "Invoice #INV-2041 failed payment",
    description: "Update the primary billing card before Friday to avoid interruption.",
    category: "Billing",
    timestamp: "3h ago",
    read: true,
    tone: "danger",
  },
  {
    id: "n-5",
    title: "Weekly digest ready",
    description: "18 pull requests merged and 4 accessibility audits passed.",
    category: "Summary",
    timestamp: "Yesterday",
    read: true,
    tone: "neutral",
  },
  {
    id: "n-6",
    title: "Design token highlight published",
    description: "New accent semantic color ramp is live across all workspace presets.",
    category: "Announcements",
    timestamp: "2d ago",
    read: false,
    tone: "accent",
  },
];

const notificationTones = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;

type NotificationTone = (typeof notificationTones)[number];

interface NotificationCenterStoryArgs extends ComponentProps<typeof NotificationCenter> {
  readonly tone?: NotificationTone | undefined;
}

const meta = {
  title: "Components/Surfaces/NotificationCenter",
  component: NotificationCenter,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Filterable notification inbox with semantic item tones, unread counters, mark-as-read actions, archiving, and customizable empty states.",
      },
    },
  },
  argTypes: {
    filter: {
      control: "select",
      options: filters,
      description: "Controlled active inbox filter (all or unread).",
      table: { category: "State" },
    },
    defaultFilter: {
      control: "select",
      options: filters,
      description: "Initial inbox filter when uncontrolled.",
      table: { category: "State" },
    },
    title: {
      control: "text",
      description: "Heading displayed at the top of the notification panel.",
      table: { category: "Content" },
    },
    emptyTitle: {
      control: "text",
      description: "Heading shown when no notifications match the active filter.",
      table: { category: "Content" },
    },
    emptyDescription: {
      control: "text",
      description: "Supporting copy shown beneath the empty state heading.",
      table: { category: "Content" },
    },
    tone: {
      control: "select",
      options: notificationTones,
      description: "Semantic tone applied to the highlighted notification item.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the notification center region.",
      table: { category: "Accessibility" },
    },
    onFilterChange: {
      action: "filterChanged",
      description: "Callback invoked when switching between all and unread views.",
      table: { category: "Events" },
    },
    onMarkRead: {
      action: "markedRead",
      description: "Callback invoked with the notification ID marked as read.",
      table: { category: "Events" },
    },
    onMarkAllRead: {
      action: "markedAllRead",
      description: "Callback invoked when all unread notifications are marked read.",
      table: { category: "Events" },
    },
    onArchive: {
      action: "archived",
      description: "Callback invoked with the archived notification ID.",
      table: { category: "Events" },
    },
    onSelect: {
      action: "selected",
      description: "Callback invoked when a notification row is activated.",
      table: { category: "Events" },
    },
  },
  args: {
    items: initialNotifications,
    defaultFilter: "all",
    tone: "accent",
    title: "Notifications",
    emptyTitle: "All caught up",
    emptyDescription: "You have no notifications matching the current filter.",
  },
} satisfies Meta<NotificationCenterStoryArgs>;

export default meta;
type Story = StoryObj<NotificationCenterStoryArgs>;

export const Playground: Story = {
  render: (args) => {
    const { tone, items, ...centerProps } = args;
    const themedItems =
      tone === undefined
        ? items
        : items.map((item) => (item.id === "n-6" ? { ...item, tone } : item));
    return <NotificationCenter {...centerProps} items={themedItems} />;
  },
};

const InteractiveInboxDemo = () => {
  const [items, setItems] = useState<readonly NotificationItem[]>(initialNotifications);
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [selectedTitle, setSelectedTitle] = useState<string | null>(null);

  return (
    <Stack gap="3">
      <NotificationCenter
        filter={filter}
        items={items}
        onArchive={(id) => {
          setItems((prev) => prev.filter((item) => item.id !== id));
        }}
        onFilterChange={setFilter}
        onMarkAllRead={() => {
          setItems((prev) => prev.map((item) => ({ ...item, read: true })));
        }}
        onMarkRead={(id) => {
          setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
        }}
        onSelect={(item) => {
          setSelectedTitle(item.title);
        }}
        title="Workspace Inbox"
      />
      <Text size="xs" tone="secondary">
        Filter: {filter} | Remaining: {items.length} | Selected: {selectedTitle ?? "None"}
      </Text>
    </Stack>
  );
};

export const InteractiveInbox: Story = { render: () => <InteractiveInboxDemo /> };

export const EmptyInbox: Story = {
  args: {
    items: [],
    emptyTitle: "Inbox zero",
    emptyDescription: "New mentions, alerts, and review requests will appear here.",
  },
};
