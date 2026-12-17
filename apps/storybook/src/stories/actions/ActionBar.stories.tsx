import { useState } from "react";
import { fn } from "storybook/test";

import { ActionBar, Button, Icon, Stack, Surface, Text } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common_arg_types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

const defaultActions: ComponentProps<typeof ActionBar>["actions"] = [
  { id: "archive", label: "Archive", icon: <Icon name="archive" size="sm" />, onPress: fn() },
  {
    id: "export",
    label: "Export",
    icon: <Icon name="download" size="sm" />,
    tone: "brand",
    onPress: fn(),
  },
  {
    id: "delete",
    label: "Delete",
    icon: <Icon name="trash" size="sm" />,
    tone: "danger",
    onPress: fn(),
  },
];

const meta = {
  title: "Components/Actions/ActionBar",
  component: ActionBar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Contextual floating toolbar that reveals bulk actions and a selection count whenever one or more items are selected.",
      },
    },
  },
  argTypes: {
    selectedCount: {
      control: { type: "number", min: 0, max: 50 },
      description: "Number of selected items; hides the bar when set to 0.",
      table: { category: "State" },
    },
    clearLabel: {
      control: "text",
      description: "Label for the button that clears the current selection.",
      table: { category: "Content" },
    },
    emphasis: commonArgTypes.emphasis,
    tone: commonArgTypes.tone,
    ariaLabel: commonArgTypes.ariaLabel,
    onClear: {
      action: "cleared",
      description: "Invoked when the user triggers the clear-selection action.",
      table: { category: "Events" },
    },
    actions: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    selectedCount: 3,
    actions: defaultActions,
    clearLabel: "Clear",
    emphasis: "glass",
    tone: "neutral",
    ariaLabel: "Bulk item actions",
    onClear: fn(),
  },
} satisfies Meta<typeof ActionBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <Surface
      padding="5"
      style={{ position: "relative", minHeight: 160, overflow: "hidden" }}
      tier="raised"
    >
      <Text size="sm">
        Adjust selectedCount in Controls (0 hides the bar; positive counts reveal it).
      </Text>
      <ActionBar {...args} style={{ position: "absolute" }} />
    </Surface>
  ),
};

export const InteractiveBulkSelection: Story = {
  render: function InteractiveBulkSelectionRender() {
    const [selectedCount, setSelectedCount] = useState(2);
    const [status, setStatus] = useState("Select items to show the floating action bar.");

    return (
      <Surface
        padding="5"
        style={{ position: "relative", minHeight: 200, overflow: "hidden" }}
        tier="raised"
      >
        <Stack gap="3">
          <Stack direction="horizontal" gap="2" wrap>
            <Button
              emphasis="outline"
              onPress={() => {
                setSelectedCount((count) => count + 1);
              }}
              size="sm"
            >
              Add Selection
            </Button>
            <Button
              emphasis="ghost"
              onPress={() => {
                setSelectedCount((count) => Math.max(0, count - 1));
              }}
              size="sm"
            >
              Remove Selection
            </Button>
          </Stack>
          <Text size="sm">{status}</Text>
        </Stack>

        <ActionBar
          actions={[
            {
              id: "move",
              label: "Move",
              icon: <Icon name="folder-symlink" size="sm" />,
              onPress: () => {
                setStatus(`Moved ${selectedCount} item(s).`);
              },
            },
            {
              id: "share",
              label: "Share",
              icon: <Icon name="share" size="sm" />,
              tone: "brand",
              onPress: () => {
                setStatus(`Shared ${selectedCount} item(s).`);
              },
            },
            {
              id: "delete",
              label: "Delete",
              icon: <Icon name="trash" size="sm" />,
              tone: "danger",
              onPress: () => {
                setStatus(`Deleted ${selectedCount} item(s).`);
                setSelectedCount(0);
              },
            },
          ]}
          emphasis="glass"
          onClear={() => {
            setSelectedCount(0);
            setStatus("Selection cleared.");
          }}
          selectedCount={selectedCount}
          selectionLabel={(count) => (count === 1 ? "1 item selected" : `${count} items selected`)}
          style={{ position: "absolute" }}
        />
      </Surface>
    );
  },
};

export const EmphasesAndDisabledItem: Story = {
  render: () => (
    <Stack gap="4">
      <Surface
        padding="5"
        style={{ position: "relative", minHeight: 130, overflow: "hidden" }}
        tier="raised"
      >
        <Text size="sm">Solid Emphasis with Disabled Action</Text>
        <ActionBar
          actions={[
            {
              id: "duplicate",
              label: "Duplicate",
              icon: <Icon name="copy" size="sm" />,
              onPress: fn(),
            },
            {
              id: "locked",
              label: "Locked Action",
              icon: <Icon name="lock" size="sm" />,
              disabled: true,
              onPress: fn(),
            },
            {
              id: "remove",
              label: "Remove",
              icon: <Icon name="trash" size="sm" />,
              tone: "danger",
              onPress: fn(),
            },
          ]}
          emphasis="solid"
          onClear={fn()}
          selectedCount={5}
          style={{ position: "absolute" }}
          tone="neutral"
        />
      </Surface>

      <Surface
        padding="5"
        style={{ position: "relative", minHeight: 130, overflow: "hidden" }}
        tier="raised"
      >
        <Text size="sm">Soft Brand Emphasis</Text>
        <ActionBar
          actions={defaultActions}
          emphasis="soft"
          onClear={fn()}
          selectedCount={12}
          style={{ position: "absolute" }}
          tone="brand"
        />
      </Surface>
    </Stack>
  ),
};
