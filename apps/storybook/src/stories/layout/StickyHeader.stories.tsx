import { useState } from "react";

import { Badge, Button, ScrollArea, Stack, StickyHeader, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const SPACING_TOKENS = ["1", "2", "3", "4", "5", "6"] as const;

const meta = {
  title: "Components/Layout/StickyHeader",
  component: StickyHeader,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Top header bar that pins to the viewport and transitions its surface emphasis and elevation tier once scroll offset crosses a configurable threshold.",
      },
    },
  },
  argTypes: {
    scrolled: {
      control: "boolean",
      description: "Manually forces the pinned scrolled visual state.",
      table: { category: "State" },
    },
    scrollOffset: {
      control: { type: "number", min: 0, max: 120, step: 4 },
      description: "Current vertical scroll offset in pixels compared against threshold.",
      table: { category: "State" },
    },
    threshold: {
      control: { type: "number", min: 0, max: 64, step: 4 },
      description: "Scroll offset in pixels required before applying pinned styling.",
      table: { category: "Behavior" },
    },
    safeArea: {
      control: "boolean",
      description: "Adds top safe-area inset padding on notched devices.",
      table: { category: "Behavior" },
    },
    pinnedEmphasis: {
      control: "select",
      options: ["solid", "soft", "outline", "ghost", "glass"],
      description: "Surface emphasis applied when the header is pinned.",
      table: { category: "Appearance" },
    },
    pinnedTier: {
      control: "select",
      options: ["canvas", "base", "raised", "floating", "overlay", "recessed", "inverted"],
      description: "Surface elevation tier applied when the header is pinned.",
      table: { category: "Appearance" },
    },
    padding: {
      control: "select",
      options: SPACING_TOKENS,
      description: "Semantic spacing token applied as inner header padding.",
      table: { category: "Appearance" },
    },
    as: {
      control: "radio",
      options: ["header", "div", "nav"],
      description: "Semantic HTML landmark element rendered for the header.",
      table: { category: "Accessibility" },
    },
    children: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    scrolled: false,
    threshold: 8,
    safeArea: false,
    pinnedEmphasis: "glass",
    pinnedTier: "overlay",
    padding: "4",
    as: "header",
    children: (
      <Stack direction="horizontal" align="center" justify="between">
        <Stack direction="horizontal" gap="3" align="center">
          <Text weight="semibold" size="md">
            Release Console
          </Text>
          <Badge tone="brand">v2.4</Badge>
        </Stack>
        <Button size="sm" emphasis="solid" tone="brand">
          Deploy
        </Button>
      </Stack>
    ),
  },
} satisfies Meta<typeof StickyHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function ScrollDrivenPinningDemo() {
  const [scrollY, setScrollY] = useState(0);

  return (
    <Surface tier="recessed" radius="lg" style={{ overflow: "hidden" }}>
      <ScrollArea
        orientation="vertical"
        style={{ height: 260 }}
        ariaLabel="Scrollable page with sticky header"
        onScrollOffsetChange={(offset) => {
          setScrollY(offset.y);
        }}
      >
        <StickyHeader scrollOffset={scrollY} threshold={12} pinnedEmphasis="glass" padding="4">
          <Stack direction="horizontal" align="center" justify="between">
            <Text weight="semibold" size="sm">
              Project Settings
            </Text>
            <Badge tone={scrollY >= 12 ? "brand" : "neutral"}>
              {scrollY >= 12 ? "Pinned" : "Resting"} ({Math.round(scrollY)}px)
            </Badge>
          </Stack>
        </StickyHeader>
        <Stack gap="3" style={{ padding: 14 }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sectionNumber) => (
            <Surface key={sectionNumber} tier="raised" radius="md" padding="4">
              <Text size="sm">Configuration section {sectionNumber}</Text>
            </Surface>
          ))}
        </Stack>
      </ScrollArea>
    </Surface>
  );
}

export const ScrollDrivenPinning: Story = { render: () => <ScrollDrivenPinningDemo /> };

export const PinnedComparison: Story = {
  render: () => (
    <Stack gap="4">
      <Surface tier="recessed" radius="md" padding="2">
        <StickyHeader scrolled={false} padding="3">
          <Text size="sm" weight="medium">
            Unpinned resting header
          </Text>
        </StickyHeader>
      </Surface>
      <Surface tier="recessed" radius="md" padding="2">
        <StickyHeader scrolled pinnedEmphasis="glass" pinnedTier="overlay" padding="3">
          <Text size="sm" weight="medium">
            Pinned glass overlay header
          </Text>
        </StickyHeader>
      </Surface>
    </Stack>
  ),
};
