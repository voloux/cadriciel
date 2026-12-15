import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Button, Stack, Stepper, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

const defaultSteps: ComponentProps<typeof Stepper>["steps"] = [
  { id: "account", label: "Account Details", description: "Email and workspace name" },
  { id: "plan", label: "Select Plan", description: "Choose seats and billing cycle" },
  {
    id: "integrations",
    label: "Integrations",
    description: "Connect Slack or GitHub",
    optional: true,
  },
  { id: "confirm", label: "Review & Launch", description: "Verify configuration" },
];

const meta = {
  title: "Components/Navigation/Stepper",
  component: Stepper,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Multi-step workflow indicator supporting horizontal and vertical layouts, linear or free navigation, optional steps, and error states.",
      },
    },
  },
  argTypes: {
    activeStep: {
      control: { type: "number", min: 0, max: 3 },
      description: "Zero-based index of the currently active step.",
      table: { category: "State" },
    },
    orientation: {
      control: "select",
      options: ["horizontal", "vertical"],
      description: "Layout axis for arranging steps and connectors.",
      table: { category: "Appearance" },
    },
    linear: {
      control: "boolean",
      description: "Restricts clicking ahead to incomplete steps when enabled.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label describing the multi-step sequence.",
      table: { category: "Accessibility" },
    },
    onStepClick: {
      action: "stepClicked",
      description: "Called with the step index and metadata when an interactive step is clicked.",
      table: { category: "Events" },
    },
  },
  args: {
    steps: defaultSteps,
    activeStep: 1,
    orientation: "horizontal",
    linear: true,
    ariaLabel: "Onboarding progress",
  },
} satisfies Meta<typeof Stepper>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundRender(args) {
    const [stepOverride, setStepOverride] = useState<{
      readonly base: number;
      readonly value: number;
    }>({ base: args.activeStep, value: args.activeStep });
    const activeStep = stepOverride.base === args.activeStep ? stepOverride.value : args.activeStep;
    const setActiveStep = (nextStep: number): void => {
      setStepOverride({ base: args.activeStep, value: nextStep });
    };

    return (
      <Stack gap="4">
        <Stepper
          {...args}
          activeStep={activeStep}
          onStepClick={(index, step) => {
            setActiveStep(index);
            args.onStepClick?.(index, step);
          }}
        />
        <Stack direction="horizontal" gap="2">
          <Button
            disabled={activeStep <= 0}
            emphasis="outline"
            onPress={() => {
              setActiveStep(Math.max(0, activeStep - 1));
            }}
            size="sm"
          >
            Previous
          </Button>
          <Button
            disabled={activeStep >= args.steps.length - 1}
            emphasis="solid"
            onPress={() => {
              setActiveStep(Math.min(args.steps.length - 1, activeStep + 1));
            }}
            size="sm"
            tone="brand"
          >
            Next Step
          </Button>
        </Stack>
      </Stack>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const nextButton = canvas.getByRole("button", { name: "Next Step" });
    await userEvent.click(nextButton);
    const prevButton = canvas.getByRole("button", { name: "Previous" });
    await expect(prevButton).not.toBeDisabled();
    await userEvent.click(nextButton);
    await expect(nextButton).toBeDisabled();
  },
};

export const VerticalNonLinear: Story = {
  render: function VerticalNonLinearRender() {
    const [activeStep, setActiveStep] = useState(2);

    return (
      <Surface padding="4" style={{ maxWidth: 420 }} tier="raised">
        <Stack gap="3">
          <Text size="sm">
            Non-linear mode allows jumping directly to any enabled step. Current step:{" "}
            {defaultSteps[activeStep]?.label ?? "Unknown"}
          </Text>
          <Stepper
            activeStep={activeStep}
            linear={false}
            onStepClick={(index) => {
              setActiveStep(index);
            }}
            orientation="vertical"
            steps={defaultSteps}
          />
        </Stack>
      </Surface>
    );
  },
};

export const StatusOverridesAndDisabledStep: Story = {
  render: () => {
    const stepsWithStatus: ComponentProps<typeof Stepper>["steps"] = [
      {
        id: "source",
        label: "Connect Repository",
        description: "Synced main branch",
        status: "completed",
      },
      {
        id: "build",
        label: "Build Artifacts",
        description: "Type check failed in CI",
        status: "error",
      },
      {
        id: "staging",
        label: "Deploy to Staging",
        description: "Awaiting clean build",
        status: "upcoming",
      },
      { id: "prod", label: "Production Cutover", description: "Locked by policy", disabled: true },
    ];

    return (
      <Surface padding="4" tier="raised">
        <Stepper activeStep={1} linear={false} steps={stepsWithStatus} />
      </Surface>
    );
  },
};
