import { Badge, Divider, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const SPACING_TOKENS = ["1", "2", "3", "4", "5", "6"] as const;

const meta = {
  title: "Components/Layout/Stack",
  component: Stack,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "One-dimensional flex layout primitive for arranging elements vertically or horizontally with semantic spacing tokens, alignment controls, wrapping, and optional dividers.",
      },
    },
  },
  argTypes: {
    direction: {
      control: "radio",
      options: ["vertical", "horizontal"],
      description: "Primary layout axis along which children are stacked.",
      table: { category: "Appearance" },
    },
    gap: {
      control: "select",
      options: SPACING_TOKENS,
      description: "Semantic spacing token applied between adjacent children.",
      table: { category: "Appearance" },
    },
    align: {
      control: "select",
      options: ["start", "center", "end", "stretch", "baseline"],
      description: "Cross-axis alignment for child elements.",
      table: { category: "Appearance" },
    },
    justify: {
      control: "select",
      options: ["start", "center", "end", "between", "around", "evenly"],
      description: "Main-axis distribution for child elements.",
      table: { category: "Appearance" },
    },
    wrap: {
      control: "boolean",
      description: "Allows children to wrap onto multiple lines when overflowing.",
      table: { category: "Behavior" },
    },
    reverse: {
      control: "boolean",
      description: "Reverses visual rendering order along the main axis.",
      table: { category: "Behavior" },
    },
    dir: {
      control: "radio",
      options: ["ltr", "rtl", "auto"],
      description: "Explicit writing direction override for horizontal stacks.",
      table: { category: "Accessibility" },
    },
    children: { table: { disable: true } },
    divider: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    direction: "vertical",
    gap: "3",
    align: "stretch",
    justify: "start",
    wrap: false,
    reverse: false,
    children: (
      <>
        <Surface tier="raised" radius="md" padding="3">
          <Text size="sm" weight="medium">
            Workspace billing &amp; quotas
          </Text>
        </Surface>
        <Surface tier="raised" radius="md" padding="3">
          <Text size="sm" weight="medium">
            Deployment environments
          </Text>
        </Surface>
        <Surface tier="raised" radius="md" padding="3">
          <Text size="sm" weight="medium">
            Audit logs &amp; retention
          </Text>
        </Surface>
      </>
    ),
  },
} satisfies Meta<typeof Stack>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const HorizontalAlignment: Story = {
  render: () => (
    <Stack gap="4">
      {(["start", "center", "end", "between"] as const).map((justify) => (
        <Surface key={justify} tier="recessed" radius="md" padding="3">
          <Stack gap="2">
            <Text size="xs" muted>
              justify=&quot;{justify}&quot;
            </Text>
            <Stack direction="horizontal" gap="3" justify={justify} align="center">
              <Badge tone="brand">Production</Badge>
              <Badge tone="secondary">Staging</Badge>
              <Badge tone="info">Preview</Badge>
            </Stack>
          </Stack>
        </Surface>
      ))}
    </Stack>
  ),
};

export const WithDividers: Story = {
  render: () => (
    <Surface tier="raised" radius="lg" padding="4">
      <Stack gap="3" divider={<Divider />}>
        <Text size="sm">Account profile</Text>
        <Text size="sm">Notification preferences</Text>
        <Text size="sm">Security and sessions</Text>
      </Stack>
    </Surface>
  ),
};

export const WrappingChips: Story = {
  render: () => (
    <Surface tier="recessed" radius="lg" padding="4" style={{ maxWidth: 360 }}>
      <Stack direction="horizontal" gap="2" wrap>
        {[
          "Design Systems",
          "Tokens",
          "Accessibility",
          "Typography",
          "Motion",
          "Layout",
          "Surface Physics",
          "Cross-platform",
        ].map((tag) => (
          <Badge key={tag} tone="neutral">
            {tag}
          </Badge>
        ))}
      </Stack>
    </Surface>
  ),
};
