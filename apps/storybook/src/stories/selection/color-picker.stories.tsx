import { useState } from "react";

import { ColorPicker, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const brandSwatches: readonly string[] = [
  "#2563EB",
  "#4F46E5",
  "#059669",
  "#D97706",
  "#DC2626",
  "#0891B2",
  "#7C3AED",
  "#18181B",
];

const meta = {
  title: "Components/Selection/ColorPicker",
  component: ColorPicker,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "OKLCH-backed color picker with 2D chroma/lightness plane, hue slider, optional alpha channel (8-digit hex), one-click Copy Hex button, curated swatches, and WCAG contrast checking.",
      },
    },
  },
  argTypes: {
    value: {
      control: "color",
      description: "Controlled hex color string (6-digit or 8-digit when showAlpha is enabled).",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "color",
      description: "Initial uncontrolled hex color string.",
      table: { category: "Content" },
    },
    swatches: {
      control: "object",
      description: "Preset hex color swatches rendered below the picker.",
      table: { category: "Content" },
    },
    contrastBackground: {
      control: "color",
      description:
        "Reference background hex color used to compute live WCAG AA/AAA contrast ratios.",
      table: { category: "Accessibility" },
    },
    showAlpha: {
      control: "boolean",
      description:
        "Enables the alpha transparency slider, checkerboard preview, and 8-digit hex editing.",
      table: { category: "Behavior" },
    },
    disabled: {
      control: "boolean",
      description: "Disables all color controls, sliders, hex input, and copy button.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the color picker region.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the updated hex string whenever the color changes.",
      table: { category: "Events" },
    },
  },
  args: {
    defaultValue: "#2563EB",
    swatches: brandSwatches,
    contrastBackground: "#FFFFFF",
    showAlpha: false,
    disabled: false,
    ariaLabel: "Brand accent color",
  },
} satisfies Meta<typeof ColorPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function ControlledColorPickerDemo() {
  const [hex, setHex] = useState("#4F46E5");

  return (
    <Stack gap="3">
      <ColorPicker
        ariaLabel="Controlled theme primary color"
        contrastBackground="#FFFFFF"
        onChange={setHex}
        swatches={brandSwatches}
        value={hex}
      />
      <Text size="sm">Selected hex: {hex}</Text>
    </Stack>
  );
}

export const ControlledWithContrastCheck: Story = { render: () => <ControlledColorPickerDemo /> };

export const DarkSurfaceContrast: Story = {
  args: {
    defaultValue: "#38BDF8",
    contrastBackground: "#0F172A",
    swatches: ["#38BDF8", "#34D399", "#FBBF24", "#F87171", "#A78BFA", "#F8FAFC"],
    ariaLabel: "Dark mode accent color",
  },
};

export const DisabledState: Story = { args: { disabled: true, defaultValue: "#059669" } };

function AlphaAndCopyHexDemo() {
  const [hex, setHex] = useState("#2563EBCC");

  return (
    <Stack gap="3">
      <ColorPicker
        ariaLabel="Translucent overlay tint"
        contrastBackground="#0F172A"
        onChange={setHex}
        showAlpha
        swatches={["#2563EBCC", "#7C3AED99", "#059669E6", "#F59E0B80", "#EF4444BF"]}
        value={hex}
      />
      <Text size="sm">
        8-digit RGBA hex: {hex} — adjust the alpha slider or click Copy to copy the current hex
        value.
      </Text>
    </Stack>
  );
}

export const AlphaChannelAndCopyHex: Story = { render: () => <AlphaAndCopyHexDemo /> };
