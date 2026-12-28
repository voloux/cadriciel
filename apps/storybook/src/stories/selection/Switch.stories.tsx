import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Stack, Switch, Text, VolouxProvider } from "@voloux/ui";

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
  title: "Components/Selection/Switch",
  component: Switch,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Binary toggle switch with elastic thumb elongation, spring translation, loading indicator, RTL mirroring support, three sizes, and all semantic tones.",
      },
    },
  },
  argTypes: {
    checked: {
      control: "boolean",
      description: "Controlled on/off checked state.",
      table: { category: "State" },
    },
    defaultChecked: {
      control: "boolean",
      description: "Initial uncontrolled checked state.",
      table: { category: "State" },
    },
    label: {
      control: "text",
      description: "Primary visible label rendered alongside the toggle.",
      table: { category: "Content" },
    },
    description: {
      control: "text",
      description: "Supplemental description displayed beneath the label.",
      table: { category: "Content" },
    },
    loading: {
      control: "boolean",
      description: "Displays an inline loading indicator and blocks toggling while pending.",
      table: { category: "State" },
    },
    disabled: {
      control: "boolean",
      description: "Prevents user interaction and dims the control.",
      table: { category: "State" },
    },
    size: {
      control: "inline-radio",
      options: ["sm", "md", "lg"],
      description: "Track and thumb size preset.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: toneOptions,
      description: "Semantic color tone applied when the switch is checked.",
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
    label: "Automatic deployments",
    description: "Deploy every merge on the main branch to staging.",
    defaultChecked: true,
    loading: false,
    disabled: false,
    size: "md",
    tone: "brand",
  },
} satisfies Meta<typeof Switch>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SizesAndTones: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="3">
        <Text size="sm" weight="semibold">
          Sizes
        </Text>
        <Stack direction="horizontal" gap="5" wrap>
          <Switch defaultChecked label="Small" size="sm" />
          <Switch defaultChecked label="Medium" size="md" />
          <Switch defaultChecked label="Large" size="lg" />
        </Stack>
      </Stack>
      <Stack gap="3">
        <Text size="sm" weight="semibold">
          Tones
        </Text>
        <Stack direction="horizontal" gap="5" wrap>
          {toneOptions.map((tone) => (
            <Switch defaultChecked key={tone} label={tone} tone={tone} />
          ))}
        </Stack>
      </Stack>
    </Stack>
  ),
};

function ControlledSwitchDemo() {
  const [enabled, setEnabled] = useState(false);

  return (
    <Stack gap="3">
      <Switch
        checked={enabled}
        description="Toggle to preview live controlled state."
        label="Maintenance mode"
        onCheckedChange={setEnabled}
        tone={enabled ? "warning" : "brand"}
      />
      <Text size="sm">Status: {enabled ? "Enabled" : "Disabled"}</Text>
    </Stack>
  );
}

export const ControlledState: Story = {
  render: () => <ControlledSwitchDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole("switch");
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(canvas.getByText("Status: Enabled")).toBeTruthy();
  },
};

export const RtlDirection: Story = {
  name: "RTL Direction",
  render: () => (
    <VolouxProvider config={{ layout: { direction: "rtl" } }}>
      <Stack gap="4">
        <Switch
          defaultChecked
          description="نشر كل دمج على الفرع الرئيسي تلقائيًا."
          label="النشر التلقائي"
          tone="accent"
        />
        <Switch
          description="تفعيل وضع الصيانة مؤقتًا لإجراء التحديثات."
          label="وضع الصيانة"
          tone="brand"
        />
      </Stack>
    </VolouxProvider>
  ),
};

export const LoadingAndDisabled: Story = {
  render: () => (
    <Stack gap="3">
      <Switch defaultChecked label="Syncing configuration" loading />
      <Switch disabled label="Disabled off" />
      <Switch defaultChecked disabled label="Disabled on" />
    </Stack>
  ),
};
