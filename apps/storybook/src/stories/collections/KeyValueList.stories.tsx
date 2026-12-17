import { useState } from "react";

import { KeyValueList, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type KeyValueItems = ComponentProps<typeof KeyValueList>["items"];

const clusterMetadata: KeyValueItems = [
  {
    key: "clusterId",
    label: "Cluster ID",
    value: "vlx-prod-us-east-01",
    copyable: true,
    copyValue: "vlx-prod-us-east-01",
  },
  { key: "status", label: "Status", value: "Operational", badge: "Healthy", badgeTone: "success" },
  { key: "region", label: "Region", value: "us-east-1 (N. Virginia)" },
  {
    key: "endpoint",
    label: "API Endpoint",
    value: "https://api.us-east-1.voloux.dev",
    copyable: true,
    copyValue: "https://api.us-east-1.voloux.dev",
  },
  {
    key: "version",
    label: "Runtime Version",
    value: "v2.14.3",
    badge: "Latest",
    badgeTone: "info",
  },
  { key: "retention", label: "Log Retention", value: "90 days" },
];

const meta = {
  title: "Components/Collections/KeyValueList",
  component: KeyValueList,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Responsive metadata grid displaying label-value pairs with optional dividers, status badges, and one-click clipboard copy actions.",
      },
    },
  },
  argTypes: {
    columns: {
      control: "select",
      options: [1, 2, 3, 4],
      description: "Number of equal-width columns used to arrange metadata entries.",
      table: { category: "Appearance" },
    },
    dividers: {
      control: "boolean",
      description: "Renders horizontal dividers between stacked metadata rows.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label describing the key-value list.",
      table: { category: "Accessibility" },
    },
    onCopy: {
      action: "copied",
      description: "Callback invoked when a copyable entry value is copied.",
      table: { category: "Events" },
    },
  },
  args: { items: clusterMetadata, columns: 2, dividers: true, ariaLabel: "Cluster metadata" },
} satisfies Meta<typeof KeyValueList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SingleColumnWithCopyFeedback: Story = {
  render: function SingleColumnWithCopyFeedbackStory() {
    const [copiedMessage, setCopiedMessage] = useState<string>("Click a copyable value");

    return (
      <Stack gap="3" style={{ maxWidth: 480 }}>
        <Text size="xs" tone="secondary">
          Copy status: {copiedMessage}
        </Text>
        <KeyValueList
          ariaLabel="API credentials metadata"
          columns={1}
          dividers
          items={clusterMetadata}
          onCopy={(key, value) => {
            setCopiedMessage(`Copied ${key}: ${value}`);
          }}
        />
      </Stack>
    );
  },
};

export const ThreeColumnSummary: Story = {
  args: {
    columns: 3,
    dividers: false,
    items: [
      { key: "cpu", label: "CPU Allocation", value: "32 vCPU" },
      { key: "memory", label: "Memory", value: "128 GiB" },
      {
        key: "storage",
        label: "NVMe Volume",
        value: "2.4 TB",
        badge: "78% Used",
        badgeTone: "warning",
      },
    ],
  },
};
