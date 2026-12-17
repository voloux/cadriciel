import { useState } from "react";

import { Button, Stack, Text, Tooltip } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const placements = [
  "top",
  "top-start",
  "top-end",
  "bottom",
  "bottom-start",
  "bottom-end",
  "left",
  "left-start",
  "left-end",
  "right",
  "right-start",
  "right-end",
] as const;

const meta = {
  title: "Components/Overlays/Tooltip",
  component: Tooltip,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Lightweight hover and focus hint displaying concise supplemental labels or keyboard shortcuts around a trigger.",
      },
    },
  },
  argTypes: {
    children: { table: { disable: true } },
    content: {
      control: "text",
      description: "Concise hint text or shortcut displayed inside the tooltip.",
      table: { category: "Content" },
    },
    placement: {
      control: "select",
      options: placements,
      description: "Preferred side and alignment relative to the wrapped trigger.",
      table: { category: "Appearance" },
    },
    open: {
      control: "boolean",
      description: "Controlled visibility override for programmatic tooltips.",
      table: { category: "State" },
    },
    delayMs: {
      control: { type: "number", min: 0, max: 1500, step: 50 },
      description: "Delay in milliseconds before showing on hover.",
      table: { category: "Behavior" },
    },
    disabled: {
      control: "boolean",
      description: "Suppresses tooltip display when true.",
      table: { category: "State" },
    },
  },
  args: {
    content: "Copy workspace invite link (⌘C)",
    placement: "top",
    delayMs: 200,
    disabled: false,
  },
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <Stack direction="horizontal" justify="center" style={{ padding: 48 }}>
      <Tooltip {...args}>
        <Button emphasis="outline">Hover or focus me</Button>
      </Tooltip>
    </Stack>
  ),
};

export const Placements: Story = {
  render: () => {
    const demoPlacements = ["top", "top-start", "bottom", "bottom-end", "left", "right"] as const;

    return (
      <Stack direction="horizontal" gap="3" wrap justify="center" style={{ padding: 56 }}>
        {demoPlacements.map((placement) => (
          <Tooltip key={placement} placement={placement} content={`Tooltip on ${placement}`}>
            <Button emphasis="soft">{placement}</Button>
          </Tooltip>
        ))}
      </Stack>
    );
  },
};

export const DelaysAndDisabled: Story = {
  render: () => (
    <Stack direction="horizontal" gap="3" wrap justify="center" style={{ padding: 48 }}>
      <Tooltip content="Appears immediately (0 ms)" delayMs={0}>
        <Button emphasis="outline">Instant (0 ms)</Button>
      </Tooltip>
      <Tooltip content="Delayed appearance (600 ms)" delayMs={600}>
        <Button emphasis="outline">Delayed (600 ms)</Button>
      </Tooltip>
      <Tooltip content="This tooltip will not open" disabled>
        <Button emphasis="ghost">Disabled Tooltip</Button>
      </Tooltip>
    </Stack>
  ),
};

export const ControlledOpen: Story = {
  render: function ControlledOpenRender() {
    const [open, setOpen] = useState(false);

    return (
      <Stack direction="vertical" gap="4" align="center" style={{ padding: 48 }}>
        <Tooltip open={open} content="Programmatically controlled tooltip" placement="top">
          <Button
            emphasis="outline"
            onPress={() => {
              setOpen((previous) => !previous);
            }}
          >
            {open ? "Hide Tooltip" : "Show Tooltip"}
          </Button>
        </Tooltip>
        <Text variant="caption" muted>
          Current state: {open ? "Visible" : "Hidden"}
        </Text>
      </Stack>
    );
  },
};
