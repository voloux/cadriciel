import { useState } from "react";

import { Badge, ScheduleView, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement } from "react";

type ScheduleViewProps = ComponentProps<typeof ScheduleView>;

type ScheduleEvents = ComponentProps<typeof ScheduleView>["events"];
type ScheduleEventItem = ScheduleEvents[number];
type ScheduleViewMode = NonNullable<ComponentProps<typeof ScheduleView>["view"]>;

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

const VIEW_MODE_OPTIONS = ["day", "week", "agenda"] as const;

const SAMPLE_EVENTS: ScheduleEvents = [
  {
    id: "standup",
    title: "Engineering Standup",
    subtitle: "Room A · 15m",
    startMinutes: 540,
    endMinutes: 570,
    dayIndex: 0,
    tone: "brand",
  },
  {
    id: "design-sync",
    title: "Design System Review",
    subtitle: "Figma + Storybook",
    startMinutes: 600,
    endMinutes: 690,
    dayIndex: 0,
    tone: "info",
  },
  {
    id: "incident-drill",
    title: "Failover Readiness Drill",
    subtitle: "SRE & Platform",
    startMinutes: 630,
    endMinutes: 720,
    dayIndex: 0,
    tone: "warning",
  },
  {
    id: "architecture",
    title: "API Contract Review",
    subtitle: "Core Platform",
    startMinutes: 600,
    endMinutes: 660,
    dayIndex: 1,
    tone: "secondary",
  },
  {
    id: "release-prep",
    title: "Release Readiness",
    subtitle: "v2.4 Cut",
    startMinutes: 780,
    endMinutes: 870,
    dayIndex: 2,
    tone: "success",
  },
  {
    id: "security-review",
    title: "Security Sign-Off",
    subtitle: "Auth & Tokens",
    startMinutes: 840,
    endMinutes: 930,
    dayIndex: 3,
    tone: "danger",
  },
  {
    id: "demo-day",
    title: "Sprint Demo",
    subtitle: "All Hands",
    startMinutes: 900,
    endMinutes: 990,
    dayIndex: 4,
    tone: "accent",
  },
];

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

const meta = {
  title: "Components/Temporal/ScheduleView",
  component: ScheduleView,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Day, week, and agenda timeline scheduler with overlap collision layout, current-time indicator line, interactive slot creation, and event tone coding.",
      },
    },
  },
  argTypes: {
    events: {
      control: "object",
      description: "Array of schedule events positioned by start/end minutes and day index.",
      table: { category: "Content" },
    },
    view: {
      control: "inline-radio",
      options: VIEW_MODE_OPTIONS,
      description: "Controlled schedule view mode (`day`, `week`, or `agenda`).",
      table: { category: "Appearance" },
    },
    defaultView: {
      control: "inline-radio",
      options: VIEW_MODE_OPTIONS,
      description: "Uncontrolled initial view mode.",
      table: { category: "Appearance" },
    },
    startHour: {
      control: { type: "number", min: 0, max: 22, step: 1 },
      description: "First visible hour in the timeline grid (0–23).",
      table: { category: "Behavior" },
    },
    endHour: {
      control: { type: "number", min: 1, max: 24, step: 1 },
      description: "Last visible hour in the timeline grid (1–24).",
      table: { category: "Behavior" },
    },
    slotHeight: {
      control: { type: "number", min: 24, max: 96, step: 4 },
      description: "Pixel height of each 1-hour row.",
      table: { category: "Appearance" },
    },
    snapIntervalMinutes: {
      control: { type: "number", min: 5, max: 60, step: 5 },
      description: "Snap increment in minutes for slot creation.",
      table: { category: "Behavior" },
    },
    currentTimeMinutes: {
      control: { type: "number", min: 0, max: 1439, step: 15 },
      description: "Minutes since midnight for the current-time indicator line.",
      table: { category: "Content" },
    },
    dayLabels: {
      control: "object",
      description: "Column header labels used in week view.",
      table: { category: "Content" },
    },
    tone: {
      control: "select",
      options: TONE_OPTIONS,
      description: "Default semantic tone for active controls and untoned events.",
      table: { category: "Appearance" },
    },
    id: {
      control: "text",
      description: "DOM id attached to the schedule view root element.",
      table: { category: "Accessibility" },
    },
    testId: {
      control: "text",
      description: "Test identifier prefix attached to schedule view elements.",
      table: { category: "Accessibility" },
    },
    onViewChange: {
      action: "viewChange",
      description: "Callback fired when switching between day, week, and agenda views.",
      table: { category: "Events" },
    },
    onSelectEvent: {
      action: "selectEvent",
      description: "Callback fired when an event block is clicked.",
      table: { category: "Events" },
    },
    onCreateSlot: {
      action: "createSlot",
      description: "Callback fired when an open timeline slot is activated to create a new event.",
      table: { category: "Events" },
    },
  },
  args: {
    events: SAMPLE_EVENTS,
    defaultView: "day",
    startHour: 8,
    endHour: 18,
    slotHeight: 48,
    snapIntervalMinutes: 15,
    currentTimeMinutes: 645,
    dayLabels: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    tone: "brand",
  },
} satisfies Meta<typeof ScheduleView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WeekViewWithOverlaps: Story = {
  args: {
    events: SAMPLE_EVENTS,
    defaultView: "week",
    startHour: 8,
    endHour: 18,
    slotHeight: 44,
    currentTimeMinutes: 690,
    dayLabels: ["Mon 14", "Tue 15", "Wed 16", "Thu 17", "Fri 18"],
  },
};

function InteractiveCreationAndSelectionStory(args: ScheduleViewProps): ReactElement {
  const [view, setView] = useState<ScheduleViewMode>("day");
  const [events, setEvents] = useState<readonly ScheduleEventItem[]>(SAMPLE_EVENTS.slice(0, 4));
  const [selectedEvent, setSelectedEvent] = useState<ScheduleEventItem | null>(null);

  return (
    <Stack direction="vertical" gap="3">
      <Stack direction="horizontal" gap="2" wrap>
        <Text size="sm" tone="neutral">
          Click an event to inspect it, or click an open slot to create a new event.
        </Text>
        {selectedEvent !== null ? (
          <Badge tone={selectedEvent.tone ?? "brand"}>
            Selected: {selectedEvent.title} ({formatMinutes(selectedEvent.startMinutes)}–
            {formatMinutes(selectedEvent.endMinutes)})
          </Badge>
        ) : null}
      </Stack>
      <ScheduleView
        {...args}
        defaultView={undefined}
        events={events}
        view={view}
        onCreateSlot={(slot) => {
          const created: ScheduleEventItem = {
            id: `custom-${String(events.length + 1)}`,
            title: `New Block #${String(events.length + 1)}`,
            subtitle: "Created from slot",
            startMinutes: slot.startMinutes,
            endMinutes: slot.endMinutes,
            dayIndex: slot.dayIndex,
            tone: "success",
          };
          setEvents((prev) => [...prev, created]);
          setSelectedEvent(created);
        }}
        onSelectEvent={(event) => {
          setSelectedEvent(event);
        }}
        onViewChange={(nextView) => {
          setView(nextView);
        }}
      />
    </Stack>
  );
}

export const InteractiveCreationAndSelection: Story = {
  render: (args) => <InteractiveCreationAndSelectionStory {...args} />,
};

export const AgendaViewAndEmptyState: Story = {
  render: () => (
    <Stack direction="vertical" gap="5">
      <Stack direction="vertical" gap="6">
        <Text size="xs" weight="semibold">
          Agenda View
        </Text>
        <ScheduleView defaultView="agenda" events={SAMPLE_EVENTS} />
      </Stack>
      <Stack direction="vertical" gap="6">
        <Text size="xs" weight="semibold">
          Empty Schedule
        </Text>
        <ScheduleView defaultView="agenda" events={[]} />
      </Stack>
    </Stack>
  ),
};
