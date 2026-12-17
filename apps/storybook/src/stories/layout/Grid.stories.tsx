import { Grid, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const SPACING_TOKENS = ["1", "2", "3", "4", "5", "6"] as const;

const meta = {
  title: "Components/Layout/Grid",
  component: Grid,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Two-dimensional responsive grid layout supporting fixed column counts, auto-fit minimum column widths, custom track templates, and semantic spacing tokens.",
      },
    },
  },
  argTypes: {
    columns: {
      control: { type: "number", min: 1, max: 6, step: 1 },
      description: "Number of equal-width columns or a custom CSS track template string.",
      table: { category: "Appearance" },
    },
    minColumnWidth: {
      control: "text",
      description: "Minimum track width for responsive auto-fit column calculation.",
      table: { category: "Appearance" },
    },
    gap: {
      control: "select",
      options: SPACING_TOKENS,
      description: "Semantic spacing token applied between both rows and columns.",
      table: { category: "Appearance" },
    },
    rowGap: {
      control: "select",
      options: SPACING_TOKENS,
      description: "Semantic spacing token applied between grid rows.",
      table: { category: "Appearance" },
    },
    columnGap: {
      control: "select",
      options: SPACING_TOKENS,
      description: "Semantic spacing token applied between grid columns.",
      table: { category: "Appearance" },
    },
    align: {
      control: "select",
      options: ["start", "center", "end", "stretch", "baseline"],
      description: "Block-axis alignment for items inside grid cells.",
      table: { category: "Appearance" },
    },
    justify: {
      control: "select",
      options: ["start", "center", "end", "stretch"],
      description: "Inline-axis alignment for items inside grid cells.",
      table: { category: "Appearance" },
    },
    autoFlow: {
      control: "select",
      options: ["row", "column", "dense", "row dense", "column dense"],
      description: "Controls how auto-placed grid items flow into available tracks.",
      table: { category: "Behavior" },
    },
    children: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    columns: 3,
    gap: "4",
    align: "stretch",
    justify: "stretch",
    children: (
      <>
        {[1, 2, 3, 4, 5, 6].map((index) => (
          <Surface key={index} tier="raised" radius="md" padding="4">
            <Text weight="semibold" size="sm">
              Cell {index}
            </Text>
          </Surface>
        ))}
      </>
    ),
  },
} satisfies Meta<typeof Grid>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const AutoFitResponsive: Story = {
  render: () => (
    <Grid minColumnWidth={180} gap="4">
      {["Latency", "Throughput", "Error Rate", "Saturation", "Availability", "Cold Starts"].map(
        (metric) => (
          <Surface key={metric} tier="raised" radius="md" padding="4">
            <Stack gap="4">
              <Text size="xs" muted>
                {metric}
              </Text>
              <Text size="lg" weight="semibold" tabularNumerals>
                99.94%
              </Text>
            </Stack>
          </Surface>
        ),
      )}
    </Grid>
  ),
};

export const AsymmetricTrackTemplate: Story = {
  render: () => (
    <Grid columns="220px 1fr 160px" rowGap="3" columnGap="5">
      <Surface tier="recessed" radius="md" padding="4">
        <Text size="sm" weight="medium">
          Sidebar (220px)
        </Text>
      </Surface>
      <Surface tier="raised" radius="md" padding="4">
        <Text size="sm" weight="medium">
          Main content (1fr)
        </Text>
      </Surface>
      <Surface tier="recessed" radius="md" padding="4">
        <Text size="sm" weight="medium">
          Rail (160px)
        </Text>
      </Surface>
    </Grid>
  ),
};
