import { Spinner, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const spinnerVariants = ["ring", "dots"] as const;
const spinnerSizes = ["sm", "md", "lg"] as const;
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

const meta = {
  title: "Components/Feedback/Spinner",
  component: Spinner,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Indeterminate activity indicator available in rotating ring and pulsing dots variants with semantic tones and reduced-motion support.",
      },
    },
  },
  argTypes: {
    variant: {
      control: "select",
      options: spinnerVariants,
      description: "Visual animation style (rotating ring or pulsing dots).",
      table: { category: "Appearance" },
    },
    size: {
      control: "select",
      options: spinnerSizes,
      description: "Preset diameter tier or numeric pixel dimension.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied from the active Voloux theme.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible status text announced by screen readers.",
      table: { category: "Accessibility" },
    },
  },
  args: { variant: "ring", size: "md", tone: "brand", ariaLabel: "Loading content" },
} satisfies Meta<typeof Spinner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const VariantsAndSizes: Story = {
  render: () => (
    <Stack gap="5">
      {spinnerVariants.map((variant) => (
        <Stack gap="2" key={variant}>
          <Text size="sm" weight="medium">
            Variant: {variant}
          </Text>
          <Stack align="center" direction="horizontal" gap="5">
            {spinnerSizes.map((size) => (
              <Stack align="center" gap="2" key={size}>
                <Spinner ariaLabel={`Loading ${variant} ${size}`} size={size} variant={variant} />
                <Text size="xs">{size}</Text>
              </Stack>
            ))}
            <Stack align="center" gap="2">
              <Spinner ariaLabel={`Loading ${variant} custom`} size={40} variant={variant} />
              <Text size="xs">40px</Text>
            </Stack>
          </Stack>
        </Stack>
      ))}
    </Stack>
  ),
};

export const SemanticTones: Story = {
  render: () => (
    <Stack direction="horizontal" gap="5" wrap>
      {tones.map((tone) => (
        <Stack align="center" gap="2" key={tone}>
          <Spinner ariaLabel={`Loading ${tone}`} size="md" tone={tone} variant="ring" />
          <Text size="xs">{tone}</Text>
        </Stack>
      ))}
    </Stack>
  ),
};
