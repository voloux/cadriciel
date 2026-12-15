import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Button, DatePicker, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement } from "react";

type DatePickerProps = ComponentProps<typeof DatePicker>;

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

const SAMPLE_PRESETS = [
  { label: "Today", value: "2026-12-14" },
  { label: "Tomorrow", value: "2026-12-15" },
  { label: "Next Week", value: "2026-12-21" },
  { label: "Year End", value: "2026-12-31" },
] as const;

const meta = {
  title: "Components/Temporal/DatePicker",
  component: DatePicker,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Single-date text input and popover calendar supporting min/max bounds, disabled dates, configurable week start, quick-select date presets, and semantic tones.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled ISO date string (YYYY-MM-DD) or null.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Uncontrolled initial ISO date string (YYYY-MM-DD).",
      table: { category: "Content" },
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
    disabledDates: {
      control: "object",
      description: "List of specific ISO dates that cannot be selected.",
      table: { category: "Behavior" },
    },
    presets: {
      control: "object",
      description: "Quick-select date preset chips rendered inside the calendar popover.",
      table: { category: "Content" },
    },
    firstDayOfWeek: {
      control: "select",
      options: FIRST_DAY_OPTIONS,
      description: "Weekday index starting each calendar row (0 = Sunday, 1 = Monday).",
      table: { category: "Behavior" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown when no date is selected.",
      table: { category: "Content" },
    },
    todayDate: {
      control: "text",
      description: "Override for the highlighted today ISO date.",
      table: { category: "Behavior" },
    },
    disabled: {
      control: "boolean",
      description: "Disables interaction with the picker.",
      table: { category: "State" },
    },
    readOnly: {
      control: "boolean",
      description: "Prevents editing while keeping the field focusable.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label for the date input.",
      table: { category: "Accessibility" },
    },
    tone: {
      control: "select",
      options: TONE_OPTIONS,
      description: "Semantic accent tone applied to active and selected states.",
      table: { category: "Appearance" },
    },
    id: {
      control: "text",
      description: "DOM id attached to the date picker input.",
      table: { category: "Accessibility" },
    },
    testId: {
      control: "text",
      description: "Test identifier prefix attached to date picker elements.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "change",
      description: "Callback fired with the newly selected ISO date string or null.",
      table: { category: "Events" },
    },
  },
  args: {
    defaultValue: "2026-12-14",
    todayDate: "2026-12-14",
    placeholder: "Select a date",
    firstDayOfWeek: 0,
    disabled: false,
    readOnly: false,
    tone: "brand",
    ariaLabel: "Event date",
  },
} satisfies Meta<typeof DatePicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function ControlledSelectionStory(args: DatePickerProps): ReactElement {
  const [selectedDate, setSelectedDate] = useState<string | null>("2026-12-14");

  return (
    <Stack direction="vertical" gap="3">
      <DatePicker
        {...args}
        defaultValue={undefined}
        value={selectedDate}
        onChange={(nextDate) => {
          setSelectedDate(nextDate);
        }}
      />
      <Stack direction="horizontal" gap="2">
        <Button
          emphasis="outline"
          size="sm"
          onPress={() => {
            setSelectedDate("2026-12-14");
          }}
        >
          Today
        </Button>
        <Button
          emphasis="outline"
          size="sm"
          onPress={() => {
            setSelectedDate("2026-12-21");
          }}
        >
          Next Week
        </Button>
        <Button
          emphasis="ghost"
          size="sm"
          onPress={() => {
            setSelectedDate(null);
          }}
        >
          Clear
        </Button>
      </Stack>
      <Text size="sm" tone="neutral">
        Selected ISO date: {selectedDate ?? "None"}
      </Text>
    </Stack>
  );
}

export const ControlledSelection: Story = {
  render: (args) => <ControlledSelectionStory {...args} />,
};

export const MinMaxAndDisabledDates: Story = {
  args: {
    defaultValue: "2026-12-14",
    minDate: "2026-12-05",
    maxDate: "2026-12-24",
    disabledDates: ["2026-12-10", "2026-12-15", "2026-12-20"],
    firstDayOfWeek: 1,
    todayDate: "2026-12-14",
    placeholder: "Dec 5–24, 2026",
  },
};

export const StatesAndTones: Story = {
  render: () => (
    <Stack direction="vertical" gap="4">
      <Stack direction="horizontal" gap="3" wrap>
        <Stack direction="vertical" gap="4">
          <Text size="xs" weight="semibold">
            Disabled
          </Text>
          <DatePicker ariaLabel="Disabled event date" defaultValue="2026-12-14" disabled />
        </Stack>
        <Stack direction="vertical" gap="4">
          <Text size="xs" weight="semibold">
            Read-Only
          </Text>
          <DatePicker ariaLabel="Read-only event date" defaultValue="2026-12-14" readOnly />
        </Stack>
      </Stack>
      <Stack direction="horizontal" gap="3" wrap>
        {(["brand", "accent", "success", "warning", "danger", "info"] as const).map((tone) => (
          <Stack key={tone} direction="vertical" gap="4">
            <Text size="xs" weight="semibold">
              {tone}
            </Text>
            <DatePicker
              ariaLabel={`${tone} tone date`}
              defaultValue="2026-12-14"
              todayDate="2026-12-14"
              tone={tone}
            />
          </Stack>
        ))}
      </Stack>
    </Stack>
  ),
};

function QuickDatePresetsStory(args: DatePickerProps): ReactElement {
  const [selectedDate, setSelectedDate] = useState<string | null>("2026-12-14");

  return (
    <Stack direction="vertical" gap="3">
      <DatePicker
        {...args}
        ariaLabel="Release target date"
        defaultValue={undefined}
        presets={SAMPLE_PRESETS}
        todayDate="2026-12-14"
        tone="accent"
        value={selectedDate}
        onChange={(nextDate) => {
          setSelectedDate(nextDate);
        }}
      />
      <Text size="sm" tone="neutral">
        Selected preset date: {selectedDate ?? "None"}
      </Text>
    </Stack>
  );
}

export const QuickDatePresets: Story = {
  render: (args) => <QuickDatePresetsStory {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggleButton = canvas.getByRole("button", { name: "Toggle calendar" });
    await userEvent.click(toggleButton);
    const nextWeekPreset = canvas.getByRole("button", { name: "Next Week" });
    await userEvent.click(nextWeekPreset);
    await expect(canvas.getByText("Selected preset date: 2026-12-21")).toBeTruthy();
  },
};
