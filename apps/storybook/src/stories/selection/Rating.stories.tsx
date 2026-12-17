import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Rating, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const toneOptions = [
  "neutral",
  "brand",
  "accent",
  "secondary",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const meta = {
  title: "Components/Selection/Rating",
  component: Rating,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Interactive star rating slider supporting whole and half-step increments, arrow-key navigation, custom maximum scales, and read-only display.",
      },
    },
  },
  argTypes: {
    value: {
      control: { type: "number", min: 0, max: 10, step: 0.5 },
      description: "Controlled numeric rating score.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: { type: "number", min: 0, max: 10, step: 0.5 },
      description: "Initial uncontrolled rating score.",
      table: { category: "Content" },
    },
    max: {
      control: { type: "number", min: 1, max: 10, step: 1 },
      description: "Total number of rating stars rendered.",
      table: { category: "Behavior" },
    },
    allowHalf: {
      control: "boolean",
      description: "Permits 0.5-star half-step increments.",
      table: { category: "Behavior" },
    },
    readOnly: {
      control: "boolean",
      description: "Displays the score without allowing user changes.",
      table: { category: "State" },
    },
    disabled: {
      control: "boolean",
      description: "Disables interaction and applies muted styling.",
      table: { category: "State" },
    },
    tone: {
      control: "select",
      options: toneOptions,
      description: "Semantic color tone applied to filled stars.",
      table: { category: "Appearance" },
    },
    size: {
      control: { type: "number", min: 14, max: 48, step: 2 },
      description: "Icon size in CSS pixels for each star.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced for the rating slider.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired with the updated numeric score.",
      table: { category: "Events" },
    },
  },
  args: {
    defaultValue: 4,
    max: 5,
    allowHalf: false,
    readOnly: false,
    disabled: false,
    tone: "warning",
    size: 24,
    ariaLabel: "Product rating",
  },
} satisfies Meta<typeof Rating>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function HalfStarControlledDemo() {
  const [score, setScore] = useState(3.5);

  return (
    <Stack gap="3">
      <Rating
        allowHalf
        ariaLabel="Interactive half-star rating"
        max={5}
        onChange={setScore}
        size={28}
        tone="warning"
        value={score}
      />
      <Text size="sm">Current rating: {score} / 5</Text>
    </Stack>
  );
}

export const HalfStarAndControlled: Story = {
  render: () => <HalfStarControlledDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const slider = canvas.getByRole("slider", { name: "Interactive half-star rating" });
    await expect(slider).toHaveAttribute("aria-valuenow", "3.5");
    slider.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(slider).toHaveAttribute("aria-valuenow", "4");
    await expect(canvas.getByText("Current rating: 4 / 5")).toBeTruthy();
  },
};

export const SizesAndTones: Story = {
  render: () => (
    <Stack gap="4">
      <Rating ariaLabel="Compact rating" defaultValue={3} size={18} tone="brand" />
      <Rating ariaLabel="Accent rating" defaultValue={4} size={24} tone="accent" />
      <Rating ariaLabel="Medium rating" defaultValue={4} size={24} tone="warning" />
      <Rating ariaLabel="Large rating" defaultValue={5} size={32} tone="success" />
      <Rating ariaLabel="Ten-point scale" defaultValue={7} max={10} size={20} tone="info" />
    </Stack>
  ),
};

export const ReadOnlyAndDisabled: Story = {
  render: () => (
    <Stack gap="3">
      <Rating allowHalf ariaLabel="Read-only average score" defaultValue={4.5} readOnly />
      <Rating ariaLabel="Disabled rating" defaultValue={2} disabled />
    </Stack>
  ),
};
