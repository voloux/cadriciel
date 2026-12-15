import { useState } from "react";

import { Stack, Text, TimePicker } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement } from "react";

type TimePickerProps = ComponentProps<typeof TimePicker>;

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

const HOUR_FORMAT_OPTIONS = ["12", "24"] as const;

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

const meta = {
  title: "Components/Temporal/TimePicker",
  component: TimePicker,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "12-hour and 24-hour time selector with configurable minute/second step intervals, optional seconds column, keyboard stepping, and semantic tones.",
      },
    },
  },
  argTypes: {
    hours: {
      control: { type: "number", min: 0, max: 23, step: 1 },
      description: "Selected hour in 24-hour representation (0–23).",
      table: { category: "Content" },
    },
    minutes: {
      control: { type: "number", min: 0, max: 59, step: 1 },
      description: "Selected minute (0–59).",
      table: { category: "Content" },
    },
    seconds: {
      control: { type: "number", min: 0, max: 59, step: 1 },
      description: "Selected second (0–59) when `showSeconds` is enabled.",
      table: { category: "Content" },
    },
    hourFormat: {
      control: "inline-radio",
      options: HOUR_FORMAT_OPTIONS,
      description: "Display format for hours (12-hour with AM/PM or 24-hour).",
      table: { category: "Appearance" },
    },
    minuteStep: {
      control: { type: "number", min: 1, max: 30, step: 1 },
      description: "Increment step for minute adjustments.",
      table: { category: "Behavior" },
    },
    secondStep: {
      control: { type: "number", min: 1, max: 30, step: 1 },
      description: "Increment step for second adjustments.",
      table: { category: "Behavior" },
    },
    showSeconds: {
      control: "boolean",
      description: "Displays the seconds column alongside hours and minutes.",
      table: { category: "Appearance" },
    },
    disabled: {
      control: "boolean",
      description: "Disables all time controls.",
      table: { category: "State" },
    },
    tone: {
      control: "select",
      options: TONE_OPTIONS,
      description: "Semantic accent tone applied to active segments.",
      table: { category: "Appearance" },
    },
    id: {
      control: "text",
      description: "DOM id attached to the time picker container.",
      table: { category: "Accessibility" },
    },
    testId: {
      control: "text",
      description: "Test identifier prefix attached to time picker controls.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "change",
      description: "Callback fired with the updated `{ hours, minutes, seconds }` object.",
      table: { category: "Events" },
    },
  },
  args: {
    hours: 14,
    minutes: 30,
    seconds: 0,
    hourFormat: "12",
    minuteStep: 5,
    secondStep: 1,
    showSeconds: false,
    disabled: false,
    tone: "brand",
  },
} satisfies Meta<typeof TimePicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function TwelveAndTwentyFourHourStory(): ReactElement {
  const [twelveHour, setTwelveHour] = useState({ hours: 9, minutes: 45, seconds: 0 });
  const [twentyFourHour, setTwentyFourHour] = useState({ hours: 18, minutes: 15, seconds: 0 });

  return (
    <Stack direction="horizontal" gap="6" wrap>
      <Stack direction="vertical" gap="2">
        <Text size="xs" weight="semibold">
          12-Hour Format
        </Text>
        <TimePicker
          hourFormat="12"
          hours={twelveHour.hours}
          minutes={twelveHour.minutes}
          seconds={twelveHour.seconds}
          onChange={(next) => {
            setTwelveHour(next);
          }}
        />
        <Text size="xs" tone="neutral">
          24h value: {padTwo(twelveHour.hours)}:{padTwo(twelveHour.minutes)}
        </Text>
      </Stack>
      <Stack direction="vertical" gap="2">
        <Text size="xs" weight="semibold">
          24-Hour Format
        </Text>
        <TimePicker
          hourFormat="24"
          hours={twentyFourHour.hours}
          minutes={twentyFourHour.minutes}
          seconds={twentyFourHour.seconds}
          onChange={(next) => {
            setTwentyFourHour(next);
          }}
        />
        <Text size="xs" tone="neutral">
          24h value: {padTwo(twentyFourHour.hours)}:{padTwo(twentyFourHour.minutes)}
        </Text>
      </Stack>
    </Stack>
  );
}

export const TwelveAndTwentyFourHour: Story = { render: () => <TwelveAndTwentyFourHourStory /> };

function WithSecondsAndCustomStepsStory(args: TimePickerProps): ReactElement {
  const [time, setTime] = useState({ hours: 16, minutes: 30, seconds: 20 });

  return (
    <Stack direction="vertical" gap="2">
      <TimePicker
        {...args}
        hourFormat="24"
        hours={time.hours}
        minutes={time.minutes}
        minuteStep={15}
        seconds={time.seconds}
        secondStep={10}
        showSeconds
        onChange={(next) => {
          setTime(next);
        }}
      />
      <Text size="sm" tone="neutral">
        Timestamp: {padTwo(time.hours)}:{padTwo(time.minutes)}:{padTwo(time.seconds)}
      </Text>
    </Stack>
  );
}

export const WithSecondsAndCustomSteps: Story = {
  render: (args) => <WithSecondsAndCustomStepsStory {...args} />,
};

export const DisabledAndTones: Story = {
  render: () => (
    <Stack direction="vertical" gap="4">
      <Stack direction="vertical" gap="4">
        <Text size="xs" weight="semibold">
          Disabled
        </Text>
        <TimePicker disabled hourFormat="12" hours={10} minutes={0} />
      </Stack>
      <Stack direction="horizontal" gap="4" wrap>
        {(["brand", "accent", "success", "warning", "danger"] as const).map((tone) => (
          <Stack key={tone} direction="vertical" gap="4">
            <Text size="xs" weight="semibold">
              {tone}
            </Text>
            <TimePicker hourFormat="24" hours={14} minutes={30} tone={tone} />
          </Stack>
        ))}
      </Stack>
    </Stack>
  ),
};
