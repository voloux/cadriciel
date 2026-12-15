import { useState } from "react";

import { Button, SplitPane, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Layout/SplitPane",
  component: SplitPane,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Resizable two-pane workspace layout supporting pointer dragging, keyboard arrow increments, controlled ratios, and collapsible primary panes.",
      },
    },
  },
  argTypes: {
    orientation: {
      control: "radio",
      options: ["horizontal", "vertical"],
      description: "Axis along which the primary and secondary panes are arranged.",
      table: { category: "Appearance" },
    },
    initialRatio: {
      control: { type: "range", min: 0.15, max: 0.85, step: 0.05 },
      description: "Initial proportion of space allocated to the primary pane.",
      table: { category: "State" },
    },
    minRatio: {
      control: { type: "range", min: 0.1, max: 0.45, step: 0.05 },
      description: "Minimum allowed proportion for the primary pane.",
      table: { category: "Behavior" },
    },
    maxRatio: {
      control: { type: "range", min: 0.55, max: 0.9, step: 0.05 },
      description: "Maximum allowed proportion for the primary pane.",
      table: { category: "Behavior" },
    },
    step: {
      control: { type: "range", min: 0.01, max: 0.2, step: 0.01 },
      description: "Ratio increment applied per keyboard arrow press on the handle.",
      table: { category: "Behavior" },
    },
    collapsible: {
      control: "boolean",
      description: "Allows collapsing the primary pane to zero width or height.",
      table: { category: "Behavior" },
    },
    handleLabel: {
      control: "text",
      description: "Accessible label announced for the interactive resize handle.",
      table: { category: "Accessibility" },
    },
    onRatioChange: {
      description: "Callback fired whenever the split ratio changes.",
      table: { category: "Events" },
    },
    primary: { table: { disable: true } },
    secondary: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    orientation: "horizontal",
    initialRatio: 0.35,
    minRatio: 0.2,
    maxRatio: 0.8,
    step: 0.05,
    collapsible: false,
    handleLabel: "Resize navigation and editor panes",
    style: { height: 260 },
    primary: (
      <Surface tier="recessed" radius="md" padding="4" style={{ height: "100%" }}>
        <Stack gap="6">
          <Text weight="semibold" size="sm">
            Primary pane
          </Text>
          <Text muted size="xs">
            Drag the divider or use arrow keys when the resize handle is focused.
          </Text>
        </Stack>
      </Surface>
    ),
    secondary: (
      <Surface tier="raised" radius="md" padding="4" style={{ height: "100%" }}>
        <Stack gap="6">
          <Text weight="semibold" size="sm">
            Secondary pane
          </Text>
          <Text muted size="xs">
            Main workspace area adapts smoothly as the split ratio updates.
          </Text>
        </Stack>
      </Surface>
    ),
  },
} satisfies Meta<typeof SplitPane>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const VerticalSplit: Story = {
  args: {
    orientation: "vertical",
    initialRatio: 0.6,
    style: { height: 300 },
    primary: (
      <Surface tier="raised" radius="md" padding="4" style={{ height: "100%" }}>
        <Text weight="semibold" size="sm">
          Editor viewport
        </Text>
      </Surface>
    ),
    secondary: (
      <Surface tier="recessed" radius="md" padding="4" style={{ height: "100%" }}>
        <Text weight="semibold" size="sm">
          Output console
        </Text>
      </Surface>
    ),
  },
};

function ControlledAndCollapsibleDemo() {
  const [ratio, setRatio] = useState(0.4);

  return (
    <Stack gap="3">
      <Stack direction="horizontal" gap="2" align="center">
        <Button
          size="sm"
          emphasis="outline"
          onPress={() => {
            setRatio(0.25);
          }}
        >
          25 / 75
        </Button>
        <Button
          size="sm"
          emphasis="outline"
          onPress={() => {
            setRatio(0.5);
          }}
        >
          50 / 50
        </Button>
        <Button
          size="sm"
          emphasis="outline"
          onPress={() => {
            setRatio(0.75);
          }}
        >
          75 / 25
        </Button>
        <Text size="xs" muted tabularNumerals>
          Current ratio: {Math.round(ratio * 100)}%
        </Text>
      </Stack>
      <SplitPane
        ratio={ratio}
        onRatioChange={setRatio}
        collapsible
        minRatio={0.2}
        maxRatio={0.8}
        style={{ height: 220 }}
        primary={
          <Surface tier="recessed" radius="md" padding="4" style={{ height: "100%" }}>
            <Text size="sm" weight="medium">
              Collapsible sidebar
            </Text>
          </Surface>
        }
        secondary={
          <Surface tier="raised" radius="md" padding="4" style={{ height: "100%" }}>
            <Text size="sm" weight="medium">
              Detail inspector
            </Text>
          </Surface>
        }
      />
    </Stack>
  );
}

export const ControlledAndCollapsible: Story = { render: () => <ControlledAndCollapsibleDemo /> };
