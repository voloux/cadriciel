import { useState } from "react";

import { ReactionPicker, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type ReactionItems = ComponentProps<typeof ReactionPicker>["reactions"];

const initialReactions: ReactionItems = [
  { id: "thumbs-up", emoji: "👍", label: "Approve", count: 12 },
  { id: "rocket", emoji: "🚀", label: "Ship it", count: 7 },
  { id: "eyes", emoji: "👀", label: "Reviewing", count: 4 },
  { id: "sparkles", emoji: "✨", label: "Polished", count: 9 },
  { id: "heart", emoji: "❤️", label: "Love", count: 5 },
  { id: "tada", emoji: "🎉", label: "Celebrate", count: 3 },
  { id: "fire", emoji: "🔥", label: "Hotfix", count: 2 },
];

const meta = {
  title: "Components/Selection/ReactionPicker",
  component: ReactionPicker,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Emoji reaction bar with toggleable counters, quick-access row limit, and an optional expandable searchable reaction popover.",
      },
    },
  },
  argTypes: {
    expandable: {
      control: "boolean",
      description: "Displays an add-reaction trigger that opens the full searchable catalog.",
      table: { category: "Behavior" },
    },
    maxQuickCount: {
      control: { type: "number", min: 1, max: 10, step: 1 },
      description: "Maximum number of quick reactions displayed inline before overflow.",
      table: { category: "Appearance" },
    },
    searchPlaceholder: {
      control: "text",
      description: "Placeholder text inside the expanded reaction search field.",
      table: { category: "Content" },
    },
    disabled: {
      control: "boolean",
      description: "Disables toggling existing reactions and opening the picker.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the reaction picker group.",
      table: { category: "Accessibility" },
    },
    onToggleReaction: {
      action: "reactionToggled",
      description: "Callback fired with the reaction id and next selected boolean state.",
      table: { category: "Events" },
    },
  },
  args: {
    reactions: initialReactions,
    defaultSelectedIds: ["thumbs-up", "rocket"],
    expandable: true,
    maxQuickCount: 4,
    searchPlaceholder: "Search reactions...",
    disabled: false,
    ariaLabel: "Message reactions",
  },
} satisfies Meta<typeof ReactionPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function ControlledReactionPickerDemo() {
  const [reactions, setReactions] = useState<ReactionItems>(initialReactions);
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(["rocket"]);

  const handleToggle = (reactionId: string, selected: boolean) => {
    setSelectedIds((prev) =>
      selected ? [...prev, reactionId] : prev.filter((id) => id !== reactionId),
    );
    setReactions((prev) =>
      prev.map((item) =>
        item.id === reactionId
          ? { ...item, count: Math.max(0, item.count + (selected ? 1 : -1)) }
          : item,
      ),
    );
  };

  return (
    <Stack gap="3">
      <ReactionPicker
        ariaLabel="Controlled pull request reactions"
        expandable
        maxQuickCount={5}
        onToggleReaction={handleToggle}
        reactions={reactions}
        selectedIds={selectedIds}
      />
      <Text size="sm">
        Your reactions: {selectedIds.length > 0 ? selectedIds.join(", ") : "None"}
      </Text>
    </Stack>
  );
}

export const ControlledWithLiveCounts: Story = { render: () => <ControlledReactionPickerDemo /> };

export const CompactNonExpandable: Story = {
  args: { expandable: false, maxQuickCount: 4, defaultSelectedIds: ["sparkles"] },
};

export const DisabledState: Story = { args: { disabled: true, defaultSelectedIds: ["thumbs-up"] } };
