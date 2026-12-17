import { useState } from "react";

import { Icon, IconButton, Stack, Text } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common_arg_types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const emphases = ["solid", "soft", "outline", "ghost", "glass"] as const;
const tones = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;
const sizes = ["xs", "sm", "md", "lg", "xl"] as const;
const shapes = ["circle", "squircle", "rounded"] as const;

const meta = {
  title: "Components/Actions/IconButton",
  component: IconButton,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Compact square icon-only action button enforcing accessible labeling, supporting circle, squircle, and rounded geometries, active states, and tooltips.",
      },
    },
  },
  argTypes: {
    ariaLabel: commonArgTypes.ariaLabel,
    emphasis: commonArgTypes.emphasis,
    tone: commonArgTypes.tone,
    size: {
      control: "select",
      options: sizes,
      description: "Control sizing tier scaled by active density.",
      table: { category: "Appearance" },
    },
    shape: {
      control: "select",
      options: shapes,
      description: "Corner geometry applied to the icon button frame.",
      table: { category: "Appearance" },
    },
    active: {
      control: "boolean",
      description: "Renders active toggled styling and swaps to `activeIcon` when provided.",
      table: { category: "State" },
    },
    tooltip: {
      control: "text",
      description: "Optional tooltip text shown on hover or keyboard focus.",
      table: { category: "Content" },
    },
    disabled: commonArgTypes.disabled,
    focusableWhenDisabled: {
      control: "boolean",
      description: "Keeps the disabled icon button focusable for screen reader discoverability.",
      table: { category: "Accessibility" },
    },
    loading: {
      control: "boolean",
      description: "Displays an inline loading indicator in place of the icon.",
      table: { category: "State" },
    },
    type: {
      control: "select",
      options: ["button", "submit", "reset"],
      description: "Native HTML button type attribute.",
      table: { category: "Behavior" },
    },
    onPress: {
      action: "pressed",
      description: "Callback invoked when the icon button is activated.",
      table: { category: "Events" },
    },
    icon: { table: { disable: true } },
    activeIcon: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    ariaLabel: "Create item",
    icon: <Icon name="plus-lg" size="md" />,
    emphasis: "soft",
    tone: "brand",
    size: "md",
    shape: "squircle",
    active: false,
    disabled: false,
    loading: false,
    tooltip: "Create item",
  },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ShapesAndEmphases: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Shapes
        </Text>
        <Stack align="center" direction="horizontal" gap="3">
          {shapes.map((shape) => (
            <IconButton
              ariaLabel={`Shape ${shape}`}
              emphasis="solid"
              icon={<Icon name="plus-lg" size="md" />}
              key={shape}
              shape={shape}
              tone="brand"
            />
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Emphasis Variants
        </Text>
        <Stack align="center" direction="horizontal" gap="3">
          {emphases.map((emphasis) => (
            <IconButton
              ariaLabel={`Emphasis ${emphasis}`}
              emphasis={emphasis}
              icon={<Icon name="star" size="md" />}
              key={emphasis}
              tone="brand"
            />
          ))}
        </Stack>
      </Stack>
    </Stack>
  ),
};

export const SizesAndTones: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Sizes
        </Text>
        <Stack align="center" direction="horizontal" gap="3">
          {sizes.map((size) => (
            <IconButton
              ariaLabel={`Size ${size}`}
              emphasis="outline"
              icon={<Icon name="search" size="md" />}
              key={size}
              size={size}
            />
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Semantic Tones
        </Text>
        <Stack align="center" direction="horizontal" gap="3" wrap>
          {tones.map((tone) => (
            <IconButton
              ariaLabel={`Tone ${tone}`}
              emphasis="soft"
              icon={<Icon name="info-circle" size="md" />}
              key={tone}
              tone={tone}
            />
          ))}
        </Stack>
      </Stack>
    </Stack>
  ),
};

export const InteractiveActiveAndStates: Story = {
  render: function InteractiveActiveAndStatesRender() {
    const [bookmarked, setBookmarked] = useState(false);

    return (
      <Stack gap="4">
        <Stack align="center" direction="horizontal" gap="3">
          <IconButton
            active={bookmarked}
            activeIcon={<Icon name="star-fill" size="md" />}
            ariaLabel={bookmarked ? "Remove bookmark" : "Add bookmark"}
            emphasis={bookmarked ? "solid" : "outline"}
            icon={<Icon name="star" size="md" />}
            onPress={() => {
              setBookmarked((prev) => !prev);
            }}
            shape="circle"
            tone="warning"
            tooltip={bookmarked ? "Bookmarked" : "Bookmark"}
          />
          <Text size="sm">{bookmarked ? "Bookmarked" : "Not bookmarked"}</Text>
        </Stack>

        <Stack align="center" direction="horizontal" gap="3">
          <IconButton
            ariaLabel="Loading action"
            emphasis="solid"
            icon={<Icon name="plus-lg" size="md" />}
            loading
          />
          <IconButton
            ariaLabel="Disabled action"
            disabled
            emphasis="outline"
            icon={<Icon name="x-lg" size="md" />}
          />
        </Stack>
      </Stack>
    );
  },
};
