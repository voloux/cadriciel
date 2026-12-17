import { Badge, Masonry, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

const SPACING_TOKENS = ["1", "2", "3", "4", "5", "6"] as const;

const SAMPLE_ITEMS: NonNullable<ComponentProps<typeof Masonry>["items"]> = [
  {
    key: "card-1",
    estimatedHeight: 110,
    content: (
      <Surface tier="raised" radius="lg" padding="4">
        <Stack gap="6">
          <Badge tone="brand">Design</Badge>
          <Text size="sm" weight="semibold">
            Specular rim lighting
          </Text>
          <Text size="xs" muted>
            Short card balanced across columns automatically.
          </Text>
        </Stack>
      </Surface>
    ),
  },
  {
    key: "card-2",
    estimatedHeight: 180,
    content: (
      <Surface tier="raised" radius="lg" padding="4">
        <Stack gap="2">
          <Badge tone="info">Architecture</Badge>
          <Text size="sm" weight="semibold">
            Deterministic column distribution
          </Text>
          <Text size="xs" muted>
            Masonry distributes items using estimated heights so taller notes settle cleanly without
            leaving ragged gaps at the bottom of the grid.
          </Text>
          <Text size="xs" muted>
            Works identically in web and native environments without CSS column quirks.
          </Text>
        </Stack>
      </Surface>
    ),
  },
  {
    key: "card-3",
    estimatedHeight: 130,
    content: (
      <Surface tier="raised" radius="lg" padding="4">
        <Stack gap="6">
          <Badge tone="success">Tokens</Badge>
          <Text size="sm" weight="semibold">
            OKLCH color ramps
          </Text>
          <Text size="xs" muted>
            Perceptually uniform contrast across light, dark, and high-contrast modes.
          </Text>
        </Stack>
      </Surface>
    ),
  },
  {
    key: "card-4",
    estimatedHeight: 150,
    content: (
      <Surface tier="raised" radius="lg" padding="4">
        <Stack gap="6">
          <Badge tone="warning">Motion</Badge>
          <Text size="sm" weight="semibold">
            Spring physics presets
          </Text>
          <Text size="xs" muted>
            Damped spring curves adapt gracefully when reduced motion is enabled by the user.
          </Text>
        </Stack>
      </Surface>
    ),
  },
  {
    key: "card-5",
    estimatedHeight: 100,
    content: (
      <Surface tier="raised" radius="lg" padding="4">
        <Stack gap="4">
          <Badge tone="secondary">A11y</Badge>
          <Text size="sm" weight="semibold">
            Focus ring contrast
          </Text>
        </Stack>
      </Surface>
    ),
  },
  {
    key: "card-6",
    estimatedHeight: 165,
    content: (
      <Surface tier="raised" radius="lg" padding="4">
        <Stack gap="2">
          <Badge tone="danger">Telemetry</Badge>
          <Text size="sm" weight="semibold">
            Zero-runtime overhead
          </Text>
          <Text size="xs" muted>
            Layout math stays deterministic and lightweight even with dozens of heterogeneous cards.
          </Text>
        </Stack>
      </Surface>
    ),
  },
];

const meta = {
  title: "Components/Layout/Masonry",
  component: Masonry,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Multi-column masonry grid that balances variable-height cards deterministically across columns using estimated heights or direct children.",
      },
    },
  },
  argTypes: {
    columns: {
      control: { type: "number", min: 1, max: 5, step: 1 },
      description: "Number of vertical columns distributed across the container.",
      table: { category: "Appearance" },
    },
    gap: {
      control: "select",
      options: SPACING_TOKENS,
      description: "Semantic spacing token applied between cards and columns.",
      table: { category: "Appearance" },
    },
    items: { table: { disable: true } },
    children: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: { columns: 3, gap: "4", items: SAMPLE_ITEMS },
} satisfies Meta<typeof Masonry>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const TwoColumns: Story = { args: { columns: 2, gap: "4", items: SAMPLE_ITEMS } };

export const ChildrenMode: Story = {
  render: () => (
    <Masonry columns={3} gap="3">
      {[
        { id: "tile-1", height: 88 },
        { id: "tile-2", height: 140 },
        { id: "tile-3", height: 108 },
        { id: "tile-4", height: 160 },
        { id: "tile-5", height: 96 },
        { id: "tile-6", height: 128 },
      ].map((tile) => (
        <Surface
          key={tile.id}
          tier="recessed"
          radius="md"
          padding="4"
          style={{ minHeight: tile.height }}
        >
          <Text size="sm" weight="medium">
            {tile.id} ({tile.height}px)
          </Text>
        </Surface>
      ))}
    </Masonry>
  ),
};
