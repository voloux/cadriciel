import { useState } from "react";

import { FormField, SignaturePad, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Forms/SignaturePad",
  component: SignaturePad,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Velocity-sensitive freehand signature capture pad supporting mouse, touch, and stylus input with undo, clear, baseline guide, and SVG path export.",
      },
    },
  },
  argTypes: {
    width: {
      control: "number",
      description: "Canvas width in CSS pixels.",
      table: { category: "Appearance" },
    },
    height: {
      control: "number",
      description: "Canvas height in CSS pixels.",
      table: { category: "Appearance" },
    },
    minStrokeWidth: {
      control: "number",
      description: "Minimum ink stroke width for fast pen strokes.",
      table: { category: "Appearance" },
    },
    maxStrokeWidth: {
      control: "number",
      description: "Maximum ink stroke width for slow pen strokes.",
      table: { category: "Appearance" },
    },
    strokeColor: {
      control: "color",
      description: "CSS color value used to render signature ink strokes.",
      table: { category: "Appearance" },
    },
    showBaseline: {
      control: "boolean",
      description: "Renders a horizontal signature guide baseline inside the pad.",
      table: { category: "Appearance" },
    },
    disabled: {
      control: "boolean",
      description: "Prevents drawing and disables pad action buttons.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the signature pad canvas.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the updated array of recorded SVG path strings.",
      table: { category: "Events" },
    },
    onExport: {
      action: "exported",
      description: "Callback fired when the user exports the signature as SVG paths.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    width: 480,
    height: 180,
    minStrokeWidth: 1.5,
    maxStrokeWidth: 4,
    showBaseline: true,
    disabled: false,
    ariaLabel: "Authorized signature pad",
    style: { width: "100%", maxWidth: 480 },
  },
} satisfies Meta<typeof SignaturePad>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CustomInkAndGeometry: Story = {
  render: () => (
    <Stack gap="5">
      <FormField label="Fountain Pen Ink (Blue, Thick Variable Stroke)">
        <SignaturePad
          width={440}
          height={160}
          minStrokeWidth={2}
          maxStrokeWidth={6}
          strokeColor="#1d4ed8"
          showBaseline
          style={{ width: "100%", maxWidth: 440 }}
        />
      </FormField>
      <FormField label="Compact Initials Box (No Baseline)">
        <SignaturePad
          width={240}
          height={110}
          minStrokeWidth={1}
          maxStrokeWidth={3}
          showBaseline={false}
          style={{ width: "100%", maxWidth: 240 }}
        />
      </FormField>
    </Stack>
  ),
};

export const DisabledState: Story = {
  args: {
    width: 440,
    height: 150,
    disabled: true,
    showBaseline: true,
    style: { width: "100%", maxWidth: 440 },
  },
};

export const ValidationAndErrorStates: Story = {
  render: () => (
    <Stack gap="5">
      <FormField
        label="Required Signature"
        error="A handwritten signature is required before submitting the agreement."
        required
      >
        <SignaturePad
          width={440}
          height={150}
          showBaseline
          ariaLabel="Required agreement signature"
          style={{ width: "100%", maxWidth: 440 }}
        />
      </FormField>
      <FormField
        label="Incomplete Initials"
        error="Draw at least one stroke inside the box to confirm acknowledgement."
        required
      >
        <SignaturePad
          width={280}
          height={110}
          showBaseline={false}
          ariaLabel="Required initials signature"
          style={{ width: "100%", maxWidth: 280 }}
        />
      </FormField>
    </Stack>
  ),
};

function ControlledSignatureExample() {
  const [strokeCount, setStrokeCount] = useState(0);
  const [exportedCount, setExportedCount] = useState<number | null>(null);

  return (
    <Stack gap="3">
      <FormField
        label="Contract Acceptance Signature"
        hint="Draw with mouse, touch, or stylus. Use the pad controls to undo, clear, or export."
        required
      >
        <SignaturePad
          width={480}
          height={180}
          style={{ width: "100%", maxWidth: 480 }}
          onChange={(paths) => {
            setStrokeCount(paths.length);
          }}
          onExport={(svgPaths) => {
            setExportedCount(svgPaths.length);
          }}
        />
      </FormField>
      <Text>
        Recorded strokes: {strokeCount}
        {exportedCount !== null ? ` | Last exported SVG paths: ${exportedCount}` : ""}
      </Text>
    </Stack>
  );
}

export const InteractiveExportCapture: Story = { render: () => <ControlledSignatureExample /> };
