import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Badge, Button, Calendar, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement } from "react";

type CalendarProps = ComponentProps<typeof Calendar>;

type CalendarEvents = NonNullable<ComponentProps<typeof Calendar>["events"]>;
type CalendarView = NonNullable<ComponentProps<typeof Calendar>["view"]>;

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

const VIEW_OPTIONS = ["month", "year", "decade"] as const;
const FIRST_DAY_OPTIONS = [0, 1, 2, 3, 4, 5, 6] as const;

const SAMPLE_EVENTS: CalendarEvents = [
  { date: "2026-12-04", tone: "info", label: "Design critique" },
  { date: "2026-12-10", tone: "warning", label: "Release freeze" },
  { date: "2026-12-14", tone: "brand", label: "Sprint demo" },
  { date: "2026-12-14", tone: "success", label: "QA sign-off" },
  { date: "2026-12-18", tone: "danger", label: "Security audit" },
  { date: "2026-12-22", tone: "secondary", label: "Team offsite" },
];

function isWeekendIsoDate(isoDate: string): boolean {
  const parts = isoDate.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dayOfWeek = new Date(Date.UTC(year, month, day)).getUTCDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
}

const meta = {
  title: "Components/Temporal/Calendar",
  component: Calendar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Interactive month/year/decade calendar grid supporting event markers, range highlighting, weekend/date disabling, today ring indicator, and a one-click Jump to Today footer action.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled selected ISO date (YYYY-MM-DD) or null.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Uncontrolled initial selected ISO date.",
      table: { category: "Content" },
    },
    year: {
      control: { type: "number", min: 1970, max: 2100, step: 1 },
      description: "Visible calendar year.",
      table: { category: "Content" },
    },
    month: {
      control: { type: "number", min: 0, max: 11, step: 1 },
      description: "Zero-indexed visible month (0 = January, 11 = December).",
      table: { category: "Content" },
    },
    view: {
      control: "inline-radio",
      options: VIEW_OPTIONS,
      description: "Controlled drill-down view mode.",
      table: { category: "Appearance" },
    },
    defaultView: {
      control: "inline-radio",
      options: VIEW_OPTIONS,
      description: "Uncontrolled initial view mode.",
      table: { category: "Appearance" },
    },
    firstDayOfWeek: {
      control: "select",
      options: FIRST_DAY_OPTIONS,
      description: "Weekday index starting each row (0 = Sunday, 1 = Monday).",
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
    disabledDates: {
      control: "object",
      description: "Specific ISO dates disabled from selection.",
      table: { category: "Behavior" },
    },
    events: {
      control: "object",
      description: "Event marker dots rendered beneath matching dates.",
      table: { category: "Content" },
    },
    rangeStart: {
      control: "text",
      description: "ISO start date for highlighted range display.",
      table: { category: "Content" },
    },
    rangeEnd: {
      control: "text",
      description: "ISO end date for highlighted range display.",
      table: { category: "Content" },
    },
    hoverDate: {
      control: "text",
      description: "ISO date currently hovered for range preview.",
      table: { category: "State" },
    },
    todayDate: {
      control: "text",
      description:
        "Override ISO date highlighted with the today indicator ring and used by Jump to Today.",
      table: { category: "Behavior" },
    },
    showTodayButton: {
      control: "boolean",
      description: "Renders a footer Today button that jumps to and selects todayDate.",
      table: { category: "Behavior" },
    },
    tone: {
      control: "select",
      options: TONE_OPTIONS,
      description: "Semantic accent tone for selection and range highlights.",
      table: { category: "Appearance" },
    },
    hideHeader: {
      control: "boolean",
      description: "Hides the month/year navigation header.",
      table: { category: "Appearance" },
    },
    id: {
      control: "text",
      description: "DOM id attached to the calendar root element.",
      table: { category: "Accessibility" },
    },
    testId: {
      control: "text",
      description: "Test identifier prefix attached to calendar controls.",
      table: { category: "Accessibility" },
    },
    isDateDisabled: { table: { disable: true } },
    onSelectDate: {
      action: "selectDate",
      description: "Callback fired with the selected ISO date string.",
      table: { category: "Events" },
    },
    onHoverDate: {
      action: "hoverDate",
      description: "Callback fired when hovering a date cell during range selection.",
      table: { category: "Events" },
    },
    onMonthChange: {
      action: "monthChange",
      description: "Callback fired when navigating to a different month or year.",
      table: { category: "Events" },
    },
    onViewChange: {
      action: "viewChange",
      description: "Callback fired when switching between month, year, and decade views.",
      table: { category: "Events" },
    },
  },
  args: {
    year: 2026,
    month: 11,
    defaultValue: "2026-12-14",
    defaultView: "month",
    firstDayOfWeek: 0,
    todayDate: "2026-12-15",
    showTodayButton: false,
    tone: "brand",
    hideHeader: false,
  },
} satisfies Meta<typeof Calendar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function WithEventMarkersStory(args: CalendarProps): ReactElement {
  const [selectedDate, setSelectedDate] = useState<string | null>("2026-12-14");
  const matchingEvents = SAMPLE_EVENTS.filter((event) => event.date === selectedDate);

  return (
    <Stack direction="vertical" gap="3">
      <Calendar
        {...args}
        defaultValue={undefined}
        events={SAMPLE_EVENTS}
        month={11}
        value={selectedDate}
        year={2026}
        onSelectDate={(isoDate) => {
          setSelectedDate(isoDate);
        }}
      />
      <Stack direction="horizontal" gap="2" wrap>
        <Text size="sm" weight="semibold">
          {selectedDate ?? "No date selected"}:
        </Text>
        {matchingEvents.length > 0 ? (
          matchingEvents.map((event) => (
            <Badge key={`${event.date}-${event.label ?? "event"}`} tone={event.tone ?? "brand"}>
              {event.label ?? "Event"}
            </Badge>
          ))
        ) : (
          <Text size="sm" tone="neutral">
            No scheduled events
          </Text>
        )}
      </Stack>
    </Stack>
  );
}

export const WithEventMarkers: Story = { render: (args) => <WithEventMarkersStory {...args} /> };

export const BoundedAndDisabledWeekends: Story = {
  args: {
    year: 2026,
    month: 11,
    defaultValue: "2026-12-14",
    minDate: "2026-12-01",
    maxDate: "2026-12-31",
    firstDayOfWeek: 1,
    disabledDates: ["2026-12-24", "2026-12-25"],
    isDateDisabled: isWeekendIsoDate,
  },
};

function RangePreviewAndViewsStory(args: CalendarProps): ReactElement {
  const [view, setView] = useState<CalendarView>("month");
  const [rangeStart, setRangeStart] = useState<string | null>("2026-12-08");
  const [rangeEnd, setRangeEnd] = useState<string | null>("2026-12-16");
  const [hoverDate, setHoverDate] = useState<string | null>(null);

  const handleSelectDate = (isoDate: string): void => {
    if (rangeStart === null || rangeEnd !== null) {
      setRangeStart(isoDate);
      setRangeEnd(null);
      return;
    }
    if (isoDate < rangeStart) {
      setRangeEnd(rangeStart);
      setRangeStart(isoDate);
      return;
    }
    setRangeEnd(isoDate);
  };

  return (
    <Stack direction="vertical" gap="3">
      <Stack direction="horizontal" gap="2">
        {VIEW_OPTIONS.map((option) => (
          <Button
            key={option}
            emphasis={view === option ? "solid" : "outline"}
            size="sm"
            onPress={() => {
              setView(option);
            }}
          >
            {option}
          </Button>
        ))}
      </Stack>
      <Calendar
        {...args}
        defaultValue={undefined}
        defaultView={undefined}
        hoverDate={hoverDate}
        month={11}
        rangeEnd={rangeEnd}
        rangeStart={rangeStart}
        view={view}
        year={2026}
        onHoverDate={(isoDate) => {
          setHoverDate(isoDate);
        }}
        onSelectDate={handleSelectDate}
        onViewChange={(nextView) => {
          setView(nextView);
        }}
      />
      <Text size="sm" tone="neutral">
        Range: {rangeStart ?? "—"} to {rangeEnd ?? "—"}
      </Text>
    </Stack>
  );
}

export const RangePreviewAndViews: Story = {
  render: (args) => <RangePreviewAndViewsStory {...args} />,
};

function TodayButtonStory(args: CalendarProps): ReactElement {
  const [selectedDate, setSelectedDate] = useState<string | null>("2026-12-10");

  return (
    <Stack direction="vertical" gap="3">
      <Calendar
        {...args}
        defaultValue={undefined}
        month={11}
        showTodayButton
        todayDate="2026-12-15"
        tone="accent"
        value={selectedDate}
        year={2026}
        onSelectDate={(isoDate) => {
          setSelectedDate(isoDate);
        }}
      />
      <Text size="sm" tone="neutral">
        Selected date: {selectedDate ?? "None"}
      </Text>
    </Stack>
  );
}

export const TodayButtonAndAccentTone: Story = {
  render: (args) => <TodayButtonStory {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const dec18Cell = canvas.getByRole("gridcell", { name: "2026-12-18" });
    await userEvent.click(dec18Cell);
    await expect(canvas.getByText("Selected date: 2026-12-18")).toBeTruthy();

    const todayButton = canvas.getByRole("button", { name: "Jump to today" });
    await userEvent.click(todayButton);
    await expect(canvas.getByText("Selected date: 2026-12-15")).toBeTruthy();
  },
};
