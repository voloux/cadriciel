import { useState } from "react";

import { CurrencyInput, FormField, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const emphasisOptions = ["solid", "soft", "outline", "ghost", "glass"] as const;
const currencyOptions = ["USD", "EUR", "GBP", "JPY", "CAD"] as const;

const meta = {
  title: "Components/Forms/CurrencyInput",
  component: CurrencyInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Locale-aware monetary input backed by exact integer minor units (e.g. cents) to avoid floating-point rounding drift, with optional multi-currency selection.",
      },
    },
  },
  argTypes: {
    minorUnits: {
      control: "number",
      description: "Controlled monetary value expressed in exact integer minor units.",
      table: { category: "Content" },
    },
    defaultMinorUnits: {
      control: "number",
      description: "Initial uncontrolled value in integer minor units.",
      table: { category: "Content" },
    },
    currency: {
      control: "select",
      options: currencyOptions,
      description: "Active ISO 4217 currency code used for symbol and formatting.",
      table: { category: "Content" },
    },
    currencies: {
      control: "object",
      description: "Selectable list of ISO 4217 currency codes.",
      table: { category: "Content" },
    },
    locale: {
      control: "text",
      description: "BCP 47 locale tag controlling decimal and grouping separators.",
      table: { category: "Behavior" },
    },
    minorUnitExponent: {
      control: "number",
      description:
        "Number of fractional decimal digits for the currency (e.g. 2 for USD, 0 for JPY).",
      table: { category: "Behavior" },
    },
    allowNegative: {
      control: "boolean",
      description: "Permits negative currency values when enabled.",
      table: { category: "Behavior" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown when the input is empty.",
      table: { category: "Content" },
    },
    invalid: {
      control: "boolean",
      description: "Marks the input as failing validation with error styling.",
      table: { category: "State" },
    },
    disabled: {
      control: "boolean",
      description: "Prevents user interaction and dims the input.",
      table: { category: "State" },
    },
    readOnly: {
      control: "boolean",
      description: "Allows focus and selection while blocking edits.",
      table: { category: "State" },
    },
    required: {
      control: "boolean",
      description: "Marks the input as required for form submission.",
      table: { category: "State" },
    },
    emphasis: {
      control: "select",
      options: emphasisOptions,
      description: "Surface visual emphasis style.",
      table: { category: "Appearance" },
    },
    name: {
      control: "text",
      description: "Form field name attribute submitted with native forms.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced by screen readers.",
      table: { category: "Accessibility" },
    },
    onChangeMinorUnits: {
      action: "minorUnitsChanged",
      description: "Callback fired with the updated integer minor-unit amount.",
      table: { category: "Events" },
    },
    onCurrencyChange: {
      action: "currencyChanged",
      description: "Callback fired when the user selects a different currency code.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    defaultMinorUnits: 12_500,
    currency: "USD",
    currencies: ["USD", "EUR", "GBP", "JPY"],
    locale: "en-US",
    minorUnitExponent: 2,
    allowNegative: false,
    emphasis: "outline",
    invalid: false,
    disabled: false,
    readOnly: false,
    required: false,
    ariaLabel: "Amount",
  },
} satisfies Meta<typeof CurrencyInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const LocaleAndCurrencyFormatting: Story = {
  render: () => (
    <Stack gap="4">
      <FormField label="US Dollar (en-US, 2 decimals)">
        <CurrencyInput defaultMinorUnits={249_900} currency="USD" locale="en-US" />
      </FormField>
      <FormField label="Euro (de-DE, 2 decimals)">
        <CurrencyInput defaultMinorUnits={185_050} currency="EUR" locale="de-DE" />
      </FormField>
      <FormField label="Japanese Yen (ja-JP, 0 decimals)">
        <CurrencyInput
          defaultMinorUnits={15_800}
          currency="JPY"
          locale="ja-JP"
          minorUnitExponent={0}
        />
      </FormField>
      <FormField label="Negative Adjustment Allowed">
        <CurrencyInput defaultMinorUnits={-4500} currency="USD" allowNegative />
      </FormField>
    </Stack>
  ),
};

export const States: Story = {
  render: () => (
    <Stack gap="4">
      <FormField label="Invalid Amount" error="Amount exceeds available balance.">
        <CurrencyInput defaultMinorUnits={999_999} currency="USD" invalid />
      </FormField>
      <FormField label="Read-Only Settled Total">
        <CurrencyInput defaultMinorUnits={48_000} currency="USD" readOnly />
      </FormField>
      <FormField label="Disabled Transfer Field">
        <CurrencyInput defaultMinorUnits={10_000} currency="USD" disabled />
      </FormField>
    </Stack>
  ),
};

function ControlledCurrencyExample() {
  const [minorUnits, setMinorUnits] = useState(49_900);
  const [currency, setCurrency] = useState("USD");

  return (
    <Stack gap="3">
      <FormField
        label="Invoice Subtotal"
        hint="Stored as exact integer minor units to prevent floating-point drift."
      >
        <CurrencyInput
          minorUnits={minorUnits}
          onChangeMinorUnits={setMinorUnits}
          currency={currency}
          currencies={["USD", "EUR", "GBP"]}
          onCurrencyChange={setCurrency}
          ariaLabel="Invoice subtotal"
        />
      </FormField>
      <Text>
        Exact minor units: {minorUnits} ({currency})
      </Text>
    </Stack>
  );
}

export const ControlledMultiCurrency: Story = { render: () => <ControlledCurrencyExample /> };
