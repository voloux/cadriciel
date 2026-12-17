import { Stack, StatCard } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const tones = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const meta = {
  title: "Components/Collections/StatCard",
  component: StatCard,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Compact KPI card displaying a metric label, primary value, semantic delta badge, comparison baseline, and optional inline sparkline.",
      },
    },
  },
  argTypes: {
    label: {
      control: "text",
      description: "Primary metric heading displayed above the value.",
      table: { category: "Content" },
    },
    value: {
      control: "text",
      description: "Formatted metric figure or count.",
      table: { category: "Content" },
    },
    delta: {
      control: "text",
      description: "Relative or absolute change indicator paired with the baseline.",
      table: { category: "Content" },
    },
    baseline: {
      control: "text",
      description: "Reference period or target explaining the delta context.",
      table: { category: "Content" },
    },
    deltaTone: {
      control: "select",
      options: tones,
      description: "Semantic color tone applied to the delta indicator.",
      table: { category: "Appearance" },
    },
    sparklineLabel: {
      control: "text",
      description: "Accessible description for the embedded sparkline chart.",
      table: { category: "Accessibility" },
    },
    tilt: {
      control: "boolean",
      description: "Enables 3D perspective micro-tilt tracking the pointer on hover.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label summarizing the stat card.",
      table: { category: "Accessibility" },
    },
  },
  args: {
    label: "Monthly Recurring Revenue",
    value: "$148,200",
    delta: "+12.4%",
    baseline: "vs. $131,850 last month",
    deltaTone: "success",
    sparklineData: [98, 104, 112, 108, 119, 127, 134, 141, 148],
    sparklineLabel: "MRR 9-month trend",
    tilt: false,
  },
} satisfies Meta<typeof StatCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const MetricGrid: Story = {
  render: () => (
    <Stack direction="horizontal" gap="4" wrap>
      <StatCard
        baseline="vs. 18,400 prior 30d"
        delta="+8.7%"
        deltaTone="success"
        label="Active Workspaces"
        sparklineData={[14, 15, 16, 16, 17, 18, 19, 20]}
        sparklineLabel="Active workspaces trend"
        style={{ minWidth: 240 }}
        value="20,004"
      />
      <StatCard
        baseline="target < 25 ms"
        delta="+4.2 ms"
        deltaTone="neutral"
        label="P95 API Latency"
        sparklineData={[18, 19, 21, 20, 23, 25, 24, 26]}
        sparklineLabel="P95 latency trend"
        style={{ minWidth: 240 }}
        value="26.2 ms"
      />
      <StatCard
        baseline="vs. 0.12% baseline"
        delta="+0.31 pp"
        deltaTone="danger"
        label="Checkout Error Rate"
        sparklineData={[0.1, 0.11, 0.12, 0.14, 0.22, 0.35, 0.43]}
        sparklineLabel="Error rate trend"
        style={{ minWidth: 240 }}
        value="0.43%"
      />
      <StatCard
        baseline="vs. 1,120 last week"
        delta="+19.6%"
        deltaTone="brand"
        label="Design Token Syncs"
        sparklineData={[820, 910, 980, 1040, 1120, 1210, 1340]}
        sparklineLabel="Design token syncs trend"
        style={{ minWidth: 240 }}
        value="1,340"
      />
      <StatCard
        baseline="last 7 days"
        delta="0.0%"
        deltaTone="neutral"
        label="Uptime SLA"
        style={{ minWidth: 240 }}
        value="99.99%"
      />
    </Stack>
  ),
};

export const MinimalWithoutSparkline: Story = {
  args: {
    label: "Open Support Tickets",
    value: 17,
    delta: "-5",
    baseline: "since yesterday",
    deltaTone: "info",
    sparklineData: undefined,
  },
};
