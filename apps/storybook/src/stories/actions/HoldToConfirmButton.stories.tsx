import { useState } from "react";
import { expect, fn, within } from "storybook/test";

import { HoldToConfirmButton, Stack, Text } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common_arg_types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const sizes = ["xs", "sm", "md", "lg", "xl"] as const;
const progressStyles = ["linear", "radial"] as const;

const meta = {
  title: "Components/Actions/HoldToConfirmButton",
  component: HoldToConfirmButton,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Destructive-action safeguard button requiring a sustained pointer or keyboard hold with live linear or radial progress feedback before confirming.",
      },
    },
  },
  argTypes: {
    durationMs: {
      control: "number",
      description: "Required continuous hold duration in milliseconds before confirmation fires.",
      table: { category: "Behavior" },
    },
    progressStyle: {
      control: "inline-radio",
      options: progressStyles,
      description: "Visual progress indicator style displayed during the hold.",
      table: { category: "Appearance" },
    },
    tone: commonArgTypes.tone,
    emphasis: commonArgTypes.emphasis,
    size: {
      control: "select",
      options: sizes,
      description: "Control sizing tier scaled by active density.",
      table: { category: "Appearance" },
    },
    disabled: commonArgTypes.disabled,
    confirmedLabel: {
      control: "text",
      description: "Label announced and displayed once the hold completes.",
      table: { category: "Content" },
    },
    children: {
      control: "text",
      description: "Resting label prompting the user to press and hold.",
      table: { category: "Content" },
    },
    onConfirm: {
      action: "confirmed",
      description: "Callback fired when the hold reaches 100% completion.",
      table: { category: "Events" },
    },
    onCancel: {
      action: "cancelled",
      description: "Callback fired when the user releases before completion.",
      table: { category: "Events" },
    },
    onProgressChange: {
      action: "progressChanged",
      description: "Callback emitting normalized hold progress values between 0 and 1.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    children: "Hold to Delete Workspace",
    confirmedLabel: "Workspace Deleted",
    durationMs: 1200,
    progressStyle: "linear",
    tone: "danger",
    emphasis: "solid",
    size: "md",
    disabled: false,
    onConfirm: fn(),
  },
} satisfies Meta<typeof HoldToConfirmButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole("button", { name: /Hold to Delete Workspace/i });
    await expect(button).toBeVisible();
    await expect(button).toBeEnabled();
  },
};

export const ProgressStylesAndFeedback: Story = {
  render: function ProgressStylesAndFeedbackRender() {
    const [status, setStatus] = useState("Press and hold either button to confirm.");
    const [progress, setProgress] = useState(0);

    return (
      <Stack gap="4">
        <Stack direction="horizontal" gap="3" wrap>
          <HoldToConfirmButton
            confirmedLabel="Deleted"
            durationMs={1200}
            emphasis="solid"
            onCancel={() => {
              setStatus("Cancelled before completion.");
              setProgress(0);
            }}
            onConfirm={() => {
              setStatus("Confirmed linear hold action.");
              setProgress(100);
            }}
            onProgressChange={(value) => {
              setProgress(Math.round(value * 100));
            }}
            progressStyle="linear"
            tone="danger"
          >
            Hold to Delete (Linear)
          </HoldToConfirmButton>

          <HoldToConfirmButton
            confirmedLabel="Purged"
            durationMs={1200}
            emphasis="soft"
            onCancel={() => {
              setStatus("Cancelled radial hold action.");
              setProgress(0);
            }}
            onConfirm={() => {
              setStatus("Confirmed radial hold action.");
              setProgress(100);
            }}
            onProgressChange={(value) => {
              setProgress(Math.round(value * 100));
            }}
            progressStyle="radial"
            tone="warning"
          >
            Hold to Purge Cache (Radial)
          </HoldToConfirmButton>
        </Stack>

        <Text size="sm">
          {status} ({progress}%)
        </Text>
      </Stack>
    );
  },
};

export const SizesAndDisabled: Story = {
  render: () => (
    <Stack align="center" direction="horizontal" gap="3" wrap>
      <HoldToConfirmButton durationMs={1000} onConfirm={fn()} size="sm" tone="danger">
        Small Hold
      </HoldToConfirmButton>
      <HoldToConfirmButton durationMs={1000} onConfirm={fn()} size="lg" tone="brand">
        Large Hold
      </HoldToConfirmButton>
      <HoldToConfirmButton disabled onConfirm={fn()} tone="danger">
        Disabled Hold
      </HoldToConfirmButton>
    </Stack>
  ),
};
