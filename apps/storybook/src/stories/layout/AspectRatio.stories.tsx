import { AspectRatio, Grid, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Layout/AspectRatio",
  component: AspectRatio,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Constrains media and container children to a deterministic width-to-height aspect ratio with optional corner radius and overflow clipping.",
      },
    },
  },
  argTypes: {
    ratio: {
      control: { type: "number", min: 0.5, max: 3, step: 0.1 },
      description: "Target width-to-height ratio (for example 16 / 9 or 1).",
      table: { category: "Appearance" },
    },
    radius: {
      control: "select",
      options: ["none", "xs", "sm", "md", "lg", "xl", "full"],
      description: "Corner radius token applied to the frame.",
      table: { category: "Appearance" },
    },
    overflow: {
      control: "radio",
      options: ["hidden", "visible"],
      description: "Controls whether child content is clipped to the frame bounds.",
      table: { category: "Appearance" },
    },
    children: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    ratio: 16 / 9,
    radius: "lg",
    overflow: "hidden",
    style: { maxWidth: 420 },
    children: (
      <Surface
        tier="raised"
        emphasis="soft"
        tone="brand"
        padding="5"
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text weight="semibold" size="sm">
          16 : 9 Media Frame
        </Text>
      </Surface>
    ),
  },
} satisfies Meta<typeof AspectRatio>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CommonRatios: Story = {
  render: () => (
    <Grid minColumnWidth={160} gap="4" align="start">
      {[
        { label: "1 : 1 Square", ratio: 1, tone: "brand" as const },
        { label: "4 : 3 Classic", ratio: 4 / 3, tone: "info" as const },
        { label: "16 : 9 Widescreen", ratio: 16 / 9, tone: "secondary" as const },
      ].map((item) => (
        <Stack key={item.label} gap="2">
          <AspectRatio ratio={item.ratio} radius="lg">
            <Surface
              tier="raised"
              emphasis="soft"
              tone={item.tone}
              padding="4"
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text weight="semibold" size="sm">
                {item.label}
              </Text>
            </Surface>
          </AspectRatio>
        </Stack>
      ))}
    </Grid>
  ),
};

export const PortraitAndUltrawide: Story = {
  render: () => (
    <Stack direction="horizontal" gap="4" align="start" wrap>
      <AspectRatio ratio={3 / 4} radius="md" style={{ width: 150 }}>
        <Surface
          tier="recessed"
          padding="3"
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text size="xs" weight="medium">
            3 : 4 Poster
          </Text>
        </Surface>
      </AspectRatio>
      <AspectRatio ratio={21 / 9} radius="xl" style={{ width: "100%", maxWidth: 320 }}>
        <Surface
          tier="raised"
          emphasis="soft"
          tone="success"
          padding="3"
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text size="xs" weight="medium">
            21 : 9 Cinema Banner
          </Text>
        </Surface>
      </AspectRatio>
    </Stack>
  ),
};
