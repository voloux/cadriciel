import { useState } from "react";

import { DurationPicker, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement } from "react";

type DurationPickerProps = ComponentProps<typeof DurationPicker>;

type DurationPresets = NonNullable<ComponentProps<typeof DurationPicker>["presets"]>;

const TONE_OPTIONS = [
  "neutral",
  "brand",
  "accent",
  "secondary",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const FOCUS_PRESETS: DurationPresets = [
  { label: "5m", seconds: 300 },
  { label: "15m", seconds: 900 },
  { label: "25m", seconds: 1500 },
  { label: "45m", seconds: 2700 },
  { label: "1h", seconds: 3600 },
  { label: "2h", seconds: 7200 },
];

function formatSeconds(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
}

const meta = {
  title: "Components/Temporal/DurationPicker",
  component: DurationPicker,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Hours, minutes, and optional seconds duration input with quick-select preset chips, min/max clamping, and semantic color tones.",
      },
    },
  },
  argTypes: {
    totalSeconds: {
      control: { type: "number", min: 0, max: 86_400, step: 30 },
      description: "Controlled duration value in total seconds.",
      table: { category: "Content" },
    },
    defaultTotalSeconds: {
      control: { type: "number", min: 0, max: 86_400, step: 30 },
      description: "Uncontrolled initial duration in total seconds.",
      table: { category: "Content" },
    },
    minSeconds: {
      control: { type: "number", min: 0, max: 86_400, step: 30 },
      description: "Minimum selectable duration in seconds.",
      table: { category: "Behavior" },
    },
    maxSeconds: {
      control: { type: "number", min: 60, max: 86_400, step: 60 },
      description: "Maximum selectable duration in seconds.",
      table: { category: "Behavior" },
    },
    presets: {
      control: "object",
      description: "Quick-select duration preset buttons.",
      table: { category: "Content" },
    },
    showSeconds: {
      control: "boolean",
      description: "Shows the seconds input alongside hours and minutes.",
      table: { category: "Appearance" },
    },
    disabled: {
      control: "boolean",
      description: "Disables all duration controls and presets.",
      table: { category: "State" },
    },
    tone: {
      control: "select",
      options: TONE_OPTIONS,
      description: "Semantic accent tone applied to active segments and presets.",
      table: { category: "Appearance" },
    },
    id: {
      control: "text",
      description: "DOM id attached to the duration picker container.",
      table: { category: "Accessibility" },
    },
    testId: {
      control: "text",
      description: "Test identifier prefix attached to duration picker controls.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "change",
      description: "Callback fired with the updated duration in total seconds.",
      table: { category: "Events" },
    },
  },
  args: {
    defaultTotalSeconds: 1800,
    minSeconds: 0,
    maxSeconds: 14_400,
    showSeconds: true,
    disabled: false,
    tone: "brand",
  },
} satisfies Meta<typeof DurationPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function ControlledWithPresetsStory(args: DurationPickerProps): ReactElement {
  const [seconds, setSeconds] = useState(1500);

  return (
    <Stack direction="vertical" gap="3">
      <DurationPicker
        {...args}
        defaultTotalSeconds={undefined}
        presets={FOCUS_PRESETS}
        totalSeconds={seconds}
        onChange={(nextSeconds) => {
          setSeconds(nextSeconds);
        }}
      />
      <Text size="sm" tone="neutral">
        Duration: {formatSeconds(seconds)} ({seconds}s)
      </Text>
    </Stack>
  );
}

export const ControlledWithPresets: Story = {
  render: (args) => <ControlledWithPresetsStory {...args} />,
};

export const BoundedWithoutSeconds: Story = {
  args: {
    defaultTotalSeconds: 900,
    minSeconds: 300,
    maxSeconds: 7200,
    showSeconds: false,
    presets: [
      { label: "15m", seconds: 900 },
      { label: "30m", seconds: 1800 },
      { label: "1h", seconds: 3600 },
    ],
  },
};

export const DisabledAndTones: Story = {
  render: () => (
    <Stack direction="vertical" gap="4">
      <Stack direction="vertical" gap="4">
        <Text size="xs" weight="semibold">
          Disabled
        </Text>
        <DurationPicker defaultTotalSeconds={1200} disabled presets={FOCUS_PRESETS.slice(0, 3)} />
      </Stack>
      <Stack direction="horizontal" gap="4" wrap>
        {(["brand", "accent", "secondary", "info", "warning"] as const).map((tone) => (
          <Stack key={tone} direction="vertical" gap="4">
            <Text size="xs" weight="semibold">
              {tone}
            </Text>
            <DurationPicker defaultTotalSeconds={2700} showSeconds={false} tone={tone} />
          </Stack>
        ))}
      </Stack>
    </Stack>
  ),
};
