import { useState } from "react";

import { Stack, Text, TreeView } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type TreeViewNodes = ComponentProps<typeof TreeView>["nodes"];

const repositoryTree: TreeViewNodes = [
  {
    id: "packages",
    label: "packages",
    children: [
      {
        id: "packages-ui",
        label: "ui",
        children: [
          { id: "ui-card", label: "card.tsx" },
          { id: "ui-table", label: "data-table.tsx" },
          { id: "ui-tree", label: "tree-view.tsx" },
        ],
      },
      {
        id: "packages-tokens",
        label: "tokens",
        children: [
          { id: "tokens-color", label: "color.ts" },
          { id: "tokens-motion", label: "motion.ts" },
        ],
      },
      { id: "packages-deprecated", label: "legacy-theme (disabled)", disabled: true },
    ],
  },
  {
    id: "apps",
    label: "apps",
    children: [
      { id: "apps-storybook", label: "storybook" },
      { id: "apps-docs", label: "docs" },
    ],
  },
];

const meta = {
  title: "Components/Collections/TreeView",
  component: TreeView,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Hierarchical tree explorer with expandable branches, single- or multi-node selection, disabled nodes, and optional indentation guides.",
      },
    },
  },
  argTypes: {
    selectable: {
      control: "boolean",
      description: "Enables interactive selection of tree nodes.",
      table: { category: "Behavior" },
    },
    multiple: {
      control: "boolean",
      description: "Allows multiple nodes to remain selected simultaneously.",
      table: { category: "Behavior" },
    },
    showIndentGuides: {
      control: "boolean",
      description: "Renders vertical alignment guides along nested branch levels.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label describing the tree widget.",
      table: { category: "Accessibility" },
    },
    onSelect: {
      action: "selected",
      description: "Callback invoked with the updated array of selected node IDs.",
      table: { category: "Events" },
    },
  },
  args: {
    nodes: repositoryTree,
    defaultExpandedIds: ["packages", "packages-ui"],
    selectable: true,
    multiple: false,
    showIndentGuides: true,
    ariaLabel: "Workspace files",
  },
} satisfies Meta<typeof TreeView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const MultiSelectControlled: Story = {
  render: function MultiSelectControlledStory() {
    const [selectedIds, setSelectedIds] = useState<readonly string[]>(["ui-card", "tokens-color"]);

    return (
      <Stack gap="3" style={{ maxWidth: 360 }}>
        <Text size="xs" tone="secondary">
          Selected nodes: {selectedIds.length > 0 ? selectedIds.join(", ") : "None"}
        </Text>
        <TreeView
          ariaLabel="Multi-select file tree"
          defaultExpandedIds={["packages", "packages-ui", "packages-tokens"]}
          multiple
          nodes={repositoryTree}
          onSelect={(nextIds) => {
            setSelectedIds(nextIds);
          }}
          selectable
          selectedIds={selectedIds}
          showIndentGuides
        />
      </Stack>
    );
  },
};

export const WithoutIndentGuides: Story = {
  args: { defaultExpandedIds: ["packages", "apps"], showIndentGuides: false },
};

export const EmptyTree: Story = { args: { nodes: [], ariaLabel: "Empty file tree" } };
