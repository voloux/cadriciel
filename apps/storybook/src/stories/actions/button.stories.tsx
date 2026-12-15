import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { StructuralIcon } from "@voloux/primitives";
import { useColorScheme } from "@voloux/surface";
import { Button, Stack, Text, VolouxProvider } from "@voloux/ui";

import { ambientMeshBackground } from "../../constants/ambient-mesh-background.js";
import { commonArgTypes } from "../../constants/common-arg-types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

const emphases = ["solid", "soft", "outline", "ghost", "glass"] as const;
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
const sizes = ["xs", "sm", "md", "lg", "xl"] as const;

const meta = {
  title: "Components/Actions/Button",
  component: Button,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Primary interactive action trigger supporting five emphasis tiers, eight semantic tones, icon slots, cursor-origin press ripples, magnetic pointer pull, diagonal hover sheen, loading/success pop-and-burst states, and keyboard accessibility.",
      },
    },
  },
  argTypes: {
    emphasis: commonArgTypes.emphasis,
    tone: commonArgTypes.tone,
    size: {
      control: "select",
      options: sizes,
      description: "Control sizing tier scaled by active density.",
      table: { category: "Appearance" },
    },
    fullWidth: {
      control: "boolean",
      description: "Stretches the button to fill the full inline width of its container.",
      table: { category: "Appearance" },
    },
    loading: {
      control: "boolean",
      description: "Replaces leading content with a spinner and suppresses duplicate presses.",
      table: { category: "State" },
    },
    success: {
      control: "boolean",
      description: "Displays transient confirmation feedback styling.",
      table: { category: "State" },
    },
    disabled: commonArgTypes.disabled,
    focusableWhenDisabled: {
      control: "boolean",
      description: "Keeps the disabled button reachable via keyboard focus for discoverability.",
      table: { category: "Accessibility" },
    },
    type: {
      control: "select",
      options: ["button", "submit", "reset"],
      description: "Native HTML button type attribute.",
      table: { category: "Behavior" },
    },
    children: {
      control: "text",
      description: "Visible button label content.",
      table: { category: "Content" },
    },
    onPress: {
      action: "pressed",
      description: "Callback fired on pointer click or keyboard activation.",
      table: { category: "Events" },
    },
    leadingIcon: { table: { disable: true } },
    trailingIcon: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    children: "Save Changes",
    emphasis: "solid",
    tone: "brand",
    size: "md",
    fullWidth: false,
    loading: false,
    success: false,
    disabled: false,
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole("button", { name: "Save Changes" });
    await expect(button).toBeEnabled();
    await userEvent.click(button);
    await userEvent.keyboard("{Enter}");
    await expect(button).toHaveFocus();
  },
};

export const EmphasisAndTones: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Emphasis Variants
        </Text>
        <Stack direction="horizontal" gap="3" wrap>
          {emphases.map((emphasis) => (
            <Button emphasis={emphasis} key={emphasis} tone="brand">
              {emphasis}
            </Button>
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Semantic Tones (Solid)
        </Text>
        <Stack direction="horizontal" gap="3" wrap>
          {tones.map((tone) => (
            <Button emphasis="solid" key={tone} tone={tone}>
              {tone}
            </Button>
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Semantic Tones (Soft)
        </Text>
        <Stack direction="horizontal" gap="3" wrap>
          {tones.map((tone) => (
            <Button emphasis="soft" key={tone} tone={tone}>
              {tone}
            </Button>
          ))}
        </Stack>
      </Stack>
    </Stack>
  ),
};

export const SizesAndIcons: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Size Scale
        </Text>
        <Stack align="center" direction="horizontal" gap="3" wrap>
          {sizes.map((size) => (
            <Button key={size} size={size}>
              Size {size}
            </Button>
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Leading, Trailing, and Full Width
        </Text>
        <Stack direction="horizontal" gap="3" wrap>
          <Button leadingIcon={<StructuralIcon name="plus" size={16} />}>New Project</Button>
          <Button
            emphasis="outline"
            trailingIcon={<StructuralIcon name="chevron-right" size={16} />}
          >
            Continue
          </Button>
          <Button
            emphasis="soft"
            leadingIcon={<StructuralIcon name="star" size={16} />}
            trailingIcon={<StructuralIcon name="chevron-down" size={16} />}
          >
            Quick Actions
          </Button>
        </Stack>
        <Button fullWidth>Full Width Primary Action</Button>
      </Stack>
    </Stack>
  ),
};

export const StatesAndInteractiveFlow: Story = {
  render: function StatesAndInteractiveFlowRender() {
    const [phase, setPhase] = useState<"idle" | "loading" | "success">("idle");

    const handleSubmit = (): void => {
      if (phase !== "idle") {
        return;
      }
      setPhase("loading");
      setTimeout(() => {
        setPhase("success");
        setTimeout(() => {
          setPhase("idle");
        }, 1200);
      }, 900);
    };

    return (
      <Stack gap="4">
        <Stack direction="horizontal" gap="3" wrap>
          <Button loading>Loading</Button>
          <Button success tone="success">
            Saved
          </Button>
          <Button disabled>Disabled</Button>
          <Button disabled focusableWhenDisabled>
            Focusable Disabled
          </Button>
        </Stack>

        <Stack align="center" direction="horizontal" gap="3">
          <Button
            loading={phase === "loading"}
            onPress={handleSubmit}
            success={phase === "success"}
            tone={phase === "success" ? "success" : "brand"}
          >
            {phase === "success" ? "Published" : "Publish Release"}
          </Button>
          <Text size="sm">Current state: {phase}</Text>
        </Stack>
      </Stack>
    );
  },
};

function LiquidGlassOnMeshDemo(): ReactElement {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";

  return (
    <VolouxProvider config={{ preset: "liquid-glass" }}>
      <div
        style={{
          padding: 32,
          borderRadius: 20,
          backgroundImage: isDark ? ambientMeshBackground.dark : ambientMeshBackground.light,
        }}
      >
        <Stack direction="horizontal" gap="3" wrap>
          <Button emphasis="glass" tone="neutral">
            Glass Neutral
          </Button>
          <Button emphasis="glass" tone="brand">
            Glass Brand
          </Button>
          <Button emphasis="glass" tone="accent">
            Glass Accent
          </Button>
          <Button emphasis="glass" tone="success">
            Glass Success
          </Button>
        </Stack>
      </div>
    </VolouxProvider>
  );
}

export const LiquidGlassOnMesh: Story = { render: () => <LiquidGlassOnMeshDemo /> };

export const HighContrast: Story = {
  render: () => (
    <VolouxProvider config={{ color: { contrast: "apca-strict" } }}>
      <Stack gap="4">
        <Text size="sm" weight="medium">
          APCA Strict High Contrast
        </Text>
        <Stack direction="horizontal" gap="3" wrap>
          {tones.map((tone) => (
            <Button emphasis="solid" key={tone} tone={tone}>
              {tone}
            </Button>
          ))}
        </Stack>
        <Stack direction="horizontal" gap="3" wrap>
          {emphases.map((emphasis) => (
            <Button emphasis={emphasis} key={emphasis} tone="brand">
              {emphasis}
            </Button>
          ))}
        </Stack>
      </Stack>
    </VolouxProvider>
  ),
};
