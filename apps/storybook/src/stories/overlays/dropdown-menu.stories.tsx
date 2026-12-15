import { useState } from "react";

import { Button, DropdownMenu, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type DropdownMenuItems = ComponentProps<typeof DropdownMenu>["items"];

const defaultItems: DropdownMenuItems = [
  { id: "header-file", type: "header", label: "Document" },
  { id: "rename", label: "Rename", shortcut: "⌘R" },
  { id: "duplicate", label: "Duplicate", shortcut: "⌘D" },
  { id: "share", label: "Copy Link", shortcut: "⇧⌘C" },
  { id: "sep-1", type: "separator" },
  { id: "archive", label: "Archive", disabled: true },
  { id: "delete", label: "Delete Document", tone: "danger", shortcut: "⌫" },
];

const meta = {
  title: "Components/Overlays/DropdownMenu",
  component: DropdownMenu,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Anchored dropdown menu supporting standard actions, checkbox/radio toggles, nested submenus, and keyboard navigation.",
      },
    },
  },
  argTypes: {
    trigger: { table: { disable: true } },
    open: {
      control: "boolean",
      description: "Controlled open state of the dropdown menu.",
      table: { category: "State" },
    },
    defaultOpen: {
      control: "boolean",
      description: "Initial open state when uncontrolled.",
      table: { category: "State" },
    },
    align: {
      control: "radio",
      options: ["start", "end"],
      description: "Horizontal alignment of the menu relative to its trigger.",
      table: { category: "Appearance" },
    },
    disabled: {
      control: "boolean",
      description: "Prevents the menu trigger from opening the dropdown.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name for the menu element.",
      table: { category: "Accessibility" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Called when the dropdown opens or closes.",
      table: { category: "Events" },
    },
    onSelect: {
      action: "selected",
      description: "Called with the chosen item ID when an option is activated.",
      table: { category: "Events" },
    },
  },
  args: {
    trigger: <Button emphasis="outline">Actions</Button>,
    items: defaultItems,
    align: "start",
    disabled: false,
    ariaLabel: "Document actions",
  },
} satisfies Meta<typeof DropdownMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundRender(args) {
    const [lastAction, setLastAction] = useState("None");

    return (
      <Stack direction="vertical" gap="3" align="start" style={{ padding: 24 }}>
        <Stack direction="horizontal" gap="3" align="center">
          <DropdownMenu
            {...args}
            trigger={<Button tone="brand">Document Actions</Button>}
            onSelect={(itemId) => {
              setLastAction(itemId);
              args.onSelect?.(itemId);
            }}
          />
          <Text variant="caption" muted>
            Last selected: {lastAction}
          </Text>
        </Stack>
      </Stack>
    );
  },
};

export const CheckboxesAndRadios: Story = {
  render: function CheckboxesAndRadiosRender() {
    const [showGrid, setShowGrid] = useState(true);
    const [snapGuides, setSnapGuides] = useState(false);
    const [density, setDensity] = useState<"compact" | "comfortable" | "spacious">("comfortable");

    const items: DropdownMenuItems = [
      { id: "header-view", type: "header", label: "Canvas View" },
      {
        id: "toggle-grid",
        type: "checkbox",
        label: "Show Layout Grid",
        checked: showGrid,
        shortcut: "⌘'",
        onSelect: () => {
          setShowGrid((previous) => !previous);
        },
      },
      {
        id: "toggle-guides",
        type: "checkbox",
        label: "Snap to Guides",
        checked: snapGuides,
        shortcut: "⇧⌘;",
        onSelect: () => {
          setSnapGuides((previous) => !previous);
        },
      },
      { id: "sep-density", type: "separator" },
      { id: "header-density", type: "header", label: "Row Density" },
      {
        id: "density-compact",
        type: "radio",
        label: "Compact",
        checked: density === "compact",
        onSelect: () => {
          setDensity("compact");
        },
      },
      {
        id: "density-comfortable",
        type: "radio",
        label: "Comfortable",
        checked: density === "comfortable",
        onSelect: () => {
          setDensity("comfortable");
        },
      },
      {
        id: "density-spacious",
        type: "radio",
        label: "Spacious",
        checked: density === "spacious",
        onSelect: () => {
          setDensity("spacious");
        },
      },
    ];

    return (
      <Stack direction="horizontal" gap="3" align="center" style={{ padding: 24 }}>
        <DropdownMenu
          trigger={<Button emphasis="outline">View Options</Button>}
          items={items}
          ariaLabel="View options"
        />
        <Text variant="caption" muted>
          Grid: {showGrid ? "On" : "Off"} · Guides: {snapGuides ? "On" : "Off"} · Density: {density}
        </Text>
      </Stack>
    );
  },
};

export const NestedSubmenuAndEndAlign: Story = {
  render: function NestedSubmenuAndEndAlignRender() {
    const [selected, setSelected] = useState("None");

    const items: DropdownMenuItems = [
      { id: "open", label: "Open in Tab", shortcut: "⌘O" },
      {
        id: "export",
        label: "Export As",
        children: [
          { id: "export-pdf", label: "PDF Document" },
          { id: "export-png", label: "PNG Image (2x)" },
          { id: "export-svg", label: "SVG Vector" },
        ],
      },
      { id: "sep-sub", type: "separator" },
      { id: "remove", label: "Move to Trash", tone: "danger" },
    ];

    return (
      <Stack direction="horizontal" gap="3" justify="end" align="center" style={{ padding: 24 }}>
        <Text variant="caption" muted>
          Selected: {selected}
        </Text>
        <DropdownMenu
          trigger={<Button emphasis="soft">More Options</Button>}
          items={items}
          align="end"
          onSelect={setSelected}
        />
      </Stack>
    );
  },
};

export const Disabled: Story = {
  render: () => (
    <Stack direction="horizontal" style={{ padding: 24 }}>
      <DropdownMenu
        trigger={<Button emphasis="outline">Unavailable Menu</Button>}
        items={defaultItems}
        disabled
      />
    </Stack>
  ),
};
