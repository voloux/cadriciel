import { useRef, useState } from "react";

import { Button, Card, Coachmark, Heading, Stack, StatCard, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type CoachmarkProps = ComponentProps<typeof Coachmark>;
type CoachmarkStep = CoachmarkProps["steps"][number];

const tones = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const sampleSteps: readonly CoachmarkStep[] = [
  {
    id: "workspace",
    targetLabel: "Workspace Switcher",
    title: "Switch between environments",
    description:
      "Jump between staging and production workspaces without losing your current filters.",
  },
  {
    id: "command",
    targetLabel: "Command Bar",
    title: "Navigate with keyboard shortcuts",
    description:
      "Press Cmd+K at any time to search pages, trigger actions, or open recent deployments.",
  },
  {
    id: "alerts",
    targetLabel: "Alert Rules",
    title: "Configure incident notifications",
    description: "Route critical alerts to Slack, PagerDuty, or email based on service ownership.",
  },
];

function InteractiveCoachmarkHarness(props: CoachmarkProps) {
  const baseOpen = props.open ?? false;
  const [openOverride, setOpenOverride] = useState<{
    readonly base: boolean;
    readonly value: boolean;
  }>({ base: baseOpen, value: baseOpen });
  const open = openOverride.base === baseOpen ? openOverride.value : baseOpen;
  const setOpen = (nextOpen: boolean): void => {
    setOpenOverride({ base: baseOpen, value: nextOpen });
  };
  const [status, setStatus] = useState("Ready to start tour");

  return (
    <Stack gap="4">
      <Stack align="center" direction="horizontal" gap="3">
        <Button
          emphasis="solid"
          onPress={() => {
            setOpen(true);
            setStatus("Tour in progress");
          }}
          size="sm"
          tone="brand"
        >
          {open ? "Tour Active" : "Start Guided Tour"}
        </Button>
        <Text size="sm">Status: {status}</Text>
      </Stack>

      <Coachmark
        {...props}
        onFinish={() => {
          setOpen(false);
          setStatus("Tour completed");
          props.onFinish?.();
        }}
        onSkip={() => {
          setOpen(false);
          setStatus("Tour skipped");
          props.onSkip?.();
        }}
        open={open}
      />
    </Stack>
  );
}

const meta = {
  title: "Components/Feedback/Coachmark",
  component: Coachmark,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Multi-step onboarding spotlight and feature callout with step progress, keyboard navigation, and semantic tone accents.",
      },
    },
  },
  argTypes: {
    open: {
      control: "boolean",
      description: "Controls whether the coachmark tour is visible.",
      table: { category: "State" },
    },
    defaultStep: {
      control: { type: "number", min: 0, max: 2 },
      description: "Initial zero-based step index when uncontrolled.",
      table: { category: "Behavior" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied to step indicators and primary navigation button.",
      table: { category: "Appearance" },
    },
    backLabel: {
      control: "text",
      description: "Label for the previous-step button.",
      table: { category: "Content" },
    },
    nextLabel: {
      control: "text",
      description: "Label for the next-step button.",
      table: { category: "Content" },
    },
    finishLabel: {
      control: "text",
      description: "Label for the completion button on the final step.",
      table: { category: "Content" },
    },
    skipLabel: {
      control: "text",
      description: "Label for the skip-tour action.",
      table: { category: "Content" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name for the coachmark dialog.",
      table: { category: "Accessibility" },
    },
    onStepChange: {
      action: "stepChanged",
      description: "Called with the new step index when advancing or going back.",
      table: { category: "Events" },
    },
    onFinish: {
      action: "finished",
      description: "Called when the user completes the final step.",
      table: { category: "Events" },
    },
    onSkip: {
      action: "skipped",
      description: "Called when the user dismisses or skips the tour.",
      table: { category: "Events" },
    },
  },
  args: {
    open: false,
    steps: sampleSteps,
    defaultStep: 0,
    tone: "brand",
    backLabel: "Back",
    nextLabel: "Next",
    finishLabel: "Done",
    skipLabel: "Skip tour",
  },
} satisfies Meta<typeof Coachmark>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { render: (args) => <InteractiveCoachmarkHarness {...args} /> };

function SpotlightTourDemo() {
  const [open, setOpen] = useState(false);
  const revenueRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<unknown>(null);

  return (
    <Stack gap="4">
      <Stack align="center" direction="horizontal" gap="3" justify="between" wrap>
        <Heading level={3}>Quarterly report</Heading>
        <Stack direction="horizontal" gap="2">
          <Button
            emphasis="soft"
            onPress={() => {
              setOpen(true);
            }}
            size="sm"
          >
            Show me around
          </Button>
          <Button ref={exportRef} size="sm">
            Export
          </Button>
        </Stack>
      </Stack>
      <Stack direction="horizontal" gap="4" wrap>
        <div ref={revenueRef}>
          <StatCard delta="+12.4%" label="Revenue" value="$84,200" />
        </div>
        <Card id="tour-notes" padding={16}>
          <Text size="sm">Notes of the team appear here as soon as somebody writes one.</Text>
        </Card>
      </Stack>
      <Coachmark
        finishLabel="Done"
        onOpenChange={setOpen}
        open={open}
        steps={[
          {
            id: "revenue",
            targetRef: revenueRef,
            targetLabel: "Key figures",
            title: "See how the quarter went",
            description: "The arrow compares the figure with the quarter before.",
            placement: "right",
          },
          {
            id: "notes",
            targetSelector: "#tour-notes",
            targetLabel: "Notes",
            title: "Leave a note",
            description: "Everybody who can open the report can read and answer it.",
          },
          {
            id: "export",
            targetRef: exportRef,
            targetLabel: "Export",
            title: "Take it with you",
            description: "Download the report as a PDF or a spreadsheet.",
            placement: "bottom-end",
          },
          {
            id: "end",
            title: "You are all set",
            description: "You can take this tour again at any time.",
          },
        ]}
      />
    </Stack>
  );
}

/** Steps with a target light it up; a step without one is shown in the middle of the window. */
export const SpotlightTour: Story = { render: () => <SpotlightTourDemo /> };

function ControlledCoachmarkDemo() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  return (
    <Stack gap="4">
      <Stack align="center" direction="horizontal" gap="2" wrap>
        <Button
          emphasis="solid"
          onPress={() => {
            setStep(0);
            setOpen(true);
          }}
          size="sm"
          tone="brand"
        >
          Open Controlled Tour
        </Button>
        {sampleSteps.map((item, index) => (
          <Button
            emphasis={open && step === index ? "soft" : "outline"}
            key={item.id ?? item.title}
            onPress={() => {
              setStep(index);
              setOpen(true);
            }}
            size="sm"
          >
            Jump to Step {index + 1}
          </Button>
        ))}
      </Stack>

      <Coachmark
        currentStep={step}
        onFinish={() => {
          setOpen(false);
        }}
        onSkip={() => {
          setOpen(false);
        }}
        onStepChange={(nextIndex) => {
          setStep(nextIndex);
        }}
        open={open}
        steps={sampleSteps}
      />
    </Stack>
  );
}

export const ControlledSteps: Story = { render: () => <ControlledCoachmarkDemo /> };

function SingleStepCalloutDemo() {
  const [open, setOpen] = useState(false);

  return (
    <Stack gap="4">
      <Button
        emphasis="outline"
        onPress={() => {
          setOpen((prev) => !prev);
        }}
        size="sm"
      >
        {open ? "Hide Feature Callout" : "Show Feature Callout"}
      </Button>
      <Coachmark
        finishLabel="Got it"
        onFinish={() => {
          setOpen(false);
        }}
        onSkip={() => {
          setOpen(false);
        }}
        open={open}
        skipLabel="Dismiss"
        steps={[
          {
            id: "export",
            targetLabel: "CSV Export",
            title: "Export filtered reports",
            description: "Download the current table view as CSV or JSON with a single click.",
          },
        ]}
      />
    </Stack>
  );
}

export const SingleStepCallout: Story = { render: () => <SingleStepCalloutDemo /> };

function ToneVariantsDemo() {
  const [activeTone, setActiveTone] = useState<(typeof tones)[number] | undefined>(undefined);

  return (
    <Stack gap="4">
      <Stack direction="horizontal" gap="2" wrap>
        {(["brand", "accent", "success", "info"] as const).map((tone) => (
          <Button
            emphasis="soft"
            key={tone}
            onPress={() => {
              setActiveTone(tone);
            }}
            size="sm"
            tone={tone}
          >
            Preview {tone}
          </Button>
        ))}
      </Stack>
      <Coachmark
        onFinish={() => {
          setActiveTone(undefined);
        }}
        onSkip={() => {
          setActiveTone(undefined);
        }}
        open={activeTone !== undefined}
        steps={sampleSteps}
        tone={activeTone ?? "brand"}
      />
    </Stack>
  );
}

export const SemanticTones: Story = { render: () => <ToneVariantsDemo /> };
