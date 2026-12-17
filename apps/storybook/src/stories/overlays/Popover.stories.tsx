import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button, Popover, Stack, Text, VolouxProvider } from "@voloux/ui";
import { useColorScheme } from "@voloux/ui/surface";

import { ambientMeshBackground } from "../../constants/ambient_mesh_background.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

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
  title: "Components/Overlays/Popover",
  component: Popover,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Anchored floating container with 12-position placement, optional directional arrow, and Escape/outside-press dismissal.",
      },
    },
  },
  argTypes: {
    trigger: { table: { disable: true } },
    children: { table: { disable: true } },
    open: {
      control: "boolean",
      description: "Controlled open state of the popover.",
      table: { category: "State" },
    },
    defaultOpen: {
      control: "boolean",
      description: "Initial open state when uncontrolled.",
      table: { category: "State" },
    },
    placement: {
      control: "select",
      options: placements,
      description: "Preferred side and alignment relative to the trigger element.",
      table: { category: "Appearance" },
    },
    offset: {
      control: { type: "number", min: 0, max: 32, step: 2 },
      description: "Distance in pixels separating the popover from its trigger.",
      table: { category: "Appearance" },
    },
    showArrow: {
      control: "boolean",
      description: "Renders a directional pointer arrow toward the trigger.",
      table: { category: "Appearance" },
    },
    closeOnEscape: {
      control: "boolean",
      description: "Dismisses the popover when pressing the Escape key.",
      table: { category: "Behavior" },
    },
    closeOnOutsidePress: {
      control: "boolean",
      description: "Dismisses the popover when clicking outside its content.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name for the popover dialog region.",
      table: { category: "Accessibility" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Called when the popover opens or closes.",
      table: { category: "Events" },
    },
  },
  args: {
    trigger: <Button emphasis="outline">Toggle Popover</Button>,
    placement: "bottom",
    offset: 8,
    showArrow: true,
    closeOnEscape: true,
    closeOnOutsidePress: true,
    ariaLabel: "Workspace quick details",
  },
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <Stack direction="horizontal" justify="center" style={{ padding: 48 }}>
      <Popover {...args} trigger={<Button tone="brand">Open Popover</Button>}>
        <Stack direction="vertical" gap="2" style={{ maxWidth: 240 }}>
          <Text weight="semibold">Sync Status</Text>
          <Text variant="caption" muted>
            Last synchronized 2 minutes ago across 3 active replicas.
          </Text>
        </Stack>
      </Popover>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: "Open Popover" });
    await userEvent.click(trigger);
    await waitFor(async () => {
      await expect(body.getByText("Sync Status")).toBeVisible();
    });
    await userEvent.click(trigger);
    await waitFor(async () => {
      await expect(body.queryByText("Sync Status")).toBeNull();
    });
  },
};

export const Placements: Story = {
  render: () => {
    const demoPlacements = ["top", "bottom", "left", "right"] as const;

    return (
      <Stack direction="horizontal" gap="3" wrap justify="center" style={{ padding: 56 }}>
        {demoPlacements.map((placement) => (
          <Popover
            key={placement}
            placement={placement}
            showArrow
            trigger={<Button emphasis="outline">Placement: {placement}</Button>}
          >
            <Stack direction="vertical" gap="4" style={{ maxWidth: 200 }}>
              <Text weight="semibold">{placement}</Text>
              <Text variant="caption" muted>
                Anchored relative to the trigger on the {placement} edge.
              </Text>
            </Stack>
          </Popover>
        ))}
      </Stack>
    );
  },
};

export const Controlled: Story = {
  render: function ControlledRender() {
    const [open, setOpen] = useState(false);

    return (
      <Stack direction="vertical" gap="3" align="start" style={{ padding: 24 }}>
        <Stack direction="horizontal" gap="2">
          <Button
            emphasis="soft"
            onPress={() => {
              setOpen((previous) => !previous);
            }}
          >
            External Toggle ({open ? "Open" : "Closed"})
          </Button>
        </Stack>
        <Popover
          open={open}
          onOpenChange={setOpen}
          placement="bottom-start"
          trigger={<Button tone="brand">Controlled Trigger</Button>}
        >
          <Stack direction="vertical" gap="2" style={{ maxWidth: 240 }}>
            <Text weight="semibold">Controlled Popover</Text>
            <Text variant="caption" muted>
              State is managed externally and stays in sync with trigger clicks and Escape.
            </Text>
            <Button
              size="sm"
              emphasis="outline"
              onPress={() => {
                setOpen(false);
              }}
            >
              Dismiss
            </Button>
          </Stack>
        </Popover>
      </Stack>
    );
  },
};

export const NoArrowPersistent: Story = {
  render: function NoArrowPersistentRender() {
    const [open, setOpen] = useState(false);

    return (
      <Stack direction="horizontal" justify="center" style={{ padding: 48 }}>
        <Popover
          open={open}
          onOpenChange={setOpen}
          showArrow={false}
          closeOnOutsidePress={false}
          offset={12}
          trigger={<Button emphasis="outline">Persistent Popover</Button>}
        >
          <Stack direction="vertical" gap="2" style={{ maxWidth: 240 }}>
            <Text weight="semibold">Confirm Inline Change</Text>
            <Text variant="caption" muted>
              Outside clicks will not dismiss this popover. Press Close or Escape instead.
            </Text>
            <Button
              size="sm"
              tone="brand"
              onPress={() => {
                setOpen(false);
              }}
            >
              Close
            </Button>
          </Stack>
        </Popover>
      </Stack>
    );
  },
};

function LiquidGlassOnMeshDemo(): ReactElement {
  const scheme = useColorScheme();

  return (
    <VolouxProvider config={{ preset: "liquid-glass" }}>
      <div
        style={{
          minHeight: 280,
          overflow: "visible",
          padding: 48,
          borderRadius: 20,
          display: "flex",
          justifyContent: "center",
          alignItems: "flex-start",
          backgroundImage:
            scheme === "dark" ? ambientMeshBackground.dark : ambientMeshBackground.light,
        }}
      >
        <Popover
          defaultOpen
          placement="bottom"
          showArrow
          trigger={<Button emphasis="glass">Glass Popover</Button>}
        >
          <Stack direction="vertical" gap="2" style={{ maxWidth: 240 }}>
            <Text weight="semibold">Liquid Glass Surface</Text>
            <Text variant="caption" muted>
              Frosted refraction, directional arrow, and high-contrast ink over an ambient mesh.
            </Text>
          </Stack>
        </Popover>
      </div>
    </VolouxProvider>
  );
}

export const LiquidGlassOnMesh: Story = { render: () => <LiquidGlassOnMeshDemo /> };
