import { useRef, useState } from "react";

import { Chip, Stack, Text, useFocusRecovery } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const chipVariants = ["filter", "choice", "input", "status"] as const;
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

const meta = {
  title: "Components/Feedback/Chip",
  component: Chip,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Compact interactive token supporting filter toggles, single choices, removable input tags, and status indicators.",
      },
    },
  },
  argTypes: {
    label: {
      control: "text",
      description: "Text label displayed inside the chip.",
      table: { category: "Content" },
    },
    variant: {
      control: "select",
      options: chipVariants,
      description: "Functional and visual variant (filter, choice, input, or status).",
      table: { category: "Appearance" },
    },
    selected: {
      control: "boolean",
      description: "Highlights the chip as active or selected.",
      table: { category: "State" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied from the active Voloux theme.",
      table: { category: "Appearance" },
    },
    disabled: {
      control: "boolean",
      description: "Disables press and remove interactions.",
      table: { category: "State" },
    },
    removeAriaLabel: {
      control: "text",
      description: "Accessible label for the trailing remove button on input chips.",
      table: { category: "Accessibility" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible override label for the chip control.",
      table: { category: "Accessibility" },
    },
    onPress: {
      action: "pressed",
      description: "Called when the chip body is pressed.",
      table: { category: "Events" },
    },
    onRemove: {
      action: "removed",
      description: "Called when the trailing remove icon is pressed.",
      table: { category: "Events" },
    },
  },
  args: { label: "TypeScript", variant: "filter", selected: false, tone: "brand", disabled: false },
} satisfies Meta<typeof Chip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const VariantsAndTones: Story = {
  render: () => (
    <Stack gap="4">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Chip Variants
        </Text>
        <Stack direction="horizontal" gap="2" wrap>
          {chipVariants.map((variant) => (
            <Chip key={variant} label={variant} selected={variant === "filter"} variant={variant} />
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Semantic Tones (Selected)
        </Text>
        <Stack direction="horizontal" gap="2" wrap>
          {tones.map((tone) => (
            <Chip key={tone} label={tone} selected tone={tone} variant="status" />
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Disabled States
        </Text>
        <Stack direction="horizontal" gap="2" wrap>
          <Chip disabled label="Disabled unselected" variant="filter" />
          <Chip disabled label="Disabled selected" selected variant="filter" />
        </Stack>
      </Stack>
    </Stack>
  ),
};

function InteractiveFilterChips() {
  const options = ["Design", "Engineering", "Product", "Security", "Analytics"] as const;
  const [selected, setSelected] = useState<readonly string[]>(["Design", "Engineering"]);

  const toggle = (item: string): void => {
    setSelected((prev) =>
      prev.includes(item) ? prev.filter((entry) => entry !== item) : [...prev, item],
    );
  };

  return (
    <Stack gap="3">
      <Stack direction="horizontal" gap="2" wrap>
        {options.map((option) => (
          <Chip
            key={option}
            label={option}
            onPress={() => {
              toggle(option);
            }}
            selected={selected.includes(option)}
            tone="brand"
            variant="filter"
          />
        ))}
      </Stack>
      <Text size="sm">Active filters: {selected.length > 0 ? selected.join(", ") : "None"}</Text>
    </Stack>
  );
}

export const InteractiveFilters: Story = { render: () => <InteractiveFilterChips /> };

function RemovableInputChips() {
  const [tags, setTags] = useState<readonly string[]>([
    "react-19",
    "typescript",
    "design-tokens",
    "accessibility",
  ]);
  const listRef = useRef<unknown>(null);
  useFocusRecovery(listRef);

  return (
    <Stack gap="3">
      <Stack direction="horizontal" gap="2" ref={listRef} wrap>
        {tags.map((tag) => (
          <Chip
            key={tag}
            label={tag}
            onRemove={() => {
              setTags((prev) => prev.filter((entry) => entry !== tag));
            }}
            removeAriaLabel={`Remove ${tag}`}
            tone="neutral"
            variant="input"
          />
        ))}
      </Stack>
      {tags.length === 0 ? <Text size="sm">All tags removed.</Text> : null}
    </Stack>
  );
}

export const RemovableTags: Story = { render: () => <RemovableInputChips /> };
