import { Divider, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Layout/Divider",
  component: Divider,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Visual and semantic separator for dividing content sections horizontally or vertically, with optional inline labels.",
      },
    },
  },
  argTypes: {
    orientation: {
      control: "radio",
      options: ["horizontal", "vertical"],
      description: "Axis along which the divider line is rendered.",
      table: { category: "Appearance" },
    },
    variant: {
      control: "radio",
      options: ["hairline", "inset", "dashed"],
      description: "Stroke style and inset presentation of the divider.",
      table: { category: "Appearance" },
    },
    label: {
      control: "text",
      description: "Optional centered text label embedded within a horizontal divider.",
      table: { category: "Content" },
    },
    decorative: {
      control: "boolean",
      description: "Hides the divider from assistive technology when purely visual.",
      table: { category: "Accessibility" },
    },
    style: { table: { disable: true } },
  },
  args: { orientation: "horizontal", variant: "hairline", decorative: true },
} satisfies Meta<typeof Divider>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: () => (
    <Surface tier="raised" radius="lg" padding="5">
      <Stack gap="4">
        <Text size="xs" muted>
          Hairline
        </Text>
        <Divider variant="hairline" />
        <Text size="xs" muted>
          Inset
        </Text>
        <Divider variant="inset" />
        <Text size="xs" muted>
          Dashed
        </Text>
        <Divider variant="dashed" />
        <Text size="xs" muted>
          With inline label
        </Text>
        <Divider variant="hairline" label="OR CONTINUE WITH" decorative={false} />
      </Stack>
    </Surface>
  ),
};

export const VerticalInToolbar: Story = {
  render: () => (
    <Surface tier="raised" radius="md" padding="3">
      <Stack direction="horizontal" gap="3" align="center" style={{ height: 28 }}>
        <Text size="sm" weight="medium">
          Overview
        </Text>
        <Divider orientation="vertical" />
        <Text size="sm" weight="medium">
          Metrics
        </Text>
        <Divider orientation="vertical" variant="dashed" />
        <Text size="sm" weight="medium">
          Alerts
        </Text>
      </Stack>
    </Surface>
  ),
};
