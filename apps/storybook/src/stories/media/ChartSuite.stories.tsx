import { expect, userEvent, within } from "storybook/test";

import { ChartSuite, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type ChartSeries = ComponentProps<typeof ChartSuite>["series"][number];
type ChartType = ComponentProps<typeof ChartSuite>["type"];

const chartTypes: readonly ChartType[] = [
  "line",
  "area",
  "bar",
  "pie",
  "donut",
  "scatter",
  "sparkline",
] as const;

const revenueSeries: readonly ChartSeries[] = [
  {
    id: "arr",
    label: "Recurring Revenue ($k)",
    data: [
      { label: "Jan", value: 42, x: 1 },
      { label: "Feb", value: 48, x: 2 },
      { label: "Mar", value: 55, x: 3 },
      { label: "Apr", value: 61, x: 4 },
      { label: "May", value: 74, x: 5 },
      { label: "Jun", value: 86, x: 6 },
    ],
  },
  {
    id: "net-new",
    label: "Net New ($k)",
    data: [
      { label: "Jan", value: 14, x: 1 },
      { label: "Feb", value: 18, x: 2 },
      { label: "Mar", value: 21, x: 3 },
      { label: "Apr", value: 19, x: 4 },
      { label: "May", value: 27, x: 5 },
      { label: "Jun", value: 33, x: 6 },
    ],
  },
];

const allocationSeries: readonly ChartSeries[] = [
  {
    id: "segments",
    label: "Workspace Plan Mix",
    data: [
      { label: "Enterprise", value: 46 },
      { label: "Team", value: 34 },
      { label: "Starter", value: 20 },
    ],
  },
];

const meta = {
  title: "Components/Media/ChartSuite",
  component: ChartSuite,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Accessible SVG chart suite supporting line, area, bar, pie, donut, scatter, and sparkline visualizations with interactive legends and an inline data table toggle.",
      },
    },
  },
  argTypes: {
    type: {
      control: "select",
      options: chartTypes,
      description: "Visualization geometry rendered for the dataset.",
      table: { category: "Appearance" },
    },
    width: {
      control: { type: "number", min: 200, max: 800, step: 20 },
      description: "Intrinsic chart width in pixels.",
      table: { category: "Appearance" },
    },
    height: {
      control: { type: "number", min: 100, max: 480, step: 20 },
      description: "Chart canvas height in pixels.",
      table: { category: "Appearance" },
    },
    title: {
      control: "text",
      description: "Visible heading and accessible title for the chart.",
      table: { category: "Content" },
    },
    showLegend: {
      control: "boolean",
      description: "Displays interactive series toggle chips beneath the chart.",
      table: { category: "Appearance" },
    },
    showDataTableToggle: {
      control: "boolean",
      description: "Displays a button allowing users to switch to an accessible data table view.",
      table: { category: "Accessibility" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label describing the chart figure.",
      table: { category: "Accessibility" },
    },
    formatValue: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    type: "line",
    series: revenueSeries,
    height: 260,
    style: { width: "100%", maxWidth: 560 },
    title: "H1 Revenue Velocity",
    showLegend: true,
    showDataTableToggle: true,
  },
} satisfies Meta<typeof ChartSuite>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggleButton = canvas.getByRole("button", { name: "Show accessible data table" });

    await userEvent.click(toggleButton);
    await expect(canvas.getByRole("table")).toBeInTheDocument();

    const chartViewButton = canvas.getByRole("button", { name: "Show chart view" });
    await userEvent.click(chartViewButton);
    await expect(canvas.queryByRole("table")).toBeNull();
  },
};

export const AllChartTypes: Story = {
  render: () => (
    <Stack gap="6">
      {(["line", "area", "bar", "scatter"] as const).map((chartType) => (
        <Stack gap="2" key={chartType}>
          <Text size="sm" weight="medium">
            {chartType.toUpperCase()} Chart
          </Text>
          <ChartSuite
            height={220}
            series={revenueSeries}
            showDataTableToggle={false}
            showLegend
            style={{ width: "100%", maxWidth: 520 }}
            title={`H1 Velocity (${chartType})`}
            type={chartType}
          />
        </Stack>
      ))}
    </Stack>
  ),
};

export const DonutChart: Story = {
  args: {
    type: "donut",
    series: allocationSeries,
    width: 340,
    height: 260,
    title: "Workspace Plan Share (Donut)",
    formatValue: (value: number) => `${value}%`,
    showLegend: true,
    showDataTableToggle: true,
  },
};

export const PieAndSparkline: Story = {
  render: () => (
    <Stack direction="horizontal" gap="6" wrap>
      <ChartSuite
        height={240}
        series={allocationSeries}
        showDataTableToggle
        showLegend
        title="Plan Distribution"
        type="pie"
        width={300}
      />
      <ChartSuite
        ariaLabel="Weekly active users sparkline"
        height={100}
        series={revenueSeries.slice(0, 1)}
        showDataTableToggle={false}
        showLegend={false}
        title="Sparkline Trend"
        type="sparkline"
        width={260}
      />
    </Stack>
  ),
};
