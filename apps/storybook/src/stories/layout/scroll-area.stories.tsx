import { useState } from "react";

import { ScrollArea, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Layout/ScrollArea",
  component: ScrollArea,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Scrollable viewport container with configurable scrollbar styling, edge-fade masks, and scroll offset tracking across vertical and horizontal axes.",
      },
    },
  },
  argTypes: {
    orientation: {
      control: "radio",
      options: ["vertical", "horizontal", "both"],
      description: "Scrollable overflow axes enabled on the viewport.",
      table: { category: "Behavior" },
    },
    showEdgeFades: {
      control: "boolean",
      description: "Displays gradient edge fades when additional off-screen content exists.",
      table: { category: "Appearance" },
    },
    scrollbar: {
      control: "radio",
      options: ["native", "overlay-thin", "hidden"],
      description: "Visual presentation mode for scrollbars.",
      table: { category: "Appearance" },
    },
    fadeSize: {
      control: { type: "number", min: 8, max: 64, step: 4 },
      description: "Depth in pixels of the gradient edge-fade mask.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the scrollable region.",
      table: { category: "Accessibility" },
    },
    onScrollOffsetChange: {
      description: "Invoked with the latest `{ x, y }` scroll offset during scrolling.",
      table: { category: "Events" },
    },
    children: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    orientation: "vertical",
    showEdgeFades: true,
    scrollbar: "overlay-thin",
    fadeSize: 24,
    ariaLabel: "Scrollable log entries",
    style: { height: 220 },
    children: (
      <Stack gap="2" style={{ padding: 12 }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((entry) => (
          <Surface key={entry} tier="raised" radius="md" padding="3">
            <Text size="sm">Event #{entry} — Token synchronization completed</Text>
          </Surface>
        ))}
      </Stack>
    ),
  },
} satisfies Meta<typeof ScrollArea>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const HorizontalStrip: Story = {
  render: () => (
    <Surface tier="recessed" radius="lg" padding="2">
      <ScrollArea
        orientation="horizontal"
        showEdgeFades
        scrollbar="overlay-thin"
        ariaLabel="Horizontal gallery"
      >
        <Stack direction="horizontal" gap="3" style={{ padding: 8, width: "max-content" }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((panelNumber) => (
            <Surface key={panelNumber} tier="raised" radius="md" padding="4" style={{ width: 160 }}>
              <Stack gap="4">
                <Text weight="semibold" size="sm">
                  Panel {panelNumber}
                </Text>
                <Text muted size="xs">
                  Horizontal overflow item
                </Text>
              </Stack>
            </Surface>
          ))}
        </Stack>
      </ScrollArea>
    </Surface>
  ),
};

function ScrollOffsetTrackingDemo() {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  return (
    <Stack gap="3">
      <Text size="xs" muted tabularNumerals>
        Scroll offset: x={Math.round(offset.x)}px, y={Math.round(offset.y)}px
      </Text>
      <Surface tier="recessed" radius="lg">
        <ScrollArea
          orientation="vertical"
          showEdgeFades
          style={{ height: 180 }}
          ariaLabel="Tracked scroll area"
          onScrollOffsetChange={setOffset}
        >
          <Stack gap="2" style={{ padding: 12 }}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((rowNumber) => (
              <Surface key={rowNumber} tier="raised" radius="sm" padding="3">
                <Text size="sm">Row {rowNumber}</Text>
              </Surface>
            ))}
          </Stack>
        </ScrollArea>
      </Surface>
    </Stack>
  );
}

export const ScrollOffsetTracking: Story = { render: () => <ScrollOffsetTrackingDemo /> };
