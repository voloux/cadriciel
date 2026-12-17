import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { FormField, SearchInput, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const emphasisOptions = ["solid", "soft", "outline", "ghost", "glass"] as const;

const meta = {
  title: "Components/Forms/SearchInput",
  component: SearchInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Search input with keyboard shortcut badge, clear button, recent-query suggestions dropdown, and validation state support.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled search query string.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled search query.",
      table: { category: "Content" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown when the query is empty.",
      table: { category: "Content" },
    },
    shortcutHint: {
      control: "text",
      description: "Keyboard shortcut label rendered inside the trailing badge (e.g. ⌘K).",
      table: { category: "Content" },
    },
    showShortcutBadge: {
      control: "boolean",
      description: "Shows the trailing keyboard shortcut hint badge when the input is empty.",
      table: { category: "Appearance" },
    },
    recentQueries: {
      control: "object",
      description: "List of recent search terms surfaced in the focus dropdown.",
      table: { category: "Content" },
    },
    disabled: {
      control: "boolean",
      description: "Disables search entry and clear actions.",
      table: { category: "State" },
    },
    invalid: {
      control: "boolean",
      description: "Marks the search query as failing validation.",
      table: { category: "State" },
    },
    emphasis: {
      control: "select",
      options: emphasisOptions,
      description: "Surface visual emphasis style.",
      table: { category: "Appearance" },
    },
    name: {
      control: "text",
      description: "Form field name attribute.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the search input.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired as the query text changes.",
      table: { category: "Events" },
    },
    onSearch: {
      action: "searched",
      description: "Callback fired when the user submits a search via Enter or recent query.",
      table: { category: "Events" },
    },
    onClear: {
      action: "cleared",
      description: "Callback fired when the clear button or Escape resets the query.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    placeholder: "Search components, tokens, or docs...",
    shortcutHint: "⌘K",
    showShortcutBadge: true,
    disabled: false,
    invalid: false,
    emphasis: "outline",
    ariaLabel: "Search workspace",
  },
} satisfies Meta<typeof SearchInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithRecentQueries: Story = {
  args: {
    placeholder: "Filter design tokens...",
    recentQueries: ["surface.raised", "motion.spring", "contrast.aaa", "radius.pill"],
    showShortcutBadge: true,
    shortcutHint: "/",
  },
};

export const EmphasesAndDisabled: Story = {
  render: () => (
    <Stack gap="4">
      {emphasisOptions.map((emphasis) => (
        <SearchInput
          key={emphasis}
          emphasis={emphasis}
          placeholder={`Search (${emphasis})...`}
          shortcutHint="⌘K"
          showShortcutBadge
        />
      ))}
      <SearchInput placeholder="Search unavailable offline" disabled showShortcutBadge={false} />
    </Stack>
  ),
};

function ControlledSearchExample() {
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState<readonly string[]>([
    "button emphasis",
    "token contrast",
    "sheet snap points",
  ]);
  const [lastExecuted, setLastExecuted] = useState<string | null>(null);

  const handleSearch = (submitted: string) => {
    const trimmed = submitted.trim();
    if (trimmed.length === 0) {
      return;
    }
    setLastExecuted(trimmed);
    setHistory((prev) => [trimmed, ...prev.filter((item) => item !== trimmed)].slice(0, 5));
  };

  return (
    <Stack gap="3">
      <SearchInput
        value={query}
        onChange={setQuery}
        onSearch={handleSearch}
        onClear={() => {
          setQuery("");
        }}
        recentQueries={history}
        placeholder="Type a query and press Enter..."
        shortcutHint="⌘K"
        showShortcutBadge
      />
      <Text>
        {lastExecuted !== null
          ? `Last executed search: "${lastExecuted}"`
          : "Submit a search or pick a recent query."}
      </Text>
    </Stack>
  );
}

export const ValidationAndErrorStates: Story = {
  render: () => (
    <Stack gap="4">
      <FormField
        label="Invalid Search Syntax"
        error='Unclosed quote in filter expression: status:"open'
      >
        <SearchInput
          defaultValue='status:"open'
          invalid
          placeholder="Filter issues..."
          ariaLabel="Invalid search filter"
        />
      </FormField>
      <FormField
        label="Minimum Query Length"
        error="Enter at least 3 characters to search across workspaces."
      >
        <SearchInput
          defaultValue="ab"
          invalid
          showShortcutBadge={false}
          ariaLabel="Short search query"
        />
      </FormField>
    </Stack>
  ),
};

export const ControlledWithHistory: Story = {
  render: () => <ControlledSearchExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByPlaceholderText("Type a query and press Enter...");
    await userEvent.click(input);
    await userEvent.type(input, "color tokens");
    await expect(input).toHaveValue("color tokens");

    const clearButton = canvas.getByRole("button", { name: "Clear search" });
    await userEvent.click(clearButton);
    await expect(input).toHaveValue("");
  },
};
