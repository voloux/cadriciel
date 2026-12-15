import { useState } from "react";

import { StructuralIcon } from "@voloux/primitives";
import { FloatingActionButton, Stack, Surface, Text } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common-arg-types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const positions = ["bottom-end", "bottom-start", "bottom-center", "top-end", "top-start"] as const;

const meta = {
  title: "Components/Actions/FloatingActionButton",
  component: FloatingActionButton,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Prominent floating primary action button supporting extended labels, scroll-collapsed compaction, and expandable speed-dial action menus.",
      },
    },
  },
  argTypes: {
    label: {
      control: "text",
      description: "Visible label rendered when extended is enabled.",
      table: { category: "Content" },
    },
    extended: {
      control: "boolean",
      description: "Expands the button into a pill showing both icon and text label.",
      table: { category: "Appearance" },
    },
    collapsed: {
      control: "boolean",
      description: "Compacts an extended FAB back to icon-only presentation during scroll.",
      table: { category: "State" },
    },
    position: {
      control: "select",
      options: positions,
      description: "Viewport corner or edge anchor where the FAB is pinned.",
      table: { category: "Appearance" },
    },
    tone: commonArgTypes.tone,
    emphasis: commonArgTypes.emphasis,
    disabled: commonArgTypes.disabled,
    ariaLabel: commonArgTypes.ariaLabel,
    onPress: {
      action: "pressed",
      description: "Callback invoked when the primary FAB is pressed.",
      table: { category: "Events" },
    },
    icon: { table: { disable: true } },
    actions: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    icon: <StructuralIcon name="plus" size={18} />,
    label: "New Note",
    extended: false,
    collapsed: false,
    position: "bottom-end",
    tone: "brand",
    emphasis: "solid",
    disabled: false,
    ariaLabel: "Create new note",
  },
} satisfies Meta<typeof FloatingActionButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <Surface
      padding="5"
      style={{ position: "relative", minHeight: 220, overflow: "hidden" }}
      tier="raised"
    >
      <Text size="sm">
        Preview stage (positioned relative to this container so it stays within Docs and Canvas).
      </Text>
      <FloatingActionButton {...args} style={{ position: "absolute" }} />
    </Surface>
  ),
};

export const ExtendedAndCollapsed: Story = {
  render: () => (
    <Stack gap="4">
      <Surface
        padding="5"
        style={{ position: "relative", minHeight: 160, overflow: "hidden" }}
        tier="raised"
      >
        <Text size="sm">Extended FAB with visible label</Text>
        <FloatingActionButton
          ariaLabel="Compose message"
          extended
          icon={<StructuralIcon name="plus" size={18} />}
          label="Compose"
          position="bottom-end"
          style={{ position: "absolute" }}
          tone="brand"
        />
      </Surface>

      <Surface
        padding="5"
        style={{ position: "relative", minHeight: 160, overflow: "hidden" }}
        tier="raised"
      >
        <Text size="sm">Extended FAB collapsed on scroll</Text>
        <FloatingActionButton
          ariaLabel="Compose message"
          collapsed
          extended
          icon={<StructuralIcon name="plus" size={18} />}
          label="Compose"
          position="bottom-end"
          style={{ position: "absolute" }}
          tone="secondary"
        />
      </Surface>
    </Stack>
  ),
};

export const SpeedDialActions: Story = {
  render: function SpeedDialActionsRender() {
    const [lastAction, setLastAction] = useState("Click the FAB to expand speed-dial actions");

    return (
      <Surface
        padding="5"
        style={{ position: "relative", minHeight: 320, overflow: "visible" }}
        tier="raised"
      >
        <Text size="sm">{lastAction}</Text>
        <FloatingActionButton
          actions={[
            {
              id: "doc",
              label: "New Document",
              icon: <StructuralIcon name="copy" size={16} />,
              onPress: () => {
                setLastAction("Selected: New Document");
              },
            },
            {
              id: "upload",
              label: "Upload File",
              icon: <StructuralIcon name="upload" size={16} />,
              onPress: () => {
                setLastAction("Selected: Upload File");
              },
              tone: "info",
            },
            {
              id: "delete",
              label: "Clear Drafts",
              icon: <StructuralIcon name="trash" size={16} />,
              onPress: () => {
                setLastAction("Selected: Clear Drafts");
              },
              tone: "danger",
            },
          ]}
          ariaLabel="Quick create menu"
          icon={<StructuralIcon name="plus" size={18} />}
          position="bottom-end"
          style={{ position: "absolute" }}
          tone="brand"
        />
      </Surface>
    );
  },
};
