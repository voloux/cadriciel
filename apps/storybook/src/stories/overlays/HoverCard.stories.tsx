import { useState } from "react";

import { Badge, Button, HoverCard, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const placements = ["top", "bottom", "left", "right"] as const;

const profileCardContent = (
  <Stack direction="vertical" gap="2" style={{ maxWidth: 260 }}>
    <Stack direction="horizontal" gap="2" align="center" justify="between">
      <Text weight="semibold">Elena Vance</Text>
      <Badge label="Maintainer" tone="brand" emphasis="soft" />
    </Stack>
    <Text variant="caption" muted>
      Staff Design Systems Engineer working on cross-platform tokens, surfaces, and accessibility.
    </Text>
    <Text variant="caption" muted>
      42 commits this month · San Francisco, CA
    </Text>
  </Stack>
);

const meta = {
  title: "Components/Overlays/HoverCard",
  component: HoverCard,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Rich non-modal preview card revealed on pointer hover or focus with configurable open/close grace delays.",
      },
    },
  },
  argTypes: {
    trigger: { table: { disable: true } },
    content: { table: { disable: true } },
    open: {
      control: "boolean",
      description: "Controlled open state of the hover card.",
      table: { category: "State" },
    },
    defaultOpen: {
      control: "boolean",
      description: "Initial open state when uncontrolled.",
      table: { category: "State" },
    },
    openDelayMs: {
      control: { type: "number", min: 0, max: 1000, step: 50 },
      description: "Delay in milliseconds before opening on hover.",
      table: { category: "Behavior" },
    },
    closeDelayMs: {
      control: { type: "number", min: 0, max: 1000, step: 50 },
      description: "Grace delay in milliseconds before closing after pointer leaves.",
      table: { category: "Behavior" },
    },
    placement: {
      control: "select",
      options: placements,
      description: "Preferred edge of the trigger where the preview card appears.",
      table: { category: "Appearance" },
    },
    disabled: {
      control: "boolean",
      description: "Disables hover and focus triggers from opening the card.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name for the preview card region.",
      table: { category: "Accessibility" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Called when the card opens or closes.",
      table: { category: "Events" },
    },
  },
  args: {
    trigger: <Button emphasis="ghost">@elenavance</Button>,
    content: profileCardContent,
    openDelayMs: 200,
    closeDelayMs: 150,
    placement: "bottom",
    disabled: false,
    ariaLabel: "Elena Vance profile preview",
  },
} satisfies Meta<typeof HoverCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <Stack direction="horizontal" justify="center" style={{ padding: 64 }}>
      <HoverCard {...args} />
    </Stack>
  ),
};

export const Placements: Story = {
  render: () => (
    <Stack direction="horizontal" gap="4" wrap justify="center" style={{ padding: 72 }}>
      {placements.map((placement) => (
        <HoverCard
          key={placement}
          placement={placement}
          trigger={<Button emphasis="outline">Hover: {placement}</Button>}
          content={
            <Stack direction="vertical" gap="4" style={{ maxWidth: 200 }}>
              <Text weight="semibold">Placement: {placement}</Text>
              <Text variant="caption" muted>
                Rich preview card positioned on the {placement} side of the trigger.
              </Text>
            </Stack>
          }
        />
      ))}
    </Stack>
  ),
};

export const DelaysAndDisabled: Story = {
  render: () => (
    <Stack direction="horizontal" gap="3" wrap justify="center" style={{ padding: 64 }}>
      <HoverCard
        openDelayMs={0}
        closeDelayMs={100}
        trigger={<Button emphasis="soft">Instant Open</Button>}
        content={
          <Text variant="caption" muted>
            Opens immediately with a 100 ms close grace period.
          </Text>
        }
      />
      <HoverCard
        openDelayMs={500}
        closeDelayMs={400}
        trigger={<Button emphasis="soft">Delayed (500 ms)</Button>}
        content={
          <Text variant="caption" muted>
            Waits 500 ms before appearing to avoid accidental triggers.
          </Text>
        }
      />
      <HoverCard
        disabled
        trigger={<Button emphasis="ghost">Disabled Card</Button>}
        content={<Text variant="caption">This card is disabled.</Text>}
      />
    </Stack>
  ),
};

export const Controlled: Story = {
  render: function ControlledRender() {
    const [open, setOpen] = useState(false);

    return (
      <Stack direction="vertical" gap="4" align="center" style={{ padding: 64 }}>
        <Button
          emphasis="outline"
          onPress={() => {
            setOpen((previous) => !previous);
          }}
        >
          {open ? "Close HoverCard" : "Open HoverCard"}
        </Button>
        <HoverCard
          open={open}
          onOpenChange={setOpen}
          placement="bottom"
          trigger={<Button emphasis="ghost">@elenavance</Button>}
          content={profileCardContent}
        />
      </Stack>
    );
  },
};
