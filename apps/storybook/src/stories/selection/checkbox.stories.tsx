import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Checkbox, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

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

const meta = {
  title: "Components/Selection/Checkbox",
  component: Checkbox,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Accessible binary and tri-state checkbox supporting checked, unchecked, and indeterminate states across three sizes and all semantic tones.",
      },
    },
  },
  argTypes: {
    checked: {
      control: "boolean",
      description: "Controlled checked state of the checkbox.",
      table: { category: "State" },
    },
    indeterminate: {
      control: "boolean",
      description: "Renders the mixed/indeterminate visual indicator for partial group selection.",
      table: { category: "State" },
    },
    defaultChecked: {
      control: "boolean",
      description: "Initial uncontrolled checked state.",
      table: { category: "State" },
    },
    label: {
      control: "text",
      description: "Primary visible label rendered beside the checkbox.",
      table: { category: "Content" },
    },
    description: {
      control: "text",
      description: "Secondary helper text rendered beneath the label.",
      table: { category: "Content" },
    },
    disabled: {
      control: "boolean",
      description: "Prevents toggling and dims the control.",
      table: { category: "State" },
    },
    tone: {
      control: "select",
      options: toneOptions,
      description: "Semantic color tone applied when checked or indeterminate.",
      table: { category: "Appearance" },
    },
    size: {
      control: "inline-radio",
      options: ["sm", "md", "lg"],
      description: "Checkbox box dimension and typography scale.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label used when no visible label is rendered.",
      table: { category: "Accessibility" },
    },
    onCheckedChange: {
      action: "checkedChanged",
      description: "Callback fired with the next boolean checked state.",
      table: { category: "Events" },
    },
  },
  args: {
    label: "Enable release notifications",
    description: "Send email summaries when production builds complete.",
    defaultChecked: false,
    indeterminate: false,
    disabled: false,
    tone: "brand",
    size: "md",
  },
} satisfies Meta<typeof Checkbox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const checkbox = canvas.getByRole("checkbox");
    await expect(checkbox).toHaveAttribute("aria-checked", "false");
    await userEvent.click(checkbox);
    await expect(checkbox).toHaveAttribute("aria-checked", "true");
    await userEvent.click(checkbox);
    await expect(checkbox).toHaveAttribute("aria-checked", "false");
  },
};

export const SizesAndTones: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="3">
        <Text size="sm" weight="semibold">
          Sizes
        </Text>
        <Stack direction="horizontal" gap="5" wrap>
          <Checkbox defaultChecked label="Small" size="sm" />
          <Checkbox defaultChecked label="Medium" size="md" />
          <Checkbox defaultChecked label="Large" size="lg" />
        </Stack>
      </Stack>
      <Stack gap="3">
        <Text size="sm" weight="semibold">
          Semantic Tones
        </Text>
        <Stack direction="horizontal" gap="5" wrap>
          {toneOptions.map((tone) => (
            <Checkbox defaultChecked key={tone} label={tone} tone={tone} />
          ))}
        </Stack>
      </Stack>
    </Stack>
  ),
};

function IndeterminateParentDemo() {
  const [selected, setSelected] = useState<readonly string[]>(["builds"]);
  const allItems = ["builds", "security", "billing"] as const;

  const allChecked = selected.length === allItems.length;
  const someChecked = selected.length > 0 && !allChecked;

  const handleToggleAll = (nextChecked: boolean) => {
    setSelected(nextChecked ? [...allItems] : []);
  };

  const handleToggleItem = (item: string, nextChecked: boolean) => {
    setSelected((prev) => (nextChecked ? [...prev, item] : prev.filter((entry) => entry !== item)));
  };

  return (
    <Stack gap="3">
      <Checkbox
        checked={allChecked}
        indeterminate={someChecked}
        label="All notification channels"
        onCheckedChange={handleToggleAll}
      />
      <Stack gap="2" style={{ paddingLeft: 24 }}>
        <Checkbox
          checked={selected.includes("builds")}
          label="Build pipelines"
          onCheckedChange={(checked) => {
            handleToggleItem("builds", checked);
          }}
        />
        <Checkbox
          checked={selected.includes("security")}
          label="Security advisories"
          onCheckedChange={(checked) => {
            handleToggleItem("security", checked);
          }}
        />
        <Checkbox
          checked={selected.includes("billing")}
          label="Billing alerts"
          onCheckedChange={(checked) => {
            handleToggleItem("billing", checked);
          }}
        />
      </Stack>
      <Text size="sm">Selected: {selected.length > 0 ? selected.join(", ") : "None"}</Text>
    </Stack>
  );
}

export const IndeterminateAndControlled: Story = { render: () => <IndeterminateParentDemo /> };

export const DisabledStates: Story = {
  render: () => (
    <Stack gap="3">
      <Checkbox disabled label="Disabled unchecked" />
      <Checkbox defaultChecked disabled label="Disabled checked" />
      <Checkbox disabled indeterminate label="Disabled indeterminate" />
    </Stack>
  ),
};
