import { useState } from "react";

import { MultiSelect, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type MultiSelectOptions = ComponentProps<typeof MultiSelect>["options"];

const toneOptions = [
  "neutral",
  "brand",
  "accent",
  "secondary",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const teamOptions: MultiSelectOptions = [
  { value: "design", label: "Design Systems", description: "Tokens and component primitives" },
  { value: "frontend", label: "Web Platform", description: "React and Vite runtime" },
  { value: "mobile", label: "Native Apps", description: "iOS and Android clients" },
  { value: "infra", label: "Cloud Infrastructure", description: "Edge routing and compute" },
  { value: "security", label: "Security", description: "Compliance and threat modeling" },
  { value: "archived", label: "Legacy Ops", description: "Read-only archive", disabled: true },
];

const meta = {
  title: "Components/Selection/MultiSelect",
  component: MultiSelect,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Searchable multi-option dropdown with removable selection chips, chip overflow summarization, select-all/clear actions, and min/max count constraints.",
      },
    },
  },
  argTypes: {
    placeholder: {
      control: "text",
      description: "Placeholder text shown when no options are selected.",
      table: { category: "Content" },
    },
    searchPlaceholder: {
      control: "text",
      description: "Placeholder text inside the popover search input.",
      table: { category: "Content" },
    },
    searchable: {
      control: "boolean",
      description: "Enables live text filtering inside the options dropdown.",
      table: { category: "Behavior" },
    },
    maxVisibleChips: {
      control: "number",
      description:
        "Maximum selected chips rendered before collapsing extras into a +N summary badge.",
      table: { category: "Appearance" },
    },
    selectAllLabel: {
      control: "text",
      description: "Label for the bulk select-all control in the dropdown footer.",
      table: { category: "Content" },
    },
    clearLabel: {
      control: "text",
      description: "Label for the clear-all action button.",
      table: { category: "Content" },
    },
    emptyText: {
      control: "text",
      description: "Message displayed when search filtering returns zero options.",
      table: { category: "Content" },
    },
    min: {
      control: "number",
      description: "Minimum number of required selections.",
      table: { category: "Behavior" },
    },
    max: {
      control: "number",
      description: "Maximum number of simultaneous selections permitted.",
      table: { category: "Behavior" },
    },
    disabled: {
      control: "boolean",
      description: "Disables opening the dropdown and removing chips.",
      table: { category: "State" },
    },
    tone: {
      control: "select",
      options: toneOptions,
      description: "Semantic color tone applied to selection chips and checkmarks.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the multi-select trigger and listbox.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the updated array of selected option values.",
      table: { category: "Events" },
    },
  },
  args: {
    options: teamOptions,
    defaultValue: ["design", "frontend"],
    placeholder: "Assign reviewers...",
    searchPlaceholder: "Search teams...",
    searchable: true,
    maxVisibleChips: 3,
    selectAllLabel: "Select all",
    clearLabel: "Clear",
    emptyText: "No teams found",
    disabled: false,
    tone: "brand",
    ariaLabel: "Reviewer teams",
  },
} satisfies Meta<typeof MultiSelect>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function ControlledMultiSelectDemo() {
  const [selectedTeams, setSelectedTeams] = useState<readonly string[]>(["design", "frontend"]);

  return (
    <Stack gap="3">
      <MultiSelect
        ariaLabel="Controlled team selector"
        clearLabel="Reset"
        max={3}
        min={1}
        onChange={setSelectedTeams}
        options={teamOptions}
        searchable
        selectAllLabel="All teams"
        value={selectedTeams}
      />
      <Text size="sm">
        Selected ({selectedTeams.length}/3):{" "}
        {selectedTeams.length > 0 ? selectedTeams.join(", ") : "None"}
      </Text>
    </Stack>
  );
}

export const ControlledWithMinMax: Story = { render: () => <ControlledMultiSelectDemo /> };

export const ChipOverflowLimit: Story = {
  args: {
    defaultValue: ["design", "frontend", "mobile", "infra", "security"],
    maxVisibleChips: 2,
    searchable: true,
  },
};

export const DisabledState: Story = {
  args: { disabled: true, defaultValue: ["design", "security"] },
};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="4">
      {toneOptions.map((tone) => (
        <MultiSelect
          ariaLabel={`MultiSelect tone ${tone}`}
          defaultValue={["design"]}
          key={tone}
          options={teamOptions}
          tone={tone}
        />
      ))}
    </Stack>
  ),
};
