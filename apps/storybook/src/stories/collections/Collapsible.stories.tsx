import { useState } from "react";

import { Button, Collapsible, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Collections/Collapsible",
  component: Collapsible,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Single-section disclosure container that expands or collapses secondary content with optional DOM persistence.",
      },
    },
  },
  argTypes: {
    defaultOpen: {
      control: "boolean",
      description: "Initial expanded state when uncontrolled.",
      table: { category: "State" },
    },
    keepMounted: {
      control: "boolean",
      description: "Keeps panel children mounted in the DOM while collapsed.",
      table: { category: "Behavior" },
    },
    disabled: {
      control: "boolean",
      description: "Prevents toggling the collapsible trigger.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label describing the collapsible disclosure region.",
      table: { category: "Accessibility" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Callback invoked when the expanded state changes.",
      table: { category: "Events" },
    },
    trigger: { table: { disable: true } },
    children: { table: { disable: true } },
  },
  args: {
    defaultOpen: true,
    keepMounted: false,
    disabled: false,
    ariaLabel: "Advanced deployment settings",
    trigger: (
      <Text size="sm" weight="semibold">
        Advanced Deployment Settings
      </Text>
    ),
    children: (
      <Surface padding="3" tier="raised">
        <Stack gap="2">
          <Text size="sm">Max concurrency: 8 workers</Text>
          <Text size="xs" tone="secondary">
            Health check grace period: 30 seconds before automatic rollback.
          </Text>
        </Stack>
      </Surface>
    ),
  },
} satisfies Meta<typeof Collapsible>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ControlledState: Story = {
  render: function ControlledStateStory() {
    const [open, setOpen] = useState(false);

    return (
      <Stack gap="3" style={{ maxWidth: 440 }}>
        <Stack align="center" direction="horizontal" gap="3">
          <Button
            emphasis="outline"
            onPress={() => {
              setOpen((prev) => !prev);
            }}
            size="sm"
          >
            {open ? "Close Externally" : "Open Externally"}
          </Button>
          <Text size="xs" tone="secondary">
            State: {open ? "Expanded" : "Collapsed"}
          </Text>
        </Stack>
        <Collapsible
          ariaLabel="Build logs collapsible"
          keepMounted
          onOpenChange={setOpen}
          open={open}
          trigger={
            <Text size="sm" weight="medium">
              Build Log Summary ({open ? "Hide" : "Show"})
            </Text>
          }
        >
          <Surface padding="3" tier="raised">
            <Text size="xs" tone="secondary">
              Compiled 142 modules in 1.8 seconds with 0 warnings. Content stays mounted when
              collapsed via keepMounted.
            </Text>
          </Surface>
        </Collapsible>
      </Stack>
    );
  },
};

export const DisabledCollapsed: Story = {
  args: {
    defaultOpen: false,
    disabled: true,
    trigger: (
      <Text size="sm" tone="secondary">
        Locked Environment Variables (Admin Only)
      </Text>
    ),
    children: <Text size="sm">Hidden configuration values.</Text>,
  },
};
