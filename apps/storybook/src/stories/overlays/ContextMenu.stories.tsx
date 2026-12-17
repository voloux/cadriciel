import { useState } from "react";

import { Button, ContextMenu, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type ContextMenuItems = ComponentProps<typeof ContextMenu>["items"];

const defaultItems: ContextMenuItems = [
  { id: "header-edit", type: "header", label: "Layer Actions" },
  { id: "copy", label: "Copy", shortcut: "⌘C" },
  { id: "duplicate", label: "Duplicate Layer", shortcut: "⌘D" },
  { id: "bring-front", label: "Bring to Front", shortcut: "]" },
  { id: "sep-1", type: "separator" },
  { id: "lock", label: "Lock Layer", disabled: true },
  { id: "delete", label: "Delete Layer", tone: "danger", shortcut: "⌫" },
];

const meta = {
  title: "Components/Overlays/ContextMenu",
  component: ContextMenu,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Pointer-triggered right-click or long-press contextual menu with section headers, keyboard shortcuts, and destructive items.",
      },
    },
  },
  argTypes: {
    trigger: { table: { disable: true } },
    open: {
      control: "boolean",
      description: "Controlled open state of the context menu.",
      table: { category: "State" },
    },
    disabled: {
      control: "boolean",
      description: "Prevents the context menu from opening on right-click.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name for the menu container.",
      table: { category: "Accessibility" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Called when the menu opens or closes.",
      table: { category: "Events" },
    },
    onSelect: {
      action: "selected",
      description: "Called with the chosen item ID when an action is selected.",
      table: { category: "Events" },
    },
  },
  args: {
    trigger: (
      <Surface tier="raised" padding="6" radius="md">
        <Text>Right-click inside this region</Text>
      </Surface>
    ),
    items: defaultItems,
    disabled: false,
    ariaLabel: "Layer context menu",
  },
} satisfies Meta<typeof ContextMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundRender(args) {
    const [lastAction, setLastAction] = useState("None");

    return (
      <Stack direction="vertical" gap="3" align="start">
        <ContextMenu
          {...args}
          onSelect={(itemId) => {
            setLastAction(itemId);
            args.onSelect?.(itemId);
          }}
          trigger={
            <Surface tier="raised" padding="6" radius="md" style={{ minWidth: 320 }}>
              <Stack direction="vertical" gap="4">
                <Text weight="semibold">Interactive Canvas Surface</Text>
                <Text variant="caption" muted>
                  Right-click anywhere on this card to open the context menu.
                </Text>
              </Stack>
            </Surface>
          }
        />
        <Text variant="caption" muted>
          Last action: {lastAction}
        </Text>
      </Stack>
    );
  },
};

export const ControlledOpen: Story = {
  render: function ControlledOpenRender() {
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState("None");

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Stack direction="horizontal" gap="2" align="center">
          <Button
            emphasis="outline"
            onPress={() => {
              setOpen((previous) => !previous);
            }}
          >
            {open ? "Close Menu" : "Open Menu Programmatically"}
          </Button>
          <Text variant="caption" muted>
            Selected: {selected}
          </Text>
        </Stack>
        <ContextMenu
          open={open}
          onOpenChange={setOpen}
          items={defaultItems}
          onSelect={(itemId) => {
            setSelected(itemId);
            setOpen(false);
          }}
          trigger={
            <Surface tier="base" padding="6" radius="md" style={{ minWidth: 300 }}>
              <Text variant="caption" muted>
                Controlled region — toggle with the button above or right-click here.
              </Text>
            </Surface>
          }
        />
      </Stack>
    );
  },
};

export const Disabled: Story = {
  render: () => (
    <ContextMenu
      items={defaultItems}
      disabled
      trigger={
        <Surface tier="base" padding="6" radius="md" style={{ minWidth: 300 }}>
          <Text variant="caption" muted>
            Context menu is disabled on this surface.
          </Text>
        </Surface>
      }
    />
  ),
};
