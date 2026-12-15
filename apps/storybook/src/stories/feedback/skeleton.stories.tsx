import { useState } from "react";

import { Button, Skeleton, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const skeletonVariants = ["text", "circle", "rect"] as const;

const meta = {
  title: "Components/Feedback/Skeleton",
  component: Skeleton,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Animated content placeholder supporting multi-line text, circular avatars, rectangular media blocks, and loaded content transitions.",
      },
    },
  },
  argTypes: {
    variant: {
      control: "select",
      options: skeletonVariants,
      description: "Geometric shape preset (text lines, circle, or rectangle).",
      table: { category: "Appearance" },
    },
    lines: {
      control: { type: "number", min: 1, max: 8 },
      description: "Number of shimmer text lines rendered when variant is text.",
      table: { category: "Content" },
    },
    width: {
      control: "text",
      description: "CSS width or pixel dimension of the placeholder.",
      table: { category: "Appearance" },
    },
    height: {
      control: "text",
      description: "CSS height or pixel dimension of the placeholder.",
      table: { category: "Appearance" },
    },
    loaded: {
      control: "boolean",
      description: "Reveals wrapped children in place of the skeleton shimmer when true.",
      table: { category: "State" },
    },
    ariaHidden: {
      control: "boolean",
      description: "Hides decorative skeleton placeholders from assistive technologies.",
      table: { category: "Accessibility" },
    },
  },
  args: { variant: "text", lines: 3, width: "100%", loaded: false, ariaHidden: true },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Text Lines
        </Text>
        <Skeleton lines={3} variant="text" width="100%" />
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Circle (Avatar Placeholder)
        </Text>
        <Stack direction="horizontal" gap="3">
          <Skeleton height={32} variant="circle" width={32} />
          <Skeleton height={48} variant="circle" width={48} />
          <Skeleton height={64} variant="circle" width={64} />
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Rectangle (Media Placeholder)
        </Text>
        <Skeleton height={140} variant="rect" width={280} />
      </Stack>
    </Stack>
  ),
};

export const CardComposition: Story = {
  render: () => (
    <Surface padding="4" tier="raised">
      <Stack gap="4">
        <Stack align="center" direction="horizontal" gap="3">
          <Skeleton height={44} variant="circle" width={44} />
          <Stack gap="2" style={{ flex: 1 }}>
            <Skeleton lines={1} variant="text" width="45%" />
            <Skeleton lines={1} variant="text" width="30%" />
          </Stack>
        </Stack>
        <Skeleton height={160} variant="rect" width="100%" />
        <Skeleton lines={3} variant="text" width="100%" />
      </Stack>
    </Surface>
  ),
};

function LoadedTransitionDemo() {
  const [loaded, setLoaded] = useState(false);

  return (
    <Stack gap="4">
      <Button
        emphasis="outline"
        onPress={() => {
          setLoaded((prev) => !prev);
        }}
        size="sm"
      >
        {loaded ? "Show Skeleton" : "Simulate Loaded"}
      </Button>
      <Skeleton lines={2} loaded={loaded} variant="text" width="100%">
        <Surface padding="4" tier="raised">
          <Stack gap="1">
            <Text weight="semibold">Quarterly Revenue Summary</Text>
            <Text size="sm">
              Net recurring revenue grew 18% quarter over quarter across all regions.
            </Text>
          </Stack>
        </Surface>
      </Skeleton>
    </Stack>
  );
}

export const LoadedToggle: Story = { render: () => <LoadedTransitionDemo /> };
