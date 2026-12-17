import { useState } from "react";

import { PricingTable, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type PricingTier = ComponentProps<typeof PricingTable>["tiers"][number];
type PricingBillingCycle = NonNullable<ComponentProps<typeof PricingTable>["billingCycle"]>;

const billingCycles = ["monthly", "annual"] as const;

const sampleTiers: readonly PricingTier[] = [
  {
    id: "starter",
    name: "Starter",
    description: "For solo builders prototyping new interfaces.",
    monthlyPrice: 0,
    annualPrice: 0,
    ctaLabel: "Start Free",
    features: [
      { label: "Up to 3 active projects", included: true },
      { label: "Core UI & token library", included: true },
      { label: "Community support", included: true },
      { label: "SSO & SAML authentication", included: false },
    ],
  },
  {
    id: "pro",
    name: "Pro",
    description: "For product teams shipping production apps.",
    monthlyPrice: 49,
    annualPrice: 39,
    recommended: true,
    badge: "Most Popular",
    ctaLabel: "Upgrade to Pro",
    features: [
      { label: "Unlimited projects & environments", included: true },
      { label: "Design token sync & CI checks", included: true },
      { label: "Priority email & chat support", included: true },
      { label: "SSO & SAML authentication", included: false },
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    description: "For multi-brand organizations with compliance needs.",
    monthlyPrice: 149,
    annualPrice: 119,
    badge: "Custom SLA",
    ctaLabel: "Contact Sales",
    features: [
      { label: "Unlimited workspaces & seats", included: true },
      { label: "Dedicated design systems architect", included: true },
      { label: "99.99% uptime SLA", included: true },
      { label: "SSO, SAML & audit logs", included: true },
    ],
  },
];

const meta = {
  title: "Components/Surfaces/PricingTable",
  component: PricingTable,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Multi-tier subscription comparison grid with monthly/annual billing toggle, animated rolling price morphs, localized currency formatting, 3D tilt and hover sheen on recommended tiers, and feature checklists.",
      },
    },
  },
  argTypes: {
    billingCycle: {
      control: "select",
      options: billingCycles,
      description: "Controlled billing cadence displayed across all tiers.",
      table: { category: "State" },
    },
    defaultBillingCycle: {
      control: "select",
      options: billingCycles,
      description: "Initial billing cadence when uncontrolled.",
      table: { category: "State" },
    },
    currency: {
      control: "select",
      options: ["USD", "EUR", "GBP"],
      description: "ISO 4217 currency code used to format tier prices.",
      table: { category: "Content" },
    },
    locale: {
      control: "select",
      options: ["en-US", "de-DE", "en-GB"],
      description: "BCP 47 locale tag controlling number and currency formatting.",
      table: { category: "Content" },
    },
    annualSavingsLabel: {
      control: "text",
      description: "Promotional badge label displayed alongside the annual billing option.",
      table: { category: "Content" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the pricing comparison section.",
      table: { category: "Accessibility" },
    },
    onBillingCycleChange: {
      action: "billingCycleChanged",
      description: "Callback invoked when the user switches between monthly and annual billing.",
      table: { category: "Events" },
    },
    onSelectTier: {
      action: "tierSelected",
      description: "Callback invoked with the chosen tier and active billing cycle.",
      table: { category: "Events" },
    },
  },
  args: {
    tiers: sampleTiers,
    defaultBillingCycle: "annual",
    currency: "USD",
    locale: "en-US",
    annualSavingsLabel: "Save 20%",
    ariaLabel: "Subscription plans",
  },
} satisfies Meta<typeof PricingTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

const ControlledBillingSelectionDemo = () => {
  const [cycle, setCycle] = useState<PricingBillingCycle>("annual");
  const [selection, setSelection] = useState("No plan selected yet.");

  return (
    <Stack gap="3">
      <PricingTable
        annualSavingsLabel="Save 20%"
        billingCycle={cycle}
        currency="USD"
        locale="en-US"
        onBillingCycleChange={setCycle}
        onSelectTier={(tier, billingCycle) => {
          setSelection(`Selected ${tier.name} (${billingCycle} billing)`);
        }}
        tiers={sampleTiers}
      />
      <Text size="sm" tone="secondary">
        {selection}
      </Text>
    </Stack>
  );
};

export const ControlledBillingSelection: Story = {
  render: () => <ControlledBillingSelectionDemo />,
};

export const EuroLocalization: Story = {
  args: {
    tiers: sampleTiers,
    defaultBillingCycle: "monthly",
    currency: "EUR",
    locale: "de-DE",
    annualSavingsLabel: "20% sparen",
  },
};
