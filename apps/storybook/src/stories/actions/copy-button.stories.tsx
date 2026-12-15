import { useState } from "react";
import { expect, within } from "storybook/test";

import { CopyButton, Stack, Text } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common-arg-types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const emphases = ["solid", "soft", "outline", "ghost", "glass"] as const;
const sizes = ["xs", "sm", "md", "lg", "xl"] as const;

const meta = {
  title: "Components/Actions/CopyButton",
  component: CopyButton,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Action button that copies static or lazily computed strings to the clipboard and displays transient confirmation or error feedback.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Static string or resolver function copied to the clipboard.",
      table: { category: "Content" },
    },
    cooldownMs: {
      control: "number",
      description: "Duration in milliseconds before resetting from copied feedback back to idle.",
      table: { category: "Behavior" },
    },
    label: {
      control: "text",
      description: "Resting button label before copying.",
      table: { category: "Content" },
    },
    copiedLabel: {
      control: "text",
      description: "Confirmation label shown immediately after a successful copy.",
      table: { category: "Content" },
    },
    errorLabel: {
      control: "text",
      description: "Fallback label displayed if clipboard access fails.",
      table: { category: "Content" },
    },
    size: {
      control: "select",
      options: sizes,
      description: "Control sizing tier scaled by active density.",
      table: { category: "Appearance" },
    },
    emphasis: commonArgTypes.emphasis,
    tone: commonArgTypes.tone,
    disabled: commonArgTypes.disabled,
    onCopy: {
      action: "copied",
      description: "Callback invoked with the copied string on success.",
      table: { category: "Events" },
    },
    onError: {
      action: "copyError",
      description: "Callback invoked when clipboard writing fails.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    value: "pnpm add @voloux/ui",
    cooldownMs: 2000,
    label: "Copy command",
    copiedLabel: "Copied",
    errorLabel: "Copy failed",
    size: "md",
    emphasis: "outline",
    tone: "neutral",
    disabled: false,
  },
} satisfies Meta<typeof CopyButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole("button", { name: "Copy command" });
    await expect(button).toBeVisible();
    await expect(button).toBeEnabled();
  },
};

export const DynamicValueAndCallback: Story = {
  render: function DynamicValueAndCallbackRender() {
    const [copiedText, setCopiedText] = useState("Nothing copied yet");

    return (
      <Stack gap="3">
        <Stack align="center" direction="horizontal" gap="3" wrap>
          <CopyButton
            copiedLabel="Token Copied"
            emphasis="soft"
            label="Copy API Token"
            onCopy={(copied) => {
              setCopiedText(`Copied: ${copied}`);
            }}
            tone="brand"
            value={() => `vlx_live_${Date.now()}`}
          />
          <CopyButton disabled emphasis="outline" label="Disabled Copy" value="unavailable" />
        </Stack>
        <Text size="sm">{copiedText}</Text>
      </Stack>
    );
  },
};

export const SizesAndEmphases: Story = {
  render: () => (
    <Stack gap="4">
      <Stack align="center" direction="horizontal" gap="3" wrap>
        {sizes.map((size) => (
          <CopyButton
            emphasis="outline"
            key={size}
            label={`Copy ${size}`}
            size={size}
            value={`voloux-${size}`}
          />
        ))}
      </Stack>

      <Stack align="center" direction="horizontal" gap="3" wrap>
        {emphases.map((emphasis) => (
          <CopyButton
            emphasis={emphasis}
            key={emphasis}
            label={emphasis}
            tone="brand"
            value={`emphasis-${emphasis}`}
          />
        ))}
      </Stack>
    </Stack>
  ),
};
