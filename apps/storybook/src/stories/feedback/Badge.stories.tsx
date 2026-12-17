import { Badge, Button, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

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
const emphases = ["solid", "soft", "outline", "ghost", "glass"] as const;

const meta = {
  title: "Components/Feedback/Badge",
  component: Badge,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Compact status pill, numeric counter, or presence dot that renders standalone or anchored to a wrapped element.",
      },
    },
  },
  argTypes: {
    label: {
      control: "text",
      description: "Text label displayed inside the badge.",
      table: { category: "Content" },
    },
    count: {
      control: { type: "number", min: 0, max: 200 },
      description: "Numeric count rendered instead of label and clamped by max.",
      table: { category: "Content" },
    },
    max: {
      control: { type: "number", min: 1, max: 999 },
      description: "Upper threshold above which counts display as max+ (e.g. 99+).",
      table: { category: "Behavior" },
    },
    showZero: {
      control: "boolean",
      description: "Displays the badge even when count equals zero.",
      table: { category: "Behavior" },
    },
    dot: {
      control: "boolean",
      description: "Renders a compact status dot without text or numbers.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied from the active Voloux theme.",
      table: { category: "Appearance" },
    },
    emphasis: {
      control: "select",
      options: emphases,
      description: "Visual surface prominence level.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label required for dot or icon-only badges.",
      table: { category: "Accessibility" },
    },
  },
  args: { label: "New", tone: "brand", emphasis: "soft", dot: false, showZero: false, max: 99 },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const TonesAndEmphasis: Story = {
  render: () => (
    <Stack gap="4">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Soft Emphasis
        </Text>
        <Stack direction="horizontal" gap="2" wrap>
          {tones.map((tone) => (
            <Badge emphasis="soft" key={tone} label={tone} tone={tone} />
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Solid Emphasis
        </Text>
        <Stack direction="horizontal" gap="2" wrap>
          {tones.map((tone) => (
            <Badge emphasis="solid" key={tone} label={tone} tone={tone} />
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Outline Emphasis
        </Text>
        <Stack direction="horizontal" gap="2" wrap>
          {tones.map((tone) => (
            <Badge emphasis="outline" key={tone} label={tone} tone={tone} />
          ))}
        </Stack>
      </Stack>
    </Stack>
  ),
};

export const NumericCountsAndDot: Story = {
  render: () => (
    <Stack direction="horizontal" gap="4" wrap>
      <Badge count={4} emphasis="solid" tone="brand" />
      <Badge count={28} emphasis="solid" tone="info" />
      <Badge count={142} emphasis="solid" max={99} tone="danger" />
      <Badge count={0} emphasis="soft" showZero tone="neutral" />
      <Badge ariaLabel="Online status" dot tone="success" />
      <Badge ariaLabel="Alert status" dot tone="danger" />
    </Stack>
  ),
};

export const AttachedToElements: Story = {
  render: () => (
    <Stack direction="horizontal" gap="5" wrap>
      <Badge count={3} emphasis="solid" tone="danger">
        <Button emphasis="outline" size="sm">
          Inbox
        </Button>
      </Badge>
      <Badge count={120} emphasis="solid" max={99} tone="brand">
        <Button emphasis="soft" size="sm">
          Updates
        </Button>
      </Badge>
      <Badge ariaLabel="Unread notifications" dot tone="success">
        <Button emphasis="outline" size="sm">
          Activity
        </Button>
      </Badge>
    </Stack>
  ),
};
