"use client";

import {
  Button,
  Calendar,
  Card,
  DatePicker,
  DateRangePicker,
  DurationPicker,
  Grid,
  Heading,
  ScheduleView,
  Stack,
  Stepper,
  Text,
  TimePicker,
  Timeline,
} from "@voloux/ui";
import { useMvcController } from "@voloux/ui/core";

import { SitePlanningSectionController } from "../controllers/site_planning_section_controller.ts";

import type { ReactElement } from "react";

import type { SitePlanningSectionProps } from "../types/site_planning_section_props.ts";
import type { SitePlanningSectionState } from "../types/site_planning_section_state.ts";

export function SitePlanningSection({ onNotify }: SitePlanningSectionProps): ReactElement {
  const [state, controller] = useMvcController<
    SitePlanningSectionState,
    SitePlanningSectionController
  >(() => new SitePlanningSectionController());

  return (
    <section id="planning" aria-label="Release planning and team schedule">
      <Stack gap="4">
        <Stack gap="1">
          <Heading level={2}>Release Planning & Team Calendar</Heading>
          <Text size="sm" muted>
            Coordinate launch milestones, maintenance windows, and regional schedules. Adjust{" "}
            <strong>First Day Of Week</strong> or <strong>Scrubbing</strong> on the left to test
            temporal controls live.
          </Text>
        </Stack>

        <Card
          header="Launch Readiness Pipeline"
          footer={
            <Stack direction="horizontal" justify="between" align="center" wrap gap="2">
              <Button
                size="sm"
                emphasis="outline"
                disabled={state.activeStep === 0}
                onPress={() => {
                  controller.previousStage();
                }}
              >
                Previous Stage
              </Button>
              <Button
                size="sm"
                onPress={() => {
                  controller.advanceStage(onNotify);
                }}
              >
                {state.activeStep === 3 ? "Restart Pipeline" : "Advance Stage"}
              </Button>
            </Stack>
          }
        >
          <Stepper
            steps={[
              { id: "spec", label: "Design Spec" },
              { id: "audit", label: "Contrast Audit" },
              { id: "canary", label: "Canary Rollout" },
              { id: "ga", label: "General Availability" },
            ]}
            activeStep={state.activeStep}
          />
        </Card>

        <Grid minColumnWidth={300} gap="4">
          <Card header="Monthly Release Calendar">
            <Calendar year={2026} month={11} />
          </Card>

          <Card header="Maintenance Window Controls">
            <Stack gap="4">
              <Stack gap="1">
                <Text size="xs" weight="semibold" muted>
                  Target Release Date
                </Text>
                <DatePicker defaultValue="2026-12-18" />
              </Stack>
              <Stack gap="1">
                <Text size="xs" weight="semibold" muted>
                  Freeze Window Range
                </Text>
                <DateRangePicker defaultValue={{ start: "2026-12-15", end: "2026-12-22" }} />
              </Stack>
              <Grid minColumnWidth={160} gap="3">
                <Stack gap="1">
                  <Text size="xs" weight="semibold" muted>
                    Cutover Time
                  </Text>
                  <TimePicker />
                </Stack>
                <Stack gap="1">
                  <Text size="xs" weight="semibold" muted>
                    Rollout Duration
                  </Text>
                  <DurationPicker defaultTotalSeconds={1800} />
                </Stack>
              </Grid>
            </Stack>
          </Card>
        </Grid>

        <Grid minColumnWidth={300} gap="4">
          <Card header="Daily Team Schedule">
            <ScheduleView
              defaultView="agenda"
              events={[
                {
                  id: "ev-1",
                  title: "Design Token Sync",
                  subtitle: "Studio Room A · 30m",
                  startMinutes: 570,
                  endMinutes: 600,
                  dayIndex: 0,
                  tone: "brand",
                },
                {
                  id: "ev-2",
                  title: "APCA Contrast Review",
                  subtitle: "Accessibility Guild · 45m",
                  startMinutes: 660,
                  endMinutes: 705,
                  dayIndex: 0,
                  tone: "info",
                },
                {
                  id: "ev-3",
                  title: "Production Canary Cutover",
                  subtitle: "Platform SRE · 60m",
                  startMinutes: 840,
                  endMinutes: 900,
                  dayIndex: 0,
                  tone: "success",
                },
              ]}
            />
          </Card>

          <Card header="Milestone Timeline">
            <Timeline
              items={[
                {
                  id: "t1",
                  title: "v3.4 Config Contract Frozen",
                  description: "All 16 presets verified against strict APCA thresholds.",
                  timestamp: "09:00 UTC",
                  status: "completed",
                },
                {
                  id: "t2",
                  title: "Edge Regions Synced",
                  description: "Compiled CSS & native modules distributed to 4 clusters.",
                  timestamp: "11:30 UTC",
                  status: "completed",
                },
                {
                  id: "t3",
                  title: "Canary Traffic Shift (25%)",
                  description: "Monitoring P99 latency and error budget across US-East.",
                  timestamp: "14:15 UTC",
                  status: "active",
                },
                {
                  id: "t4",
                  title: "Global Rollout Announcement",
                  description: "Publish release notes and changelog digest.",
                  timestamp: "17:00 UTC",
                  status: "upcoming",
                },
              ]}
            />
          </Card>
        </Grid>
      </Stack>
    </section>
  );
}
