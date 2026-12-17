import { Badge, Stack, Text, Timeline } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type TimelineItems = ComponentProps<typeof Timeline>["items"];

const releaseItems: TimelineItems = [
  {
    id: "build",
    title: "Build & Unit Tests Passed",
    description: "1,420 unit tests passed in 38s across 6 packages.",
    timestamp: "09:12 UTC",
    status: "completed",
    tone: "success",
  },
  {
    id: "staging",
    title: "Staging Canary Verified",
    description: "Zero 5xx errors observed over 15-minute bake window.",
    timestamp: "09:28 UTC",
    status: "completed",
    tone: "success",
    details: (
      <Stack gap="1">
        <Text size="xs" tone="secondary">
          P95 latency: 18 ms (baseline 20 ms)
        </Text>
        <Text size="xs" tone="secondary">
          Error budget burn: 0.00%
        </Text>
      </Stack>
    ),
    defaultExpanded: true,
  },
  {
    id: "prod",
    title: "Production Rollout (50%)",
    description: "Shifting traffic to new release pods in us-east-1 and eu-central-1.",
    timestamp: "09:45 UTC",
    status: "active",
    tone: "brand",
    details: <Badge tone="brand">In progress — 6 of 12 pods ready</Badge>,
  },
  {
    id: "cleanup",
    title: "Retire Previous Revision",
    description: "Scheduled after 100% traffic cutover.",
    timestamp: "Pending",
    status: "upcoming",
    tone: "accent",
  },
];

const timelineTones = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;

type TimelineTone = (typeof timelineTones)[number];

interface TimelineStoryArgs extends ComponentProps<typeof Timeline> {
  readonly tone?: TimelineTone | undefined;
}

const meta = {
  title: "Components/Collections/Timeline",
  component: Timeline,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Chronological milestone and audit log display supporting vertical or horizontal layouts, semantic status tones, and expandable detail blocks.",
      },
    },
  },
  argTypes: {
    orientation: {
      control: "select",
      options: ["vertical", "horizontal"],
      description: "Primary layout axis for timeline markers and connectors.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: timelineTones,
      description: "Semantic tone applied to the highlighted timeline milestone.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the timeline list.",
      table: { category: "Accessibility" },
    },
  },
  args: {
    items: releaseItems,
    orientation: "vertical",
    tone: "accent",
    ariaLabel: "Deployment release timeline",
  },
} satisfies Meta<TimelineStoryArgs>;

export default meta;
type Story = StoryObj<TimelineStoryArgs>;

export const Playground: Story = {
  render: (args) => {
    const { tone, items, ...timelineProps } = args;
    const themedItems: TimelineItems =
      tone === undefined
        ? items
        : items.map((item) => (item.id === "cleanup" ? { ...item, tone } : item));
    return <Timeline {...timelineProps} items={themedItems} />;
  },
};

export const HorizontalMilestones: Story = {
  args: {
    orientation: "horizontal",
    items: [
      {
        id: "q1",
        title: "Spec Approved",
        timestamp: "Jan 14",
        status: "completed",
        tone: "success",
      },
      {
        id: "q2",
        title: "Alpha Release",
        timestamp: "Feb 02",
        status: "completed",
        tone: "success",
      },
      { id: "q3", title: "Beta Testing", timestamp: "Mar 10", status: "active", tone: "brand" },
      {
        id: "q4",
        title: "General Availability",
        timestamp: "Apr 01",
        status: "upcoming",
        tone: "neutral",
      },
    ],
  },
};

export const IncidentWithErrorState: Story = {
  args: {
    orientation: "vertical",
    items: [
      {
        id: "e1",
        title: "Alert Triggered",
        description: "Checkout API error rate exceeded 2% threshold.",
        timestamp: "14:02 UTC",
        status: "error",
        tone: "danger",
        defaultExpanded: true,
        details: (
          <Text size="xs" tone="secondary">
            Root cause: connection pool exhaustion on replica-03.
          </Text>
        ),
      },
      {
        id: "e2",
        title: "Mitigation Applied",
        description: "Traffic drained from replica-03 and pool size doubled.",
        timestamp: "14:09 UTC",
        status: "completed",
        tone: "warning",
      },
      {
        id: "e3",
        title: "Service Restored",
        description: "Error rate returned to 0.04% baseline.",
        timestamp: "14:15 UTC",
        status: "completed",
        tone: "success",
      },
    ],
  },
};

export const EmptyTimeline: Story = {
  args: { items: [], orientation: "vertical", ariaLabel: "Empty release timeline" },
};
