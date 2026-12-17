import { useState } from "react";

import { Badge, Button, List, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

interface DeploymentSection {
  readonly id: string;
  readonly title: string;
  readonly items: readonly DeploymentItem[];
}

interface DeploymentItem {
  readonly id: string;
  readonly service: string;
  readonly version: string;
  readonly status: "success" | "warning" | "info";
}

const defaultItems: readonly string[] = [
  "API Gateway — v3.12.0",
  "Auth Service — v2.8.4",
  "Billing Worker — v1.19.2",
  "Notification Hub — v4.0.1",
  "Search Indexer — v2.3.0",
  "Webhook Dispatcher — v1.11.7",
  "Analytics Pipeline — v5.2.0",
  "Edge Cache — v2.1.5",
];

const meta = {
  title: "Components/Collections/List",
  component: List,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Windowed vertical or horizontal list supporting grouped sections, inset styling, pull-to-refresh indicators, infinite scroll callbacks, and custom empty states.",
      },
    },
  },
  argTypes: {
    itemHeight: {
      control: { type: "number", min: 32, max: 96, step: 4 },
      description: "Fixed row height in pixels used for virtualization calculations.",
      table: { category: "Appearance" },
    },
    viewportHeight: {
      control: { type: "number", min: 140, max: 520, step: 20 },
      description: "Scrollable viewport height in pixels.",
      table: { category: "Appearance" },
    },
    overscan: {
      control: { type: "number", min: 0, max: 12, step: 1 },
      description: "Number of extra items rendered outside the visible viewport.",
      table: { category: "Behavior" },
    },
    horizontal: {
      control: "boolean",
      description: "Arranges list items along a horizontal scroll axis.",
      table: { category: "Appearance" },
    },
    inset: {
      control: "boolean",
      description: "Applies inset horizontal margins and rounded grouping.",
      table: { category: "Appearance" },
    },
    refreshing: {
      control: "boolean",
      description: "Displays an active refresh indicator at the top of the list.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the list container.",
      table: { category: "Accessibility" },
    },
    onRefresh: {
      action: "refreshed",
      description: "Callback invoked when a refresh gesture or action triggers.",
      table: { category: "Events" },
    },
    onEndReached: {
      action: "endReached",
      description: "Callback invoked when scrolling nears the end of the dataset.",
      table: { category: "Events" },
    },
    getItemKey: { table: { disable: true } },
    renderItem: { table: { disable: true } },
    emptyState: { table: { disable: true } },
  },
  args: {
    items: defaultItems,
    itemHeight: 48,
    viewportHeight: 240,
    overscan: 3,
    horizontal: false,
    inset: false,
    refreshing: false,
    ariaLabel: "Service deployments",
    getItemKey: (item, index) => (typeof item === "string" ? item : `item-${String(index)}`),
    renderItem: (item) => (
      <Stack
        align="center"
        direction="horizontal"
        justify="between"
        style={{ padding: "10px 14px", width: "100%" }}
      >
        <Text size="sm">{typeof item === "string" ? item : ""}</Text>
        <Badge tone="success">Active</Badge>
      </Stack>
    ),
  },
} satisfies Meta<typeof List>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

const deploymentSections: readonly DeploymentSection[] = [
  {
    id: "core",
    title: "Core Platform",
    items: [
      { id: "d1", service: "API Gateway", version: "v3.12.0", status: "success" },
      { id: "d2", service: "Auth Service", version: "v2.8.4", status: "success" },
    ],
  },
  {
    id: "async",
    title: "Background Workers",
    items: [
      { id: "d3", service: "Billing Worker", version: "v1.19.2", status: "warning" },
      { id: "d4", service: "Search Indexer", version: "v2.3.0", status: "info" },
    ],
  },
];

export const SectionedInsetList: Story = {
  render: () => (
    <List<DeploymentItem>
      ariaLabel="Grouped deployments"
      getItemKey={(item) => item.id}
      inset
      itemHeight={52}
      renderItem={(item) => (
        <Stack
          align="center"
          direction="horizontal"
          justify="between"
          style={{ padding: "10px 14px", width: "100%" }}
        >
          <Stack gap="1">
            <Text size="sm" weight="medium">
              {item.service}
            </Text>
            <Text size="xs" tone="secondary">
              {item.version}
            </Text>
          </Stack>
          <Badge tone={item.status}>{item.status}</Badge>
        </Stack>
      )}
      sections={deploymentSections}
      viewportHeight={280}
    />
  ),
};

export const VirtualizedAndRefreshable: Story = {
  render: function VirtualizedAndRefreshableStory() {
    const [refreshing, setRefreshing] = useState(false);
    const [count, setCount] = useState(50);

    const rows = Array.from({ length: count }, (_item, idx) => ({
      id: `row-${String(idx + 1)}`,
      label: `Event #${String(idx + 1001)}`,
      detail: `Processed in ${String(12 + (idx % 25))} ms`,
    }));

    return (
      <Stack gap="3">
        <Stack align="center" direction="horizontal" gap="2">
          <Button
            emphasis="outline"
            onPress={() => {
              setRefreshing(true);
              setTimeout(() => {
                setRefreshing(false);
              }, 600);
            }}
            size="sm"
          >
            Simulate Refresh
          </Button>
          <Button
            emphasis="soft"
            onPress={() => {
              setCount((prev) => prev + 25);
            }}
            size="sm"
          >
            Append 25 Items ({count})
          </Button>
        </Stack>
        <List
          ariaLabel="Virtualized event stream"
          getItemKey={(item) => item.id}
          itemHeight={48}
          items={rows}
          overscan={4}
          refreshing={refreshing}
          renderItem={(item) => (
            <Stack
              align="center"
              direction="horizontal"
              justify="between"
              style={{ padding: "8px 14px", width: "100%" }}
            >
              <Text size="sm" weight="medium">
                {item.label}
              </Text>
              <Text size="xs" tone="secondary">
                {item.detail}
              </Text>
            </Stack>
          )}
          viewportHeight={240}
        />
      </Stack>
    );
  },
};

export const EmptyState: Story = {
  render: () => (
    <List<DeploymentItem>
      ariaLabel="Empty deployments list"
      emptyState={
        <Stack align="center" gap="2" style={{ padding: 24 }}>
          <Text size="sm" weight="semibold">
            No deployments found
          </Text>
          <Text size="xs" tone="secondary">
            Trigger a build pipeline to see live deployment activity here.
          </Text>
        </Stack>
      }
      items={[]}
      renderItem={(item) => <Text size="sm">{item.service}</Text>}
      viewportHeight={180}
    />
  ),
};
