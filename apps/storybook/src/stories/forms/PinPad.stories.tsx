import { useState } from "react";

import { Button, PinPad, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Forms/PinPad",
  component: PinPad,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Touch- and keyboard-accessible numeric PIN entry pad with optional deterministic digit scrambling and biometric unlock action.",
      },
    },
  },
  argTypes: {
    length: {
      control: { type: "number", min: 4, max: 8 },
      description: "Required number of PIN digits.",
      table: { category: "Behavior" },
    },
    value: {
      control: "text",
      description: "Controlled PIN digit string.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled PIN digit string.",
      table: { category: "Content" },
    },
    scrambled: {
      control: "boolean",
      description: "Shuffles keypad digit placement to mitigate shoulder-surfing.",
      table: { category: "Behavior" },
    },
    scrambleSeed: {
      control: "number",
      description: "Deterministic seed controlling scrambled keypad layout.",
      table: { category: "Behavior" },
    },
    showBiometric: {
      control: "boolean",
      description: "Displays a biometric authentication trigger button on the keypad.",
      table: { category: "Appearance" },
    },
    biometricLabel: {
      control: "text",
      description: "Accessible label for the biometric unlock button (e.g. Face ID, Touch ID).",
      table: { category: "Accessibility" },
    },
    disabled: {
      control: "boolean",
      description: "Disables all keypad buttons.",
      table: { category: "State" },
    },
    invalid: {
      control: "boolean",
      description: "Displays invalid PIN visual feedback on the digit indicators.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the PIN pad group.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired as digits are added or deleted.",
      table: { category: "Events" },
    },
    onComplete: {
      action: "completed",
      description: "Callback fired once the required PIN length is reached.",
      table: { category: "Events" },
    },
    onBiometric: {
      action: "biometricTriggered",
      description: "Callback fired when the biometric action button is pressed.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    length: 4,
    scrambled: false,
    showBiometric: true,
    biometricLabel: "Face ID",
    disabled: false,
    invalid: false,
    ariaLabel: "Security PIN pad",
  },
} satisfies Meta<typeof PinPad>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ScrambledKeypad: Story = {
  args: {
    length: 6,
    scrambled: true,
    scrambleSeed: 42,
    showBiometric: true,
    biometricLabel: "Touch ID",
  },
};

export const States: Story = {
  render: () => (
    <Stack direction="horizontal" gap="6" wrap>
      <Stack gap="2">
        <Text>Invalid PIN</Text>
        <PinPad length={4} defaultValue="1234" invalid />
      </Stack>
      <Stack gap="2">
        <Text>Disabled Keypad</Text>
        <PinPad length={4} defaultValue="00" disabled />
      </Stack>
    </Stack>
  ),
};

function ControlledPinPadExample() {
  const [pin, setPin] = useState("");
  const [status, setStatus] = useState("Enter PIN 2580 to unlock.");
  const [isInvalid, setIsInvalid] = useState(false);

  const handleComplete = (completedPin: string) => {
    if (completedPin === "2580") {
      setIsInvalid(false);
      setStatus("Vault unlocked.");
      return;
    }
    setIsInvalid(true);
    setStatus("Incorrect PIN. Try 2580.");
  };

  return (
    <Stack gap="4">
      <PinPad
        length={4}
        value={pin}
        invalid={isInvalid}
        showBiometric
        biometricLabel="Passkey"
        onChange={(nextPin) => {
          setPin(nextPin);
          if (isInvalid) {
            setIsInvalid(false);
          }
        }}
        onComplete={handleComplete}
        onBiometric={() => {
          setIsInvalid(false);
          setStatus("Biometric authentication succeeded.");
        }}
      />
      <Stack direction="horizontal" gap="3" align="center">
        <Button
          emphasis="outline"
          onPress={() => {
            setPin("");
            setIsInvalid(false);
            setStatus("Enter PIN 2580 to unlock.");
          }}
        >
          Clear PIN
        </Button>
        <Text>{status}</Text>
      </Stack>
    </Stack>
  );
}

export const ControlledVaultUnlock: Story = { render: () => <ControlledPinPadExample /> };
