import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Combobox, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type ComboboxOptions = ComponentProps<typeof Combobox>["options"];
type ComboboxOption = ComboboxOptions[number];

const initialFrameworkOptions: ComboboxOptions = [
  { value: "react", label: "React", description: "Component library for web and native" },
  { value: "vite", label: "Vite", description: "Next-generation frontend build tool" },
  { value: "storybook", label: "Storybook", description: "UI component workshop" },
  { value: "typescript", label: "TypeScript", description: "Typed JavaScript superset" },
  { value: "legacy", label: "Legacy Bundler", description: "Deprecated", disabled: true },
];

const meta = {
  title: "Components/Selection/Combobox",
  component: Combobox,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Filterable autocomplete combobox with keyboard navigation, optional on-the-fly option creation, loading state, and disabled option support.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled selected option value.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled selected option value.",
      table: { category: "Content" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown when no query or selection is present.",
      table: { category: "Content" },
    },
    disabled: {
      control: "boolean",
      description: "Disables text filtering and dropdown interaction.",
      table: { category: "State" },
    },
    creatable: {
      control: "boolean",
      description: "Shows a create option row when the typed query has no exact match.",
      table: { category: "Behavior" },
    },
    loading: {
      control: "boolean",
      description: "Displays an async loading state inside the options popover.",
      table: { category: "State" },
    },
    emptyMessage: {
      control: "text",
      description: "Fallback message shown when filtering yields zero matches.",
      table: { category: "Content" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the combobox input and listbox.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the selected option value.",
      table: { category: "Events" },
    },
    onCreateOption: {
      action: "optionCreated",
      description: "Callback fired with the custom query string when a new option is created.",
      table: { category: "Events" },
    },
  },
  args: {
    options: initialFrameworkOptions,
    placeholder: "Search or pick a tool...",
    disabled: false,
    creatable: false,
    loading: false,
    emptyMessage: "No matching tools found",
    ariaLabel: "Tool combobox",
  },
} satisfies Meta<typeof Combobox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole("combobox");
    await userEvent.click(input);
    await userEvent.type(input, "Vite");
    const option = canvas.getByRole("option", { name: /Vite/i });
    await userEvent.click(option);
    await expect(input).toHaveValue("Vite");
  },
};

function CreatableComboboxDemo() {
  const [options, setOptions] = useState<ComboboxOptions>(initialFrameworkOptions);
  const [value, setValue] = useState("react");

  const handleCreateOption = (query: string) => {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      return;
    }
    const slug = trimmed.toLowerCase().replaceAll(/\s+/g, "-");
    const nextOption: ComboboxOption = { value: slug, label: trimmed, description: "Custom entry" };
    setOptions((prev) => [...prev, nextOption]);
    setValue(slug);
  };

  return (
    <Stack gap="3">
      <Combobox
        ariaLabel="Creatable tag combobox"
        creatable
        onChange={setValue}
        onCreateOption={handleCreateOption}
        options={options}
        placeholder="Type to search or create..."
        value={value}
      />
      <Text size="sm">Selected value: {value}</Text>
    </Stack>
  );
}

export const CreatableAndControlled: Story = { render: () => <CreatableComboboxDemo /> };

export const LoadingState: Story = {
  args: { loading: true, placeholder: "Fetching remote suggestions..." },
};

export const DisabledState: Story = { args: { disabled: true, defaultValue: "typescript" } };
