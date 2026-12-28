import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { PasswordInput, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const emphasisOptions = ["solid", "soft", "outline", "ghost", "glass"] as const;

const meta = {
  title: "Components/Forms/PasswordInput",
  component: PasswordInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Password input with reveal/hide visibility toggle, optional strength meter, and Caps Lock warning indicator.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled password string.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled password string.",
      table: { category: "Content" },
    },
    label: {
      control: "text",
      description: "Visible label rendered above the password field.",
      table: { category: "Content" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown when the field is empty.",
      table: { category: "Content" },
    },
    showStrengthMeter: {
      control: "boolean",
      description: "Displays an entropy-based strength meter below the input.",
      table: { category: "Appearance" },
    },
    capsLockActive: {
      control: "boolean",
      description: "Shows an inline Caps Lock warning indicator when active.",
      table: { category: "State" },
    },
    invalid: {
      control: "boolean",
      description: "Applies validation error styling to the input.",
      table: { category: "State" },
    },
    disabled: {
      control: "boolean",
      description: "Disables text entry and the visibility toggle.",
      table: { category: "State" },
    },
    readOnly: {
      control: "boolean",
      description: "Prevents editing while keeping the field focusable.",
      table: { category: "State" },
    },
    required: {
      control: "boolean",
      description: "Marks the password field as required.",
      table: { category: "State" },
    },
    autoComplete: {
      control: "text",
      description: "Native HTML autocomplete hint (e.g. current-password, new-password).",
      table: { category: "Behavior" },
    },
    enterKeyHint: {
      control: "select",
      options: ["enter", "done", "go", "next", "previous", "search", "send"],
      description: "What the Enter key of an on-screen keyboard says.",
      table: { category: "Behavior" },
    },
    emphasis: {
      control: "select",
      options: emphasisOptions,
      description: "Surface visual emphasis style.",
      table: { category: "Appearance" },
    },
    name: {
      control: "text",
      description: "Form field name attribute.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced by screen readers.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired when the password value changes.",
      table: { category: "Events" },
    },
    onSubmit: {
      action: "submitted",
      description: "Callback fired when the user submits via Enter.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    label: "Password",
    placeholder: "Enter a strong passphrase",
    showStrengthMeter: true,
    capsLockActive: false,
    invalid: false,
    disabled: false,
    readOnly: false,
    required: true,
    emphasis: "outline",
  },
} satisfies Meta<typeof PasswordInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const StrengthLevels: Story = {
  render: () => (
    <Stack gap="4">
      <PasswordInput label="Weak Password" defaultValue="12345" showStrengthMeter />
      <PasswordInput label="Fair Password" defaultValue="voloux2026" showStrengthMeter />
      <PasswordInput label="Strong Password" defaultValue="V0loux!Optics#2026" showStrengthMeter />
    </Stack>
  ),
};

export const SecurityWarningsAndStates: Story = {
  render: () => (
    <Stack gap="4">
      <PasswordInput
        label="Caps Lock Warning"
        defaultValue="PASSKEY"
        capsLockActive
        showStrengthMeter
      />
      <PasswordInput label="Invalid Credentials" defaultValue="wrong-pass" invalid />
      <PasswordInput label="Read-Only Secret" defaultValue="stored-token-value" readOnly />
      <PasswordInput label="Disabled Input" defaultValue="locked-secret" disabled />
    </Stack>
  ),
};

function ControlledPasswordExample() {
  const [password, setPassword] = useState("Voloux#2026");

  return (
    <Stack gap="3">
      <PasswordInput
        label="New Account Password"
        value={password}
        onChange={setPassword}
        showStrengthMeter
        autoComplete="new-password"
        required
      />
      <Text>Length: {password.length} characters</Text>
    </Stack>
  );
}

export const ControlledWithStrengthMeter: Story = {
  render: () => <ControlledPasswordExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole("button", { name: "Show password" });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
  },
};
