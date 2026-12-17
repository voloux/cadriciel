import { useState } from "react";
import { fn } from "storybook/test";

import { Button, SortableList, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type SortableItems = ComponentProps<typeof SortableList>["items"];

const initialPriorities: SortableItems = [
  { id: "p1", label: "Authentication & SSO", description: "Required before enterprise launch" },
  { id: "p2", label: "Real-time Audit Trail", description: "SOC2 Type II compliance item" },
  {
    id: "p3",
    label: "Custom Webhook Retries",
    description: "Exponential backoff with dead-letter queue",
  },
  { id: "p4", label: "Legacy CSV Importer", description: "Pinned for deprecation", disabled: true },
];

const meta = {
  title: "Components/Collections/SortableList",
  component: SortableList,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Reorderable collection supporting pointer drag and accessible keyboard reordering in vertical or horizontal orientations.",
      },
    },
  },
  argTypes: {
    orientation: {
      control: "select",
      options: ["vertical", "horizontal"],
      description: "Layout axis along which items are arranged and reordered.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the sortable list.",
      table: { category: "Accessibility" },
    },
    onReorder: {
      action: "reordered",
      description:
        "Callback invoked with the reordered items array and source/destination indices.",
      table: { category: "Events" },
    },
  },
  args: {
    items: initialPriorities,
    orientation: "vertical",
    ariaLabel: "Roadmap priorities",
    onReorder: fn(),
  },
} satisfies Meta<typeof SortableList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [itemsOverride, setItemsOverride] = useState<{
      readonly base: SortableItems;
      readonly value: SortableItems;
    }>({ base: args.items, value: args.items });
    const items = itemsOverride.base === args.items ? itemsOverride.value : args.items;
    const setItems = (nextItems: SortableItems): void => {
      setItemsOverride({ base: args.items, value: nextItems });
    };
    const [status, setStatus] = useState<string>("Use keyboard or controls to reorder items");

    return (
      <Stack gap="3" style={{ maxWidth: 480 }}>
        <Stack align="center" direction="horizontal" justify="between">
          <Text size="xs" tone="secondary">
            {status}
          </Text>
          <Button
            emphasis="ghost"
            onPress={() => {
              setItems(initialPriorities);
              setStatus("Reset order");
            }}
            size="sm"
          >
            Reset
          </Button>
        </Stack>
        <SortableList
          {...args}
          items={items}
          onReorder={(nextItems, fromIndex, toIndex) => {
            setItems(nextItems);
            setStatus(
              `Moved item from position ${String(fromIndex + 1)} to ${String(toIndex + 1)}`,
            );
            args.onReorder(nextItems, fromIndex, toIndex);
          }}
        />
      </Stack>
    );
  },
};

export const HorizontalOrder: Story = {
  render: function HorizontalOrderStory() {
    const [columns, setColumns] = useState<SortableItems>([
      { id: "col-1", label: "Name" },
      { id: "col-2", label: "Status" },
      { id: "col-3", label: "Latency" },
      { id: "col-4", label: "Owner" },
    ]);

    return (
      <Stack gap="3">
        <Text size="xs" tone="secondary">
          Column order: {columns.map((item) => item.label).join(" -> ")}
        </Text>
        <SortableList
          ariaLabel="Sortable table columns"
          items={columns}
          onReorder={(nextItems) => {
            setColumns(nextItems);
          }}
          orientation="horizontal"
        />
      </Stack>
    );
  },
};

export const EmptyList: Story = { args: { items: [], ariaLabel: "Empty sortable list" } };
