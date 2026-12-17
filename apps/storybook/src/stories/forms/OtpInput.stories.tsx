import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Button, FormField, OtpInput, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Forms/OtpInput",
  component: OtpInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Segmented one-time verification code input with automatic focus advance, paste splitting, optional masking, and numeric or alphanumeric modes.",
      },
    },
  },
  argTypes: {
    length: {
      control: { type: "number", min: 4, max: 8 },
      description: "Number of individual character cells rendered.",
      table: { category: "Behavior" },
    },
    value: {
      control: "text",
      description: "Controlled verification code string.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled verification code string.",
      table: { category: "Content" },
    },
    alphanumeric: {
      control: "boolean",
      description: "Permits letters in addition to digits when enabled.",
      table: { category: "Behavior" },
    },
    masked: {
      control: "boolean",
      description: "Obscures entered characters for sensitive security codes.",
      table: { category: "Appearance" },
    },
    disabled: {
      control: "boolean",
      description: "Disables all cells in the code input.",
      table: { category: "State" },
    },
    invalid: {
      control: "boolean",
      description: "Applies validation error styling across all cells.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible group label announced for the verification code.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired whenever any cell value changes.",
      table: { category: "Events" },
    },
    onComplete: {
      action: "completed",
      description: "Callback fired once every cell has been filled.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    length: 6,
    defaultValue: "482",
    alphanumeric: false,
    masked: false,
    disabled: false,
    invalid: false,
    ariaLabel: "One-time verification code",
  },
} satisfies Meta<typeof OtpInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ModesAndLengths: Story = {
  render: () => (
    <Stack gap="5">
      <FormField label="4-Digit Numeric Code">
        <OtpInput length={4} defaultValue="24" />
      </FormField>
      <FormField label="6-Digit Masked Security Code">
        <OtpInput length={6} defaultValue="918273" masked />
      </FormField>
      <FormField label="6-Character Alphanumeric Recovery Code">
        <OtpInput length={6} defaultValue="V7K2" alphanumeric />
      </FormField>
    </Stack>
  ),
};

export const ValidationStates: Story = {
  render: () => (
    <Stack gap="5">
      <FormField
        label="Invalid Code"
        error="That verification code has expired. Request a new code."
      >
        <OtpInput length={6} defaultValue="000000" invalid />
      </FormField>
      <FormField label="Disabled Code Entry" hint="Locked after 5 failed attempts.">
        <OtpInput length={6} defaultValue="123456" disabled />
      </FormField>
    </Stack>
  ),
};

function ControlledOtpExample() {
  const [code, setCode] = useState("");
  const [verifiedCode, setVerifiedCode] = useState<string | null>(null);

  return (
    <Stack gap="4">
      <FormField label="Two-Factor Authentication" hint="Enter or paste a 6-digit code.">
        <OtpInput
          length={6}
          value={code}
          onChange={setCode}
          onComplete={(completed) => {
            setVerifiedCode(completed);
          }}
        />
      </FormField>
      <Stack direction="horizontal" gap="3" align="center">
        <Button
          emphasis="outline"
          onPress={() => {
            setCode("");
            setVerifiedCode(null);
          }}
        >
          Reset
        </Button>
        <Text>
          {verifiedCode !== null
            ? `Completed code: ${verifiedCode}`
            : `Entered ${code.length} of 6 digits`}
        </Text>
      </Stack>
    </Stack>
  );
}

export const ControlledVerification: Story = {
  render: () => <ControlledOtpExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const cell1 = canvas.getByLabelText("Digit 1 of 6");
    const cell2 = canvas.getByLabelText("Digit 2 of 6");
    const cell3 = canvas.getByLabelText("Digit 3 of 6");
    const cell4 = canvas.getByLabelText("Digit 4 of 6");
    const cell5 = canvas.getByLabelText("Digit 5 of 6");
    const cell6 = canvas.getByLabelText("Digit 6 of 6");

    await userEvent.click(cell1);
    await userEvent.type(cell1, "4");
    await userEvent.type(cell2, "8");
    await userEvent.type(cell3, "2");
    await userEvent.type(cell4, "9");
    await userEvent.type(cell5, "1");
    await userEvent.type(cell6, "6");

    await expect(canvas.getByText("Completed code: 482916")).toBeTruthy();
  },
};
