import { useState } from "react";

import { FormField, PhoneInput, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Forms/PhoneInput",
  component: PhoneInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "International phone number input with searchable country dial-code picker, live formatting, and E.164 normalization.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled phone number text.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled phone number text.",
      table: { category: "Content" },
    },
    countryCode: {
      control: "text",
      description: "Controlled ISO 3166-1 alpha-2 country code (e.g. US, GB, DE).",
      table: { category: "Content" },
    },
    defaultCountryCode: {
      control: "text",
      description: "Initial uncontrolled ISO country code.",
      table: { category: "Content" },
    },
    countries: {
      control: "object",
      description: "Custom subset of country definitions available in the dial-code picker.",
      table: { category: "Content" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder phone number shown when empty.",
      table: { category: "Content" },
    },
    searchPlaceholder: {
      control: "text",
      description: "Placeholder text inside the country search filter.",
      table: { category: "Content" },
    },
    disabled: {
      control: "boolean",
      description: "Disables both country selection and phone number entry.",
      table: { category: "State" },
    },
    readOnly: {
      control: "boolean",
      description: "Prevents editing while keeping the formatted number selectable.",
      table: { category: "State" },
    },
    invalid: {
      control: "boolean",
      description: "Applies validation error styling to the input.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced by screen readers.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with formatted value, E.164 string, and validation details.",
      table: { category: "Events" },
    },
    onCountryChange: {
      action: "countryChanged",
      description: "Callback fired when the selected country changes.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    defaultCountryCode: "US",
    defaultValue: "4155550192",
    placeholder: "(415) 555-0192",
    searchPlaceholder: "Search country or dial code...",
    disabled: false,
    readOnly: false,
    invalid: false,
    ariaLabel: "Phone number",
  },
} satisfies Meta<typeof PhoneInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CountryPresets: Story = {
  render: () => (
    <Stack gap="4">
      <FormField label="United States (+1)">
        <PhoneInput defaultCountryCode="US" defaultValue="4155550138" />
      </FormField>
      <FormField label="United Kingdom (+44)">
        <PhoneInput defaultCountryCode="GB" defaultValue="7700900077" />
      </FormField>
      <FormField label="Germany (+49)">
        <PhoneInput defaultCountryCode="DE" defaultValue="15123456789" />
      </FormField>
    </Stack>
  ),
};

export const States: Story = {
  render: () => (
    <Stack gap="4">
      <FormField label="Invalid Phone Number" error="Enter a complete phone number with area code.">
        <PhoneInput defaultCountryCode="US" defaultValue="415" invalid />
      </FormField>
      <FormField label="Read-Only Verified Number">
        <PhoneInput defaultCountryCode="US" defaultValue="2125550144" readOnly />
      </FormField>
      <FormField label="Disabled Phone Input">
        <PhoneInput defaultCountryCode="US" defaultValue="3125550188" disabled />
      </FormField>
    </Stack>
  ),
};

function ControlledPhoneExample() {
  const [value, setValue] = useState("4155550192");
  const [countryCode, setCountryCode] = useState("US");
  const [e164, setE164] = useState<string | null>("+14155550192");
  const [isValid, setIsValid] = useState(true);

  return (
    <Stack gap="3">
      <FormField label="Support Callback Number" required>
        <PhoneInput
          value={value}
          countryCode={countryCode}
          onChange={(formatted, nextE164, details) => {
            setValue(formatted);
            setE164(nextE164);
            setIsValid(details.valid);
          }}
          onCountryChange={(country) => {
            setCountryCode(country.code);
          }}
          invalid={!isValid && value.length > 0}
        />
      </FormField>
      <Text>
        Country: {countryCode} | E.164: {e164 ?? "incomplete"} | Valid: {isValid ? "Yes" : "No"}
      </Text>
    </Stack>
  );
}

export const ControlledWithE164: Story = { render: () => <ControlledPhoneExample /> };
