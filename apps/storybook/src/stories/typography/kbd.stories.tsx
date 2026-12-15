import { Kbd, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const PLATFORMS = ["auto", "mac", "ios", "windows", "linux", "android"] as const;

const SIZES = ["xs", "sm", "md"] as const;

const meta = {
  title: "Components/Typography/Kbd",
  component: Kbd,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Keycap shortcut indicator that adapts modifier glyphs per operating system platform and supports pressed visual feedback and custom sequence separators.",
      },
    },
  },
  argTypes: {
    platform: {
      control: "select",
      options: PLATFORMS,
      description: "Target OS platform used to format abstract modifier tokens such as `mod`.",
      table: { category: "Behavior" },
    },
    size: {
      control: "radio",
      options: SIZES,
      description: "Keycap sizing tier.",
      table: { category: "Appearance" },
    },
    pressed: {
      control: "boolean",
      description: "Renders the depressed keycap state for live shortcut feedback.",
      table: { category: "State" },
    },
    separator: {
      control: "text",
      description: "Optional text or symbol inserted between sequential keys.",
      table: { category: "Content" },
    },
    style: { table: { disable: true } },
  },
  args: { keys: ["mod", "K"], platform: "mac", size: "sm", pressed: false },
} satisfies Meta<typeof Kbd>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const PlatformAdapters: Story = {
  render: () => (
    <Surface tier="raised" radius="lg" padding="4">
      <Stack gap="3">
        {(["mac", "windows", "linux"] as const).map((platform) => (
          <Stack key={platform} direction="horizontal" align="center" justify="between">
            <Text size="sm" muted>
              Platform: {platform}
            </Text>
            <Kbd keys={["mod", "shift", "P"]} platform={platform} />
          </Stack>
        ))}
      </Stack>
    </Surface>
  ),
};

export const SizesAndPressedState: Story = {
  render: () => (
    <Stack gap="4">
      <Stack direction="horizontal" gap="4" align="center">
        {SIZES.map((size) => (
          <Kbd key={size} keys={["mod", "S"]} platform="mac" size={size} />
        ))}
      </Stack>
      <Stack direction="horizontal" gap="3" align="center">
        <Text size="sm" muted>
          Pressed state:
        </Text>
        <Kbd keys={["mod", "Enter"]} platform="mac" pressed />
      </Stack>
      <Stack direction="horizontal" gap="3" align="center">
        <Text size="sm" muted>
          Custom separator:
        </Text>
        <Kbd keys={["G", "D"]} separator="then" />
      </Stack>
    </Stack>
  ),
};
