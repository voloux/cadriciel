import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Stack, Text, ToggleButton } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common_arg_types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const sizes = ["xs", "sm", "md", "lg", "xl"] as const;

const meta = {
  title: "Components/Actions/ToggleButton",
  component: ToggleButton,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Stateful two-position button that toggles an `aria-pressed` boolean state for toolbars, filters, and persistent mode controls.",
      },
    },
  },
  argTypes: {
    pressed: {
      control: "boolean",
      description: "Controlled pressed state of the toggle button.",
      table: { category: "State" },
    },
    defaultPressed: {
      control: "boolean",
      description: "Initial pressed state for uncontrolled usage.",
      table: { category: "State" },
    },
    emphasis: commonArgTypes.emphasis,
    tone: commonArgTypes.tone,
    size: {
      control: "select",
      options: sizes,
      description: "Control sizing tier scaled by active density.",
      table: { category: "Appearance" },
    },
    disabled: commonArgTypes.disabled,
    children: {
      control: "text",
      description: "Visible toggle button label content.",
      table: { category: "Content" },
    },
    onPressedChange: {
      action: "pressedChanged",
      description: "Callback invoked with the next boolean pressed state.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    children: "Pin to Sidebar",
    defaultPressed: false,
    emphasis: "soft",
    tone: "brand",
    size: "md",
    disabled: false,
  },
} satisfies Meta<typeof ToggleButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole("button", { name: "Pin to Sidebar" });
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "false");
  },
};

export const FormattingToolbar: Story = {
  render: function FormattingToolbarRender() {
    const [bold, setBold] = useState(true);
    const [italic, setItalic] = useState(false);
    const [underline, setUnderline] = useState(false);
    const [code, setCode] = useState(false);

    const activeFormats = [
      bold ? "Bold" : undefined,
      italic ? "Italic" : undefined,
      underline ? "Underline" : undefined,
      code ? "Code" : undefined,
    ].filter((item): item is string => item !== undefined);

    return (
      <Stack gap="3">
        <Stack direction="horizontal" gap="2" wrap>
          <ToggleButton emphasis="outline" onPressedChange={setBold} pressed={bold} size="sm">
            Bold
          </ToggleButton>
          <ToggleButton emphasis="outline" onPressedChange={setItalic} pressed={italic} size="sm">
            Italic
          </ToggleButton>
          <ToggleButton
            emphasis="outline"
            onPressedChange={setUnderline}
            pressed={underline}
            size="sm"
          >
            Underline
          </ToggleButton>
          <ToggleButton emphasis="outline" onPressedChange={setCode} pressed={code} size="sm">
            Code
          </ToggleButton>
        </Stack>
        <Text size="sm">
          Active formats: {activeFormats.length > 0 ? activeFormats.join(", ") : "None"}
        </Text>
      </Stack>
    );
  },
};

export const TonesSizesAndDisabled: Story = {
  render: () => (
    <Stack gap="4">
      <Stack align="center" direction="horizontal" gap="3" wrap>
        {sizes.map((size) => (
          <ToggleButton defaultPressed key={size} size={size}>
            Size {size}
          </ToggleButton>
        ))}
      </Stack>

      <Stack direction="horizontal" gap="3" wrap>
        <ToggleButton defaultPressed tone="brand">
          Brand
        </ToggleButton>
        <ToggleButton defaultPressed tone="accent">
          Accent
        </ToggleButton>
        <ToggleButton defaultPressed tone="success">
          Subscribed
        </ToggleButton>
        <ToggleButton defaultPressed tone="warning">
          Muted
        </ToggleButton>
        <ToggleButton disabled>Disabled Off</ToggleButton>
        <ToggleButton defaultPressed disabled>
          Disabled On
        </ToggleButton>
      </Stack>
    </Stack>
  ),
};
