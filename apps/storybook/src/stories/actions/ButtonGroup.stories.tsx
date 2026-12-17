import { Button, ButtonGroup, Stack, Text, VolouxProvider } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common_arg_types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const sizes = ["xs", "sm", "md", "lg", "xl"] as const;

const meta = {
  title: "Components/Actions/ButtonGroup",
  component: ButtonGroup,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Groups related buttons horizontally or vertically with shared size, emphasis, tone, and optional seamlessly joined borders.",
      },
    },
  },
  argTypes: {
    orientation: {
      control: "inline-radio",
      options: ["horizontal", "vertical"],
      description: "Layout axis along which grouped buttons are arranged.",
      table: { category: "Appearance" },
    },
    attached: {
      control: "boolean",
      description: "Joins adjacent buttons into a single segmented bar with shared borders.",
      table: { category: "Appearance" },
    },
    size: {
      control: "select",
      options: sizes,
      description: "Shared sizing tier propagated to child buttons.",
      table: { category: "Appearance" },
    },
    emphasis: commonArgTypes.emphasis,
    tone: commonArgTypes.tone,
    disabled: commonArgTypes.disabled,
    ariaLabel: commonArgTypes.ariaLabel,
    children: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    orientation: "horizontal",
    attached: true,
    size: "md",
    emphasis: "outline",
    tone: "neutral",
    disabled: false,
    ariaLabel: "Document actions",
  },
} satisfies Meta<typeof ButtonGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <ButtonGroup {...args}>
      <Button>Left</Button>
      <Button>Center</Button>
      <Button>Right</Button>
    </ButtonGroup>
  ),
};

export const AttachedAndSpaced: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Attached Horizontal
        </Text>
        <ButtonGroup ariaLabel="View mode" attached emphasis="outline" tone="neutral">
          <Button>Day</Button>
          <Button>Week</Button>
          <Button>Month</Button>
        </ButtonGroup>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Spaced Horizontal (Solid Brand)
        </Text>
        <ButtonGroup ariaLabel="Primary actions" attached={false} emphasis="solid" tone="brand">
          <Button>Save Draft</Button>
          <Button>Preview</Button>
          <Button>Publish</Button>
        </ButtonGroup>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Vertical Attached
        </Text>
        <ButtonGroup
          ariaLabel="Zoom controls"
          attached
          emphasis="soft"
          orientation="vertical"
          tone="secondary"
        >
          <Button>Zoom In</Button>
          <Button>Reset</Button>
          <Button>Zoom Out</Button>
        </ButtonGroup>
      </Stack>
    </Stack>
  ),
};

export const SizesAndDisabled: Story = {
  render: () => (
    <Stack gap="4">
      <ButtonGroup ariaLabel="Small controls" attached emphasis="outline" size="sm">
        <Button>Bold</Button>
        <Button>Italic</Button>
        <Button>Underline</Button>
      </ButtonGroup>

      <ButtonGroup ariaLabel="Large controls" attached emphasis="soft" size="lg" tone="brand">
        <Button>Approve</Button>
        <Button>Request Changes</Button>
      </ButtonGroup>

      <ButtonGroup ariaLabel="Disabled controls" attached disabled emphasis="outline">
        <Button>Cut</Button>
        <Button>Copy</Button>
        <Button>Paste</Button>
      </ButtonGroup>
    </Stack>
  ),
};

export const RtlDirection: Story = {
  name: "RTL Direction",
  render: () => (
    <VolouxProvider config={{ layout: { direction: "rtl" } }}>
      <div dir="rtl">
        <Stack gap="4">
          <ButtonGroup ariaLabel="خيارات العرض" attached emphasis="outline" tone="brand">
            <Button>يوم</Button>
            <Button>أسبوع</Button>
            <Button>شهر</Button>
          </ButtonGroup>
          <ButtonGroup ariaLabel="إجراءات سريعة" attached={false} emphasis="soft" tone="accent">
            <Button>حفظ</Button>
            <Button>معاينة</Button>
            <Button>نشر</Button>
          </ButtonGroup>
        </Stack>
      </div>
    </VolouxProvider>
  ),
};
