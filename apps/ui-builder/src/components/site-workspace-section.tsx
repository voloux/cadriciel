"use client";

import { useState } from "react";

import {
  Alert,
  Badge,
  Button,
  Card,
  ChartSuite,
  EmptyState,
  Grid,
  Heading,
  Icon,
  KeyValueList,
  NavigationRail,
  ProgressBar,
  ProgressRing,
  Sidebar,
  Skeleton,
  Spinner,
  SplitPane,
  Stack,
  StatCard,
  Surface,
  Tabs,
  Text,
} from "@voloux/ui";

import type { ComponentProps, ReactElement } from "react";

import type { SiteWorkspaceSectionProps } from "../types/site-workspace-section-props";

type ChartSeries = ComponentProps<typeof ChartSuite>["series"][number];
type SidebarSections = ComponentProps<typeof Sidebar>["sections"];
type KeyValueItems = ComponentProps<typeof KeyValueList>["items"];

const REVENUE_SERIES: readonly ChartSeries[] = [
  {
    id: "mrr",
    label: "Recurring Revenue ($k)",
    data: [
      { label: "Jul", value: 128, x: 1 },
      { label: "Aug", value: 142, x: 2 },
      { label: "Sep", value: 156, x: 3 },
      { label: "Oct", value: 169, x: 4 },
      { label: "Nov", value: 184, x: 5 },
      { label: "Dec", value: 204, x: 6 },
    ],
  },
  {
    id: "active-seats",
    label: "Active Seats (k)",
    data: [
      { label: "Jul", value: 84, x: 1 },
      { label: "Aug", value: 93, x: 2 },
      { label: "Sep", value: 105, x: 3 },
      { label: "Oct", value: 118, x: 4 },
      { label: "Nov", value: 132, x: 5 },
      { label: "Dec", value: 149, x: 6 },
    ],
  },
];

const REGION_LOAD_SERIES: readonly ChartSeries[] = [
  {
    id: "nodes",
    label: "Edge Throughput (req/s)",
    data: [
      { label: "US-East", value: 76, x: 1 },
      { label: "EU-Central", value: 64, x: 2 },
      { label: "AP-East", value: 52, x: 3 },
      { label: "US-West", value: 49, x: 4 },
    ],
  },
];

const WORKSPACE_SIDEBAR_SECTIONS: SidebarSections = [
  {
    id: "core",
    title: "Control Plane",
    collapsible: true,
    defaultOpen: true,
    items: [
      { id: "analytics", label: "Analytics", icon: <Icon name="graph-up" size="sm" /> },
      {
        id: "clusters",
        label: "Edge Clusters",
        icon: <Icon name="hdd-network" size="sm" />,
        badge: 4,
      },
      { id: "health", label: "System Health", icon: <Icon name="heart-pulse" size="sm" /> },
    ],
  },
  {
    id: "shortcuts",
    title: "Jump To Hub",
    collapsible: true,
    defaultOpen: true,
    items: [
      { id: "operations", label: "Operations & Board", icon: <Icon name="kanban" size="sm" /> },
      { id: "planning", label: "Release Schedule", icon: <Icon name="calendar3" size="sm" /> },
      { id: "forms", label: "Account Settings", icon: <Icon name="sliders" size="sm" /> },
    ],
  },
];

const CLUSTER_METADATA: KeyValueItems = [
  {
    key: "cluster",
    label: "Primary Region",
    value: "ns-prod-us-east-01",
    badge: "Healthy",
    badgeTone: "success",
    copyable: true,
    copyValue: "ns-prod-us-east-01",
  },
  {
    key: "failover",
    label: "Failover Region",
    value: "eu-central-1 (Frankfurt)",
    badge: "Warm",
    badgeTone: "info",
  },
  {
    key: "version",
    label: "Edge Runtime",
    value: "v3.4.2-stable",
    badge: "Current",
    badgeTone: "brand",
  },
  { key: "sla", label: "30-Day Uptime", value: "99.996%", badge: "SLA Met", badgeTone: "success" },
];

export function SiteWorkspaceSection({
  onNotify,
  onJumpToSection,
}: SiteWorkspaceSectionProps): ReactElement {
  const [railId, setRailId] = useState("analytics");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState("analytics");
  const [syncingPreview, setSyncingPreview] = useState(false);

  const handleNavChange = (id: string): void => {
    if (id === "operations" || id === "planning" || id === "forms") {
      onJumpToSection(id);
      return;
    }
    setRailId(id);
    setActiveTab(id);
  };

  return (
    <section id="workspace" aria-label="Interactive product workspace">
      <Stack gap="4">
        <Stack direction="horizontal" align="center" justify="between" wrap gap="3">
          <Stack gap="1">
            <Heading level={2}>Live Product Workspace</Heading>
            <Text size="sm" muted>
              Real-time analytics, resizable split panes, quota meters, and multi-region telemetry.
            </Text>
          </Stack>
          <Badge label="4 Regions Online" tone="success" />
        </Stack>

        <Grid minColumnWidth={210} gap="4">
          <StatCard
            label="Monthly Recurring Revenue"
            value="$204,800"
            delta="+18.4%"
            deltaTone="success"
            baseline="vs. $172,950 prior 30d"
            sparklineData={[128, 139, 151, 163, 174, 188, 196, 205]}
            sparklineLabel="MRR trend"
          />
          <StatCard
            label="Active Team Workspaces"
            value="14,920"
            delta="+11.2%"
            deltaTone="success"
            baseline="across 38 countries"
            sparklineData={[10_200, 11_000, 11_800, 12_400, 13_100, 13_800, 14_350, 14_920]}
            sparklineLabel="Active workspaces trend"
          />
          <StatCard
            label="P99 Global Latency"
            value="16.2 ms"
            delta="-4.1 ms"
            deltaTone="info"
            baseline="target < 25 ms"
            sparklineData={[24, 22.8, 21.1, 20.3, 19.2, 18.1, 17, 16.2]}
            sparklineLabel="P99 latency trend"
          />
          <StatCard
            label="Contrast Compliance"
            value="100%"
            delta="WCAG + APCA"
            deltaTone="success"
            baseline="automated token guard"
            sparklineData={[98, 99, 99, 100, 100, 100, 100, 100]}
            sparklineLabel="Contrast compliance trend"
          />
        </Grid>

        <Surface tier="recessed" radius="lg" padding="0" style={{ overflow: "hidden" }}>
          <div style={{ display: "flex", minHeight: 520, flexWrap: "wrap" }}>
            <div style={{ display: "flex", flexShrink: 0 }}>
              <NavigationRail
                items={[
                  { id: "analytics", label: "Metrics", icon: <Icon name="graph-up" size="sm" /> },
                  { id: "clusters", label: "Clusters", icon: <Icon name="cpu" size="sm" /> },
                  { id: "health", label: "Health", icon: <Icon name="shield-check" size="sm" /> },
                ]}
                activeId={railId}
                onSelect={handleNavChange}
              />
              <Sidebar
                ariaLabel="Workspace navigation"
                sections={WORKSPACE_SIDEBAR_SECTIONS}
                activeId={railId}
                onSelect={handleNavChange}
                collapsed={sidebarCollapsed}
                onCollapsedChange={setSidebarCollapsed}
                showCollapseToggle
                width={216}
                collapsedWidth={64}
                header={
                  <Stack direction="horizontal" align="center" gap="2">
                    <Icon name="compass-fill" size="sm" tone="brand" />
                    {sidebarCollapsed ? undefined : (
                      <Text size="sm" weight="semibold">
                        Northstar Cloud
                      </Text>
                    )}
                  </Stack>
                }
                footer={
                  sidebarCollapsed ? undefined : (
                    <Surface tier="raised" radius="md" padding="3">
                      <Stack gap="2">
                        <Stack direction="horizontal" justify="between" align="center">
                          <Text size="xs" weight="semibold">
                            Compute Quota
                          </Text>
                          <Badge label="76%" tone="brand" />
                        </Stack>
                        <ProgressBar value={76} size="sm" tone="brand" ariaLabel="Compute quota" />
                      </Stack>
                    </Surface>
                  )
                }
              />
            </div>

            <div style={{ flex: 1, minWidth: 280, padding: 20 }}>
              <Stack gap="4">
                <Alert
                  tone="info"
                  title="Edge telemetry stream synchronized"
                  description="All four regional control planes are operating within SLA budgets. Drag the split handle below to test resizing physics."
                />

                <Tabs
                  ariaLabel="Workspace telemetry views"
                  value={activeTab}
                  onChange={(next) => {
                    setActiveTab(next);
                    setRailId(next);
                  }}
                  items={[
                    {
                      value: "analytics",
                      label: "Telemetry",
                      icon: <Icon name="graph-up" size="sm" />,
                      content: (
                        <div style={{ paddingTop: 14 }}>
                          <SplitPane
                            style={{ minHeight: 310 }}
                            primary={
                              <Surface tier="raised" radius="md" padding="4">
                                <ChartSuite
                                  type="area"
                                  title="Revenue & Seat Velocity"
                                  series={REVENUE_SERIES}
                                  height={220}
                                  showLegend
                                  showDataTableToggle
                                  ariaLabel="Revenue and active seat velocity chart"
                                />
                              </Surface>
                            }
                            secondary={
                              <Surface tier="raised" radius="md" padding="4">
                                <Stack gap="4">
                                  <Stack direction="horizontal" align="center" justify="between">
                                    <Text size="sm" weight="semibold">
                                      Cluster Health & SLA
                                    </Text>
                                    <ProgressRing value={94} size={48} tone="success" />
                                  </Stack>
                                  <ProgressBar
                                    value={82}
                                    tone="brand"
                                    ariaLabel="Edge cache hit ratio"
                                  />
                                  <KeyValueList
                                    items={CLUSTER_METADATA}
                                    columns={1}
                                    dividers
                                    ariaLabel="Cluster metadata"
                                  />
                                </Stack>
                              </Surface>
                            }
                          />
                        </div>
                      ),
                    },
                    {
                      value: "clusters",
                      label: "Regional Load",
                      icon: <Icon name="cpu" size="sm" />,
                      content: (
                        <div style={{ paddingTop: 14 }}>
                          <Surface tier="raised" radius="md" padding="4">
                            <ChartSuite
                              type="bar"
                              title="Regional Edge Throughput"
                              series={REGION_LOAD_SERIES}
                              height={240}
                              showLegend
                              showDataTableToggle
                              ariaLabel="Regional edge throughput bar chart"
                            />
                          </Surface>
                        </div>
                      ),
                    },
                    {
                      value: "health",
                      label: "Diagnostics",
                      icon: <Icon name="shield-check" size="sm" />,
                      content: (
                        <div style={{ paddingTop: 14 }}>
                          <Grid minColumnWidth={240} gap="4">
                            <Card header="Active Background Workers">
                              <Stack gap="3">
                                <Stack direction="horizontal" align="center" gap="3">
                                  <Spinner size="sm" />
                                  <Text size="sm">
                                    Reconciling token snapshots across 4 regions...
                                  </Text>
                                </Stack>
                                <ProgressBar
                                  value={88}
                                  tone="success"
                                  ariaLabel="Snapshot sync progress"
                                />
                              </Stack>
                            </Card>
                            <Card header="Archived Incidents">
                              <EmptyState
                                title="No active incidents"
                                description="All regional probes are green for the past 14 days."
                                primaryAction={
                                  <Button
                                    size="sm"
                                    onPress={() => {
                                      onNotify(
                                        "Synthetic Probe Triggered",
                                        "All 4 edge probes responded in < 18 ms.",
                                        "success",
                                      );
                                    }}
                                  >
                                    Run Health Probe
                                  </Button>
                                }
                              />
                            </Card>
                          </Grid>
                        </div>
                      ),
                    },
                  ]}
                />

                {/* Always-visible compact loading & empty-state preview strip */}
                <Grid minColumnWidth={260} gap="4">
                  <Card
                    header={
                      <Stack direction="horizontal" align="center" justify="between">
                        <Stack direction="horizontal" align="center" gap="2">
                          <Spinner size="sm" />
                          <Text size="sm" weight="semibold">
                            Live Sync Buffer
                          </Text>
                        </Stack>
                        <Button
                          size="sm"
                          emphasis="soft"
                          onPress={() => {
                            setSyncingPreview((prev) => !prev);
                            onNotify(
                              "Buffer View Toggled",
                              "Switched live skeleton placeholder preview.",
                              "info",
                            );
                          }}
                        >
                          {syncingPreview ? "Show Loaded" : "Simulate Load"}
                        </Button>
                      </Stack>
                    }
                  >
                    <Stack gap="3">
                      <Skeleton variant="text" lines={2} />
                      <Stack direction="horizontal" align="center" justify="between">
                        <Text size="xs" muted>
                          {syncingPreview
                            ? "Streaming incremental shards..."
                            : "Placeholder shimmer reflects active surface & radius tokens."}
                        </Text>
                        <ProgressRing value={syncingPreview ? 42 : 91} size={36} tone="brand" />
                      </Stack>
                    </Stack>
                  </Card>

                  <Card header="Saved Alert Rules">
                    <EmptyState
                      title="All clear — zero muted alerts"
                      description="Create an automated threshold rule when latency or error budgets shift."
                      primaryAction={
                        <Button
                          size="sm"
                          onPress={() => {
                            onNotify(
                              "Alert Rule Drafted",
                              "Created P99 latency alert rule (> 40 ms).",
                              "brand",
                            );
                          }}
                        >
                          New Alert Rule
                        </Button>
                      }
                    />
                  </Card>
                </Grid>
              </Stack>
            </div>
          </div>
        </Surface>
      </Stack>
    </section>
  );
}
