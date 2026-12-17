import { Container, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const MAX_WIDTHS = ["sm", "md", "lg", "xl", "xxl", "full"] as const;
const SPACING_TOKENS = ["1", "2", "3", "4", "5", "6"] as const;

const meta = {
  title: "Components/Layout/Container",
  component: Container,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Centers and constrains page content to a responsive max-width breakpoint with token-driven horizontal padding and optional safe-area insets.",
      },
    },
  },
  argTypes: {
    maxWidth: {
      control: "select",
      options: MAX_WIDTHS,
      description: "Maximum inline width breakpoint for the container.",
      table: { category: "Appearance" },
    },
    padding: {
      control: "select",
      options: SPACING_TOKENS,
      description: "Semantic spacing token applied as horizontal padding.",
      table: { category: "Appearance" },
    },
    centered: {
      control: "boolean",
      description: "Centers the container horizontally within its parent when enabled.",
      table: { category: "Appearance" },
    },
    safeArea: {
      control: "boolean",
      description: "Applies platform safe-area inset padding on notched devices.",
      table: { category: "Behavior" },
    },
    children: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    maxWidth: "md",
    padding: "5",
    centered: true,
    safeArea: false,
    children: (
      <Surface tier="raised" radius="lg" padding="5">
        <Text size="sm">
          Content constrained to the container max-width with consistent horizontal padding.
        </Text>
      </Surface>
    ),
  },
} satisfies Meta<typeof Container>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const MaxWidthScale: Story = {
  render: () => (
    <Stack gap="3">
      {MAX_WIDTHS.map((maxWidth) => (
        <Surface key={maxWidth} tier="recessed" radius="md" padding="2">
          <Container maxWidth={maxWidth} padding="3">
            <Surface tier="raised" emphasis="soft" tone="brand" radius="sm" padding="3">
              <Text size="xs" weight="semibold">
                maxWidth=&quot;{maxWidth}&quot;
              </Text>
            </Surface>
          </Container>
        </Surface>
      ))}
    </Stack>
  ),
};

export const UncenteredAlignment: Story = {
  render: () => (
    <Surface tier="recessed" radius="md" padding="2">
      <Container maxWidth="sm" centered={false} padding="3">
        <Surface tier="raised" radius="md" padding="4">
          <Text size="sm">Aligned to the inline start edge when centered is false.</Text>
        </Surface>
      </Container>
    </Surface>
  ),
};
