import { useState } from "react";

import { Button, DateRangePicker, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement } from "react";

type DateRangePickerProps = ComponentProps<typeof DateRangePicker>;

type DateRangeValue = NonNullable<ComponentProps<typeof DateRangePicker>["value"]>;
type DateRangePresets = NonNullable<ComponentProps<typeof DateRangePicker>["presets"]>;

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

const FIRST_DAY_OPTIONS = [0, 1, 2, 3, 4, 5, 6] as const;

const SAMPLE_PRESETS: DateRangePresets = [
  { id: "last-7", label: "Last 7 Days", start: "2026-12-08", end: "2026-12-14" },
  { id: "sprint", label: "Current Sprint", start: "2026-12-01", end: "2026-12-14" },
  { id: "month", label: "December 2026", start: "2026-12-01", end: "2026-12-31" },
  { id: "holiday", label: "Holiday Window", start: "2026-12-21", end: "2026-12-28" },
];

const meta = {
  title: "Components/Temporal/DateRangePicker",
  component: DateRangePicker,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Start-to-end date range selector with quick-select range presets, live hover range preview, min/max constraints, and semantic color tones.",
      },
    },
  },
  argTypes: {
    value: {
      control: "object",
      description: "Controlled range value `{ start, end }` with ISO date strings or null.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "object",
      description: "Uncontrolled initial range value.",
      table: { category: "Content" },
    },
    presets: {
      control: "object",
      description: "Quick-select range presets displayed alongside the calendar.",
      table: { category: "Content" },
    },
    referenceDate: {
      control: "text",
      description: "Reference ISO date used to anchor the visible month.",
      table: { category: "Behavior" },
    },
    minDate: {
      control: "text",
      description: "Earliest selectable ISO date (YYYY-MM-DD).",
      table: { category: "Behavior" },
    },
    maxDate: {
      control: "text",
      description: "Latest selectable ISO date (YYYY-MM-DD).",
      table: { category: "Behavior" },
    },
    firstDayOfWeek: {
      control: "select",
      options: FIRST_DAY_OPTIONS,
      description: "Weekday index starting each row (0 = Sunday, 1 = Monday).",
      table: { category: "Behavior" },
    },
    disabled: {
      control: "boolean",
      description: "Disables interaction with the range picker.",
      table: { category: "State" },
    },
    tone: {
      control: "select",
      options: TONE_OPTIONS,
      description: "Semantic accent tone applied to range highlights.",
      table: { category: "Appearance" },
    },
    id: {
      control: "text",
      description: "DOM id attached to the range picker container.",
      table: { category: "Accessibility" },
    },
    testId: {
      control: "text",
      description: "Test identifier prefix attached to range picker elements.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "change",
      description: "Callback fired with the updated `{ start, end }` date range.",
      table: { category: "Events" },
    },
  },
  args: {
    defaultValue: { start: "2026-12-01", end: "2026-12-14" },
    referenceDate: "2026-12-14",
    firstDayOfWeek: 0,
    disabled: false,
    tone: "brand",
  },
} satisfies Meta<typeof DateRangePicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function ControlledWithPresetsStory(args: DateRangePickerProps): ReactElement {
  const [range, setRange] = useState<DateRangeValue>({ start: "2026-12-08", end: "2026-12-14" });

  return (
    <Stack direction="vertical" gap="3">
      <DateRangePicker
        {...args}
        defaultValue={undefined}
        presets={SAMPLE_PRESETS}
        value={range}
        onChange={(nextRange) => {
          setRange(nextRange);
        }}
      />
      <Stack direction="horizontal" gap="2">
        <Button
          emphasis="ghost"
          size="sm"
          onPress={() => {
            setRange({ start: null, end: null });
          }}
        >
          Clear Range
        </Button>
      </Stack>
      <Text size="sm" tone="neutral">
        Range: {range.start ?? "—"} to {range.end ?? "—"}
      </Text>
    </Stack>
  );
}

export const ControlledWithPresets: Story = {
  render: (args) => <ControlledWithPresetsStory {...args} />,
};

export const BoundedRange: Story = {
  args: {
    defaultValue: { start: "2026-12-10", end: "2026-12-18" },
    referenceDate: "2026-12-14",
    minDate: "2026-12-05",
    maxDate: "2026-12-26",
    firstDayOfWeek: 1,
  },
};

export const DisabledAndTones: Story = {
  render: () => (
    <Stack direction="vertical" gap="4">
      <Stack direction="vertical" gap="4">
        <Text size="xs" weight="semibold">
          Disabled
        </Text>
        <DateRangePicker
          defaultValue={{ start: "2026-12-01", end: "2026-12-14" }}
          disabled
          referenceDate="2026-12-14"
        />
      </Stack>
      <Stack direction="horizontal" gap="3" wrap>
        {(["brand", "accent", "success", "warning", "info"] as const).map((tone) => (
          <Stack key={tone} direction="vertical" gap="4">
            <Text size="xs" weight="semibold">
              {tone}
            </Text>
            <DateRangePicker
              defaultValue={{ start: "2026-12-05", end: "2026-12-12" }}
              referenceDate="2026-12-14"
              tone={tone}
            />
          </Stack>
        ))}
      </Stack>
    </Stack>
  ),
};
