import { useMemo, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import {
  Accordion,
  Alert,
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  ChartSuite,
  ChatComposer,
  ChatThread,
  CodeBlock,
  DataTable,
  DiffViewer,
  Divider,
  Drawer,
  FilterBar,
  FormField,
  Grid,
  Heading,
  Icon,
  IconButton,
  KeyValueList,
  PricingTable,
  ProgressBar,
  SearchInput,
  SegmentedControl,
  Select,
  Sidebar,
  Slider,
  SplitPane,
  Stack,
  StatCard,
  StreamingMessage,
  Surface,
  Switch,
  Tabs,
  Text,
  TextField,
  Toast,
  TopAppBar,
} from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement, ReactNode } from "react";

type ChartSeries = ComponentProps<typeof ChartSuite>["series"][number];
type SidebarSections = ComponentProps<typeof Sidebar>["sections"];
type FilterBarProps = ComponentProps<typeof FilterBar>;
type FilterFacets = FilterBarProps["facets"];
type ActiveFilters = FilterBarProps["activeFilters"];
type SavedFilterViews = NonNullable<FilterBarProps["savedViews"]>;
type KeyValueItems = ComponentProps<typeof KeyValueList>["items"];
type ChatMessage = ComponentProps<typeof ChatThread>["messages"][number];
type ChatComposerSuggestion = NonNullable<ComponentProps<typeof ChatComposer>["mentions"]>[number];
type StreamingCitation = NonNullable<ComponentProps<typeof StreamingMessage>["citations"]>[number];
type StreamingToolCall = NonNullable<ComponentProps<typeof StreamingMessage>["toolCalls"]>[number];
type AccordionItems = ComponentProps<typeof Accordion>["items"];
type PricingTier = ComponentProps<typeof PricingTable>["tiers"][number];
type PricingBillingCycle = NonNullable<ComponentProps<typeof PricingTable>["billingCycle"]>;
type SelectOptions = ComponentProps<typeof Select>["options"];
type ToastEntry = NonNullable<ComponentProps<typeof Toast>["items"]>[number];

interface DeploymentRow extends Readonly<Record<string, unknown>> {
  readonly id: string;
  readonly service: string;
  readonly region: string;
  readonly environment: "Production" | "Staging";
  readonly status: "Healthy" | "Deploying" | "Degraded";
  readonly latencyMs: number;
  readonly commit: string;
  readonly replicas: string;
  readonly owner: string;
  readonly rolloutPct: number;
}

interface TypedColumn<T> {
  readonly id: string;
  readonly header: string;
  readonly sortable?: boolean | undefined;
  readonly widthPx?: number | undefined;
  readonly renderCell?: ((row: T) => ReactNode) | undefined;
}

interface CopilotThread {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly badge: string;
  readonly filePath: string;
  readonly beforeConfig: string;
  readonly afterConfig: string;
}

function assertNoMalformedInlineStyles(container: HTMLElement): void {
  const styledElements = container.querySelectorAll<HTMLElement>("[style]");
  for (const element of styledElements) {
    const styleText = element.getAttribute("style") ?? "";
    if (/NaN|undefined|\[object/i.test(styleText)) {
      throw new Error(`Malformed inline style detected: ${styleText}`);
    }
  }
}

/* ============================================================================
 * 1. SaaS Analytics Dashboard
 * ============================================================================ */

const TELEMETRY_SERIES: readonly ChartSeries[] = [
  {
    id: "mrr",
    label: "Recurring Revenue ($k)",
    data: [
      { label: "Jul", value: 128, x: 1 },
      { label: "Aug", value: 138, x: 2 },
      { label: "Sep", value: 149, x: 3 },
      { label: "Oct", value: 158, x: 4 },
      { label: "Nov", value: 171, x: 5 },
      { label: "Dec", value: 185, x: 6 },
    ],
  },
  {
    id: "requests",
    label: "Edge Requests (M)",
    data: [
      { label: "Jul", value: 84, x: 1 },
      { label: "Aug", value: 96, x: 2 },
      { label: "Sep", value: 108, x: 3 },
      { label: "Oct", value: 119, x: 4 },
      { label: "Nov", value: 136, x: 5 },
      { label: "Dec", value: 154, x: 6 },
    ],
  },
];

const REGIONAL_COMPUTE_SERIES: readonly ChartSeries[] = [
  {
    id: "compute",
    label: "Active Edge Nodes",
    data: [
      { label: "us-east", value: 64, x: 1 },
      { label: "us-west", value: 48, x: 2 },
      { label: "eu-central", value: 52, x: 3 },
      { label: "ap-east", value: 38, x: 4 },
    ],
  },
];

const CLOUD_DEPLOYMENTS: readonly DeploymentRow[] = [
  {
    id: "dep-9041",
    service: "Edge Token Compiler",
    region: "us-east-1",
    environment: "Production",
    status: "Healthy",
    latencyMs: 12,
    commit: "a84c21f · main",
    replicas: "12 / 12",
    owner: "Design Platform",
    rolloutPct: 100,
  },
  {
    id: "dep-9042",
    service: "Realtime Sync Gateway",
    region: "eu-central-1",
    environment: "Production",
    status: "Healthy",
    latencyMs: 16,
    commit: "9e12b04 · main",
    replicas: "8 / 8",
    owner: "Core Runtime",
    rolloutPct: 100,
  },
  {
    id: "dep-9043",
    service: "Checkout Billing API",
    region: "us-west-2",
    environment: "Production",
    status: "Degraded",
    latencyMs: 84,
    commit: "4d7f891 · hotfix/webhooks",
    replicas: "5 / 6",
    owner: "Revenue Infra",
    rolloutPct: 83,
  },
  {
    id: "dep-9044",
    service: "AI Inference Proxy",
    region: "ap-northeast-1",
    environment: "Production",
    status: "Deploying",
    latencyMs: 29,
    commit: "7c31e02 · release/2.8",
    replicas: "6 / 10",
    owner: "Applied AI",
    rolloutPct: 60,
  },
  {
    id: "dep-9045",
    service: "Telemetry Ingest Worker",
    region: "eu-central-1",
    environment: "Staging",
    status: "Healthy",
    latencyMs: 19,
    commit: "1b54a9d · feat/otel-v2",
    replicas: "4 / 4",
    owner: "Observability",
    rolloutPct: 100,
  },
  {
    id: "dep-9046",
    service: "SSO Identity Broker",
    region: "us-east-1",
    environment: "Production",
    status: "Healthy",
    latencyMs: 11,
    commit: "6f29c11 · main",
    replicas: "10 / 10",
    owner: "Security",
    rolloutPct: 100,
  },
];

const DEPLOYMENT_FACETS: FilterFacets = [
  { id: "status", label: "Status", options: ["Healthy", "Deploying", "Degraded"] },
  {
    id: "region",
    label: "Region",
    options: ["us-east-1", "us-west-2", "eu-central-1", "ap-northeast-1"],
  },
  { id: "environment", label: "Environment", options: ["Production", "Staging"] },
];

const DEPLOYMENT_SAVED_VIEWS: SavedFilterViews = [
  { id: "all", label: "All Clusters", filters: [] },
  {
    id: "alerts",
    label: "Needs Attention",
    filters: [{ id: "sf-degraded", facetId: "status", operator: "is", value: "Degraded" }],
  },
  {
    id: "eu",
    label: "EU Clusters",
    filters: [{ id: "sf-eu", facetId: "region", operator: "is", value: "eu-central-1" }],
  },
];

const CLUSTER_SUMMARY_ITEMS: KeyValueItems = [
  {
    key: "primary-cluster",
    label: "Primary Control Plane",
    value: "vlx-prod-us-east-01",
    badge: "Healthy",
    badgeTone: "success",
    copyable: true,
    copyValue: "vlx-prod-us-east-01",
  },
  {
    key: "failover",
    label: "Active Failover Region",
    value: "eu-central-1 (Frankfurt)",
    badge: "Standby Warm",
    badgeTone: "info",
  },
  {
    key: "runtime",
    label: "Edge Runtime Build",
    value: "v2.18.0-edge",
    badge: "Latest",
    badgeTone: "brand",
  },
  {
    key: "uptime",
    label: "30-Day Global Availability",
    value: "99.994%",
    badge: "SLA Met",
    badgeTone: "success",
  },
];

const AUDIT_LOG_ITEMS: KeyValueItems = [
  {
    key: "evt-991",
    label: "14:22 UTC · Token Schema Verified",
    value: "maya.lin@voloux.dev promoted voloux.config.json (16/16 presets passed APCA Lc >= 75)",
    badge: "Passed",
    badgeTone: "success",
    copyable: true,
    copyValue: "trace_01j9x7m4voloux",
  },
  {
    key: "evt-990",
    label: "13:48 UTC · Canary Rollout Started",
    value: "AI Inference Proxy shifted 60% traffic to release/2.8 in ap-northeast-1",
    badge: "In Progress",
    badgeTone: "info",
    copyable: true,
    copyValue: "trace_01j9x5b2voloux",
  },
  {
    key: "evt-989",
    label: "12:15 UTC · Latency Threshold Alert",
    value: "Checkout Billing API exceeded 50 ms P99 in us-west-2; autoscaler provisioned +2 nodes",
    badge: "Mitigated",
    badgeTone: "warning",
    copyable: true,
    copyValue: "trace_01j9x2q8voloux",
  },
  {
    key: "evt-988",
    label: "09:30 UTC · SAML Certificate Rotated",
    value: "SSO Identity Broker renewed X.509 signing key with zero dropped sessions",
    badge: "Security",
    badgeTone: "brand",
    copyable: true,
    copyValue: "trace_01j9wy11voloux",
  },
];

const SAAS_SIDEBAR_SECTIONS: SidebarSections = [
  {
    id: "telemetry",
    title: "Control Plane",
    collapsible: true,
    defaultOpen: true,
    items: [
      { id: "overview", label: "Overview", icon: <Icon name="grid" size="sm" /> },
      {
        id: "deployments",
        label: "Deployments",
        icon: <Icon name="cloud-upload" size="sm" />,
        badge: 6,
      },
      { id: "audit-log", label: "Audit Log", icon: <Icon name="journal-text" size="sm" /> },
    ],
  },
  {
    id: "clusters",
    title: "Edge Clusters",
    collapsible: true,
    defaultOpen: true,
    items: [
      {
        id: "us-east",
        label: "US East (Virginia)",
        icon: <Icon name="cpu" size="sm" />,
        badge: "12 ms",
      },
      {
        id: "eu-central",
        label: "EU Central (Frankfurt)",
        icon: <Icon name="activity" size="sm" />,
        badge: "16 ms",
      },
      {
        id: "security",
        label: "Contrast Guard CI",
        icon: <Icon name="shield-check" size="sm" />,
        badge: "100%",
      },
    ],
  },
];

function SaaSAnalyticsDashboardView(): ReactElement {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeNavId, setActiveNavId] = useState("overview");
  const [activeTab, setActiveTab] = useState("overview");
  const [globalSearch, setGlobalSearch] = useState("");
  const [activeFilters, setActiveFilters] = useState<ActiveFilters>([]);
  const [activeViewId, setActiveViewId] = useState("all");
  const [tableSearch, setTableSearch] = useState("");
  const [selectedDeployment, setSelectedDeployment] = useState<DeploymentRow | undefined>(
    undefined,
  );
  const [notificationCount, setNotificationCount] = useState(3);

  const filteredDeployments = useMemo(() => {
    const query = (tableSearch.length > 0 ? tableSearch : globalSearch).trim().toLowerCase();
    return CLOUD_DEPLOYMENTS.filter((row) => {
      for (const filter of activeFilters) {
        const fieldValue = row[filter.facetId];
        if (typeof fieldValue === "string") {
          if (filter.operator === "is" && fieldValue !== filter.value) {
            return false;
          }
          if (
            filter.operator === "contains" &&
            !fieldValue.toLowerCase().includes(filter.value.toLowerCase())
          ) {
            return false;
          }
        }
      }
      if (query.length === 0) {
        return true;
      }
      return (
        row.service.toLowerCase().includes(query) ||
        row.region.toLowerCase().includes(query) ||
        row.id.toLowerCase().includes(query) ||
        row.owner.toLowerCase().includes(query)
      );
    });
  }, [activeFilters, globalSearch, tableSearch]);

  const deploymentColumns: ReadonlyArray<TypedColumn<DeploymentRow>> = useMemo(
    () => [
      {
        id: "id",
        header: "Deployment",
        sortable: true,
        widthPx: 130,
        renderCell: (row) => (
          <Button
            emphasis="ghost"
            size="sm"
            onPress={() => {
              setSelectedDeployment(row);
            }}
          >
            {row.id}
          </Button>
        ),
      },
      { id: "service", header: "Service", sortable: true, widthPx: 190 },
      { id: "region", header: "Region", sortable: true, widthPx: 130 },
      {
        id: "status",
        header: "Status",
        sortable: true,
        widthPx: 120,
        renderCell: (row) => {
          let tone: "success" | "info" | "warning" = "info";
          if (row.status === "Healthy") {
            tone = "success";
          } else if (row.status === "Degraded") {
            tone = "warning";
          }
          return <Badge label={row.status} tone={tone} emphasis="soft" />;
        },
      },
      {
        id: "latencyMs",
        header: "P99 Latency",
        sortable: true,
        widthPx: 120,
        renderCell: (row) => (
          <Text size="sm" tabularNumerals>
            {row.latencyMs} ms
          </Text>
        ),
      },
      { id: "commit", header: "Commit", widthPx: 170 },
      {
        id: "inspect",
        header: "Action",
        widthPx: 110,
        renderCell: (row) => (
          <Button
            emphasis="soft"
            size="sm"
            onPress={() => {
              setSelectedDeployment(row);
            }}
          >
            Inspect
          </Button>
        ),
      },
    ],
    [],
  );

  const handleNavSelect = (id: string): void => {
    setActiveNavId(id);
    if (id === "overview" || id === "deployments" || id === "audit-log") {
      setActiveTab(id);
    }
  };

  return (
    <Surface
      tier="recessed"
      radius="lg"
      padding="0"
      style={{ overflow: "hidden", width: "100%", minHeight: 740 }}
    >
      <div style={{ display: "flex", minHeight: 740, width: "100%" }}>
        <Sidebar
          ariaLabel="Voloux Cloud navigation"
          sections={SAAS_SIDEBAR_SECTIONS}
          activeId={activeNavId}
          onSelect={handleNavSelect}
          collapsed={sidebarCollapsed}
          onCollapsedChange={setSidebarCollapsed}
          showCollapseToggle
          width={236}
          collapsedWidth={68}
          header={
            <Stack direction="horizontal" align="center" gap="2">
              <Icon name="rocket-takeoff" size="md" tone="accent" />
              {sidebarCollapsed ? undefined : (
                <Stack gap="1">
                  <Text weight="semibold" size="sm">
                    Voloux Cloud
                  </Text>
                  <Text size="xs" muted>
                    Enterprise · Prod
                  </Text>
                </Stack>
              )}
            </Stack>
          }
          footer={
            sidebarCollapsed ? undefined : (
              <Surface tier="raised" radius="md" padding="3">
                <Stack gap="2">
                  <Stack direction="horizontal" justify="between" align="center">
                    <Text size="xs" weight="semibold">
                      Edge Quota
                    </Text>
                    <Badge label="74%" tone="brand" emphasis="soft" />
                  </Stack>
                  <ProgressBar value={74} size="sm" tone="brand" ariaLabel="Edge quota usage" />
                </Stack>
              </Surface>
            )
          }
        />

        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          <TopAppBar
            title="Cloud Control Plane"
            subtitle="Live multi-region production telemetry"
            ariaLabel="Cloud Control Plane header"
            actions={
              <Stack direction="horizontal" align="center" gap="3" wrap>
                <div style={{ width: 220 }}>
                  <SearchInput
                    ariaLabel="Search deployments and services"
                    placeholder="Search deployments..."
                    shortcutHint="⌘K"
                    showShortcutBadge
                    value={globalSearch}
                    onChange={(nextValue) => {
                      setGlobalSearch(nextValue);
                      if (nextValue.trim().length > 0 && activeTab !== "deployments") {
                        setActiveTab("deployments");
                      }
                    }}
                  />
                </div>
                <Stack direction="horizontal" align="center" gap="2">
                  <IconButton
                    ariaLabel="Clear notification alerts"
                    icon={<Icon name="bell" size="sm" />}
                    emphasis="soft"
                    size="sm"
                    onPress={() => {
                      setNotificationCount((prev) => (prev > 0 ? 0 : 3));
                    }}
                  />
                  {notificationCount > 0 ? (
                    <Badge count={notificationCount} tone="danger" pulse />
                  ) : (
                    <Badge label="All read" tone="success" emphasis="soft" />
                  )}
                </Stack>
                <Avatar name="Maya Lin" presence="online" size="sm" tone="brand" />
              </Stack>
            }
          />

          <div style={{ padding: 20, flex: 1 }}>
            <Stack gap="5">
              <Grid minColumnWidth={220} gap="4">
                <StatCard
                  label="Monthly Recurring Revenue"
                  value="$184,600"
                  delta="+16.8%"
                  deltaTone="success"
                  baseline="vs. $158,040 prior 30d"
                  sparklineData={[128, 134, 141, 149, 158, 166, 174, 185]}
                  sparklineLabel="MRR 8-month trend"
                />
                <StatCard
                  label="Active Workspaces"
                  value="14,280"
                  delta="+9.4%"
                  deltaTone="success"
                  baseline="vs. 13,050 prior 30d"
                  sparklineData={[9800, 10_400, 11_100, 11_800, 12_500, 13_050, 13_700, 14_280]}
                  sparklineLabel="Active workspaces trend"
                />
                <StatCard
                  label="P99 Edge Latency"
                  value="18.4 ms"
                  delta="-3.2 ms"
                  deltaTone="info"
                  baseline="target < 25 ms globally"
                  sparklineData={[24, 23, 22, 21.6, 20.8, 19.5, 18.9, 18.4]}
                  sparklineLabel="P99 latency trend"
                />
                <StatCard
                  label="Contrast Pass Rate"
                  value="100%"
                  delta="0 fails"
                  deltaTone="success"
                  baseline="WCAG 2.2 AA + APCA Lc"
                  sparklineData={[97, 98, 99, 99, 100, 100, 100, 100]}
                  sparklineLabel="Contrast pass rate trend"
                />
              </Grid>

              <Tabs
                ariaLabel="Analytics dashboard views"
                value={activeTab}
                onChange={(nextTab) => {
                  setActiveTab(nextTab);
                  setActiveNavId(nextTab);
                }}
                items={[
                  {
                    value: "overview",
                    label: "Overview",
                    icon: <Icon name="graph-up" size="sm" />,
                    content: (
                      <Stack gap="4" style={{ paddingTop: 12 }}>
                        <Grid minColumnWidth={340} gap="4">
                          <Surface tier="raised" radius="md" padding="4">
                            <ChartSuite
                              type="area"
                              title="Revenue & Edge Request Velocity"
                              series={TELEMETRY_SERIES}
                              height={240}
                              showLegend
                              showDataTableToggle
                              ariaLabel="Revenue and edge request velocity chart"
                            />
                          </Surface>
                          <Surface tier="raised" radius="md" padding="4">
                            <ChartSuite
                              type="bar"
                              title="Regional Compute Allocation"
                              series={REGIONAL_COMPUTE_SERIES}
                              height={240}
                              showLegend
                              showDataTableToggle
                              ariaLabel="Regional compute allocation chart"
                            />
                          </Surface>
                        </Grid>

                        <Card
                          header={
                            <Stack direction="horizontal" justify="between" align="center">
                              <Heading level={4} size="sm">
                                Active Cluster Topology
                              </Heading>
                              <Badge label="4 Regions Live" tone="success" emphasis="soft" />
                            </Stack>
                          }
                        >
                          <KeyValueList
                            items={CLUSTER_SUMMARY_ITEMS}
                            columns={2}
                            dividers
                            ariaLabel="Cluster topology summary"
                          />
                        </Card>
                      </Stack>
                    ),
                  },
                  {
                    value: "deployments",
                    label: "Deployments",
                    badge: filteredDeployments.length,
                    icon: <Icon name="cloud-upload" size="sm" />,
                    content: (
                      <Stack gap="4" style={{ paddingTop: 12 }}>
                        <FilterBar
                          ariaLabel="Deployment filters"
                          facets={DEPLOYMENT_FACETS}
                          activeFilters={activeFilters}
                          onChange={(nextFilters) => {
                            setActiveFilters(nextFilters);
                            setActiveViewId("custom");
                          }}
                          searchQuery={tableSearch}
                          onSearchChange={setTableSearch}
                          searchPlaceholder="Filter by service, region, or deployment ID..."
                          savedViews={DEPLOYMENT_SAVED_VIEWS}
                          activeViewId={activeViewId}
                          onSelectView={(view) => {
                            setActiveViewId(view.id);
                            setActiveFilters(view.filters);
                          }}
                        />

                        <Surface tier="raised" radius="md" padding="3">
                          <DataTable<DeploymentRow>
                            ariaLabel="Cloud deployments table"
                            columns={deploymentColumns}
                            rows={filteredDeployments}
                            getRowId={(row) => row.id}
                            selectable
                            rowHeight={48}
                            viewportHeight={320}
                          />
                        </Surface>
                      </Stack>
                    ),
                  },
                  {
                    value: "audit-log",
                    label: "Audit Log",
                    icon: <Icon name="journal-text" size="sm" />,
                    content: (
                      <Stack gap="4" style={{ paddingTop: 12 }}>
                        <Alert
                          tone="info"
                          emphasis="soft"
                          title="Immutable SOC 2 Type II Audit Stream"
                          description="Every configuration promotion, edge rollout, and contrast guard report is cryptographically signed and retained for 365 days."
                        />
                        <Surface tier="raised" radius="md" padding="4">
                          <KeyValueList
                            items={AUDIT_LOG_ITEMS}
                            columns={1}
                            dividers
                            ariaLabel="Recent audit log events"
                          />
                        </Surface>
                      </Stack>
                    ),
                  },
                ]}
              />
            </Stack>
          </div>
        </div>
      </div>

      <Drawer
        open={selectedDeployment !== undefined}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setSelectedDeployment(undefined);
          }
        }}
        side="end"
        size="md"
        portalDisabled
        title={
          selectedDeployment === undefined ? "Deployment Inspector" : selectedDeployment.service
        }
        description={
          selectedDeployment === undefined
            ? "Select a deployment row to inspect live rollout metrics."
            : `${selectedDeployment.id} · ${selectedDeployment.region} · ${selectedDeployment.environment}`
        }
        footer={
          <Stack direction="horizontal" justify="end" gap="2">
            <Button
              emphasis="outline"
              tone="danger"
              size="sm"
              onPress={() => {
                setSelectedDeployment(undefined);
              }}
            >
              Rollback Release
            </Button>
            <Button
              emphasis="solid"
              tone="brand"
              size="sm"
              onPress={() => {
                setSelectedDeployment(undefined);
              }}
            >
              Done
            </Button>
          </Stack>
        }
      >
        {selectedDeployment === undefined ? undefined : (
          <Stack gap="4">
            <KeyValueList
              columns={1}
              dividers
              ariaLabel="Selected deployment metadata"
              items={[
                {
                  key: "id",
                  label: "Deployment ID",
                  value: selectedDeployment.id,
                  copyable: true,
                  copyValue: selectedDeployment.id,
                },
                {
                  key: "status",
                  label: "Health Status",
                  value: selectedDeployment.status,
                  badge: selectedDeployment.environment,
                  badgeTone: selectedDeployment.status === "Healthy" ? "success" : "warning",
                },
                { key: "region", label: "Cluster Region", value: selectedDeployment.region },
                {
                  key: "latency",
                  label: "P99 Latency",
                  value: `${selectedDeployment.latencyMs} ms`,
                },
                { key: "replicas", label: "Ready Replicas", value: selectedDeployment.replicas },
                { key: "owner", label: "Owning Team", value: selectedDeployment.owner },
                {
                  key: "commit",
                  label: "Git Revision",
                  value: selectedDeployment.commit,
                  copyable: true,
                  copyValue: selectedDeployment.commit,
                },
              ]}
            />
            <Stack gap="2">
              <Text size="xs" weight="semibold">
                Canary Rollout Progress ({selectedDeployment.rolloutPct}%)
              </Text>
              <ProgressBar
                value={selectedDeployment.rolloutPct}
                tone={selectedDeployment.status === "Degraded" ? "warning" : "success"}
                ariaLabel="Canary rollout progress"
              />
            </Stack>
            <CodeBlock
              language="json"
              title={`${selectedDeployment.id}.manifest.json`}
              copyable
              code={JSON.stringify(
                {
                  deploymentId: selectedDeployment.id,
                  service: selectedDeployment.service,
                  region: selectedDeployment.region,
                  replicas: selectedDeployment.replicas,
                  commit: selectedDeployment.commit,
                },
                undefined,
                2,
              )}
            />
          </Stack>
        )}
      </Drawer>
    </Surface>
  );
}

/* ============================================================================
 * 2. AI Workspace & Copilot
 * ============================================================================ */

const VOLOUX_CONFIG_BEFORE = `{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "elevated",
  "palette": { "brand": "#2563EB", "neutral": "#64748B" },
  "geometry": { "spacingUnit": 4, "radiusBase": 8 },
  "color": { "scheme": "system", "contrast": "standard" },
  "surface": {
    "elevation": { "model": "layered-shadow", "intensity": 0.6 }
  }
}`;

const VOLOUX_CONFIG_AFTER = `{
  "$schema": "https://voloux.dev/schemas/config-v1.json",
  "version": "1.0",
  "preset": "elevated",
  "palette": { "brand": "#2563EB", "neutral": "#64748B" },
  "geometry": { "spacingUnit": 4, "radiusBase": 10 },
  "color": { "scheme": "system", "contrast": "apca-strict" },
  "surface": {
    "elevation": { "model": "layered-shadow", "intensity": 0.85, "shadowTint": "brand" }
  },
  "motion": { "profile": "snappy" }
}`;

const GLASS_CONFIG_BEFORE = `{
  "preset": "liquid-glass",
  "surface": {
    "translucency": { "opacity": 0.68, "blur": 16, "saturation": 1.2 }
  }
}`;

const GLASS_CONFIG_AFTER = `{
  "preset": "liquid-glass",
  "surface": {
    "translucency": { "opacity": 0.52, "blur": 28, "saturation": 1.85 }
  }
}`;

const COPILOT_THREADS: readonly CopilotThread[] = [
  {
    id: "contrast-refactor",
    title: "APCA Contrast Upgrade",
    summary: "Upgrade voloux.config.json to apca-strict with brand-tinted shadows",
    badge: "Active",
    filePath: "voloux.config.json",
    beforeConfig: VOLOUX_CONFIG_BEFORE,
    afterConfig: VOLOUX_CONFIG_AFTER,
  },
  {
    id: "glass-optics",
    title: "Liquid Glass Optics",
    summary: "Tune translucent blur and saturation for ambient mesh surfaces",
    badge: "Draft",
    filePath: "themes/glass.config.json",
    beforeConfig: GLASS_CONFIG_BEFORE,
    afterConfig: GLASS_CONFIG_AFTER,
  },
];

const INITIAL_COPILOT_MESSAGES: readonly ChatMessage[] = [
  {
    id: "c-1",
    senderId: "me",
    senderName: "Alex Rivera",
    avatarText: "AR",
    isCurrentUser: true,
    dateLabel: "Today",
    timestamp: "10:12",
    status: "read",
    body: "Audit our production voloux.config.json for APCA strict contrast and recommend elevation + motion tuning for enterprise dashboards.",
  },
  {
    id: "c-2",
    senderId: "copilot",
    senderName: "Voloux Copilot",
    avatarText: "VC",
    timestamp: "10:12",
    body: "Completed schema validation and OKLCH ramp audit across all 8 semantic tones. Upgrading contrast to apca-strict eliminates 2 low-contrast warning pairs in dark mode while keeping your exact #2563EB brand seed.",
  },
];

const COPILOT_TOOL_CALLS: readonly StreamingToolCall[] = [
  {
    id: "tc-schema",
    name: "config.validateSchema",
    status: "complete",
    summary: "Validated against config-v1.json (0 issues)",
  },
  {
    id: "tc-contrast",
    name: "tokens.auditContrast",
    status: "complete",
    summary: "32/32 semantic pairs pass APCA Lc >= 75",
  },
];

const COPILOT_CITATIONS: readonly StreamingCitation[] = [
  {
    id: "cit-apca",
    label: "1",
    title: "Voloux APCA Strict Contrast Spec",
    url: "https://voloux.dev/docs/tokens/contrast",
  },
  {
    id: "cit-elevation",
    label: "2",
    title: "Layered Shadow & Brand Tint Recipes",
    url: "https://voloux.dev/docs/surfaces/elevation",
  },
];

const COPILOT_MENTIONS: readonly ChatComposerSuggestion[] = [
  {
    id: "m-config",
    label: "voloux.config.json",
    description: "Workspace root config",
    trigger: "@",
  },
  { id: "m-tokens", label: "tokens", description: "Compiled OKLCH ramps", trigger: "@" },
];

const COPILOT_COMMANDS: readonly ChatComposerSuggestion[] = [
  { id: "cmd-audit", label: "audit", description: "Run WCAG + APCA contrast check", trigger: "/" },
  { id: "cmd-diff", label: "diff", description: "Generate minimal config patch", trigger: "/" },
  { id: "cmd-preset", label: "preset", description: "Compare across 16 presets", trigger: "/" },
];

const MODEL_OPTIONS: SelectOptions = [
  { value: "claude-4.5-sonnet", label: "Claude 4.5 Sonnet", description: "Best for code & diffs" },
  { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro", description: "Long-context design audits" },
  { value: "gpt-5-codex", label: "GPT-5 Codex", description: "Fast structured JSON patches" },
];

function AIWorkspaceAndCopilotView(): ReactElement {
  const [activeThreadId, setActiveThreadId] = useState("contrast-refactor");
  const [messages, setMessages] = useState<readonly ChatMessage[]>(INITIAL_COPILOT_MESSAGES);
  const [draft, setDraft] = useState("");
  const [selectedModel, setSelectedModel] = useState("claude-4.5-sonnet");
  const [temperature, setTemperature] = useState(0.2);

  const activeThread = useMemo(
    () => COPILOT_THREADS.find((thread) => thread.id === activeThreadId) ?? COPILOT_THREADS[0],
    [activeThreadId],
  );

  const threadSidebarSections: SidebarSections = useMemo(
    () => [
      {
        id: "threads",
        title: "Active Threads",
        collapsible: false,
        defaultOpen: true,
        items: COPILOT_THREADS.map((thread) => ({
          id: thread.id,
          label: thread.title,
          icon: <Icon name="chat-dots" size="sm" />,
          badge: thread.badge,
        })),
      },
      {
        id: "artifacts",
        title: "Pinned Context",
        collapsible: true,
        defaultOpen: true,
        items: [
          {
            id: "ctx-config",
            label: "voloux.config.json",
            icon: <Icon name="code-slash" size="sm" />,
          },
          {
            id: "ctx-audit",
            label: "contrast-report.json",
            icon: <Icon name="shield-check" size="sm" />,
          },
        ],
      },
    ],
    [],
  );

  const inspectorItems: KeyValueItems = useMemo(
    () => [
      {
        key: "model",
        label: "Active Model",
        value: selectedModel,
        badge: "Ready",
        badgeTone: "success",
      },
      { key: "temp", label: "Temperature", value: temperature.toFixed(1) },
      { key: "budget", label: "Context Window", value: "18,420 / 200,000 tok" },
      {
        key: "schema",
        label: "Config Schema",
        value: "config-v1.json",
        badge: "Valid",
        badgeTone: "info",
      },
    ],
    [selectedModel, temperature],
  );

  const inspectorAccordionItems: AccordionItems = useMemo(
    () => [
      {
        id: "workspace-files",
        title: "Workspace Files",
        subtitle: "3 files attached to context",
        content: (
          <Stack gap="2">
            <Text size="xs">• voloux.config.json (482 B)</Text>
            <Text size="xs">• packages/tokens/oklch-compiler.ts (6.4 KB)</Text>
            <Text size="xs">• apps/web/src/providers/theme.tsx (1.2 KB)</Text>
          </Stack>
        ),
      },
      {
        id: "contrast-guard",
        title: "Contrast Guard Policy",
        subtitle: "WCAG 2.2 AA & APCA Strict",
        content: (
          <Text size="xs" muted>
            Enforces minimum 4.5:1 WCAG ratio and APCA Lc &gt;= 75 for body text across light and
            dark schemes before approving any config patch.
          </Text>
        ),
      },
      {
        id: "tool-permissions",
        title: "Tool Permissions",
        subtitle: "Sandboxed schema & diff tools",
        content: (
          <Text size="xs" muted>
            Read-only workspace inspection enabled. Writes require explicit diff approval in the
            editor panel.
          </Text>
        ),
      },
    ],
    [],
  );

  const handleSendMessage = (submittedText: string): void => {
    const trimmed = submittedText.trim();
    if (trimmed.length === 0) {
      return;
    }
    const timestamp = "10:15";
    const userMessage: ChatMessage = {
      id: `user-${messages.length + 1}`,
      senderId: "me",
      senderName: "Alex Rivera",
      avatarText: "AR",
      isCurrentUser: true,
      timestamp,
      status: "read",
      body: trimmed,
    };
    const replyMessage: ChatMessage = {
      id: `assistant-${messages.length + 2}`,
      senderId: "copilot",
      senderName: "Voloux Copilot",
      avatarText: "VC",
      timestamp,
      body: `[${selectedModel} · temp ${temperature.toFixed(1)}] Verified "${trimmed}" against ${activeThread === undefined ? "voloux.config.json" : activeThread.filePath}. Zero schema violations and 100% APCA contrast compliance maintained.`,
    };
    setMessages((prev) => [...prev, userMessage, replyMessage]);
    setDraft("");
  };

  return (
    <Surface
      tier="recessed"
      radius="lg"
      padding="0"
      style={{ overflow: "hidden", width: "100%", minHeight: 780 }}
    >
      <TopAppBar
        title="Voloux Copilot Studio"
        subtitle="Design-token & declarative configuration engineer"
        ariaLabel="AI Copilot workspace header"
        actions={
          <Stack direction="horizontal" align="center" gap="3">
            <Badge label={selectedModel} tone="brand" emphasis="soft" />
            <Badge label={`Temp ${temperature.toFixed(1)}`} tone="info" emphasis="outline" />
            <Avatar name="Alex Rivera" presence="online" size="sm" tone="accent" />
          </Stack>
        }
      />

      <SplitPane
        orientation="horizontal"
        initialRatio={0.22}
        minRatio={0.18}
        maxRatio={0.34}
        handleLabel="Resize thread sidebar and copilot canvas"
        style={{ minHeight: 720 }}
        primary={
          <div style={{ height: "100%", overflowY: "auto" }}>
            <Sidebar
              ariaLabel="Copilot conversation threads"
              sections={threadSidebarSections}
              activeId={activeThreadId}
              onSelect={(id) => {
                if (COPILOT_THREADS.some((thread) => thread.id === id)) {
                  setActiveThreadId(id);
                }
              }}
              width={260}
              showCollapseToggle={false}
              style={{ width: "100%", height: "100%" }}
              header={
                <Stack direction="horizontal" align="center" gap="2">
                  <Icon name="stars" size="sm" tone="accent" />
                  <Text size="sm" weight="semibold">
                    Copilot Threads
                  </Text>
                </Stack>
              }
            />
          </div>
        }
        secondary={
          <SplitPane
            orientation="horizontal"
            initialRatio={0.68}
            minRatio={0.52}
            maxRatio={0.78}
            handleLabel="Resize conversation and context inspector"
            style={{ height: "100%", minHeight: 720 }}
            primary={
              <div
                style={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  padding: 16,
                  gap: 16,
                  boxSizing: "border-box",
                  overflowY: "auto",
                }}
              >
                <Stack gap="4">
                  <ChatThread
                    ariaLabel="Copilot conversation history"
                    messages={messages}
                    currentUserId="me"
                  />

                  <StreamingMessage
                    ariaLabel="Assistant analysis and tool execution"
                    streaming={false}
                    defaultReasoningExpanded={false}
                    reasoning="Parsed voloux.config.json, resolved inherited elevated preset defaults, compiled light and dark OKLCH ramps, and verified all 32 foreground/surface pairs meet APCA Lc >= 75."
                    toolCalls={COPILOT_TOOL_CALLS}
                    citations={COPILOT_CITATIONS}
                    content="Recommended patch ready below. Switching color.contrast to apca-strict automatically deepens step 11/12 ink steps while preserving your brand hue, and enabling shadowTint: brand aligns elevation with modern fintech surfaces."
                  />

                  {activeThread === undefined ? undefined : (
                    <>
                      <CodeBlock
                        language="json"
                        title={activeThread.filePath}
                        code={activeThread.afterConfig}
                        showLineNumbers
                        copyable
                      />
                      <DiffViewer
                        title={`${activeThread.filePath} (proposed diff)`}
                        before={activeThread.beforeConfig}
                        after={activeThread.afterConfig}
                        defaultMode="unified"
                        contextLines={2}
                      />
                    </>
                  )}
                </Stack>

                <Surface tier="raised" radius="md" padding="3">
                  <Stack gap="3">
                    <Grid minColumnWidth={200} gap="3" align="center">
                      <Stack gap="1">
                        <Text size="xs" weight="semibold" muted>
                          Model
                        </Text>
                        <Select
                          ariaLabel="Copilot model selector"
                          options={MODEL_OPTIONS}
                          value={selectedModel}
                          onChange={setSelectedModel}
                          size="sm"
                        />
                      </Stack>
                      <Stack gap="1">
                        <Stack direction="horizontal" justify="between" align="center">
                          <Text size="xs" weight="semibold" muted>
                            Temperature
                          </Text>
                          <Text size="xs" weight="semibold" tabularNumerals>
                            {temperature.toFixed(1)}
                          </Text>
                        </Stack>
                        <Slider
                          ariaLabel="Model sampling temperature"
                          min={0}
                          max={1}
                          step={0.1}
                          value={temperature}
                          onChange={setTemperature}
                          showValueTooltip={false}
                        />
                      </Stack>
                    </Grid>

                    <ChatComposer
                      ariaLabel="Ask Voloux Copilot"
                      placeholder="Ask Copilot to tune contrast, surface optics, or spring physics..."
                      value={draft}
                      onChange={setDraft}
                      onSend={handleSendMessage}
                      mentions={COPILOT_MENTIONS}
                      commands={COPILOT_COMMANDS}
                      enableVoiceNote
                    />
                  </Stack>
                </Surface>
              </div>
            }
            secondary={
              <Surface
                tier="raised"
                radius="none"
                padding="4"
                style={{ height: "100%", overflowY: "auto", boxSizing: "border-box" }}
              >
                <Stack gap="4">
                  <Stack direction="horizontal" justify="between" align="center">
                    <Heading level={3} size="sm">
                      Context Inspector
                    </Heading>
                    <Badge label="Synced" tone="success" emphasis="soft" />
                  </Stack>

                  <KeyValueList
                    ariaLabel="Copilot runtime metadata"
                    items={inspectorItems}
                    columns={1}
                    dividers
                  />

                  <Divider />

                  <Accordion
                    ariaLabel="Workspace context details"
                    items={inspectorAccordionItems}
                    multiple
                    defaultOpenIds={["workspace-files", "contrast-guard"]}
                  />
                </Stack>
              </Surface>
            }
          />
        }
      />
    </Surface>
  );
}

/* ============================================================================
 * 3. Commerce & Billing Portal
 * ============================================================================ */

const BILLING_TIERS: readonly PricingTier[] = [
  {
    id: "starter",
    name: "Starter",
    description: "For independent engineers building cross-platform apps.",
    monthlyPrice: 0,
    annualPrice: 0,
    ctaLabel: "Current Free Tier",
    features: [
      { label: "All 126 Web & React Native components", included: true },
      { label: "16 built-in presets & OKLCH compiler", included: true },
      { label: "Community support & CLI validation", included: true },
      { label: "Custom SAML SSO & audit retention", included: false },
    ],
  },
  {
    id: "pro",
    name: "Pro Team",
    description: "For product teams shipping branded multi-platform experiences.",
    monthlyPrice: 79,
    annualPrice: 63,
    recommended: true,
    badge: "Most Popular",
    ctaLabel: "Select Pro Team",
    features: [
      { label: "Unlimited seats & brand themes", included: true },
      { label: "CI contrast gate (WCAG + APCA Lc)", included: true },
      { label: "Figma Variables two-way token sync", included: true },
      { label: "Custom SAML SSO & audit retention", included: false },
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    description: "For multi-brand organizations with governance & SLA needs.",
    monthlyPrice: 249,
    annualPrice: 199,
    badge: "99.99% SLA",
    ctaLabel: "Contact Enterprise Sales",
    features: [
      { label: "Multi-brand white-label governance", included: true },
      { label: "Dedicated design systems architect", included: true },
      { label: "SOC 2 Type II & HIPAA compliance", included: true },
      { label: "Custom SAML SSO & audit retention", included: true },
    ],
  },
];

const CURRENCY_OPTIONS: SelectOptions = [
  { value: "USD", label: "USD — US Dollar ($)" },
  { value: "EUR", label: "EUR — Euro (€)" },
  { value: "GBP", label: "GBP — British Pound (£)" },
];

const TAX_OPTIONS: SelectOptions = [
  { value: "us-de", label: "United States (Delaware)" },
  { value: "eu-ie", label: "European Union (Ireland VAT)" },
  { value: "uk-hmrc", label: "United Kingdom (HMRC)" },
];

const INVOICE_PREVIEW_ITEMS: KeyValueItems = [
  {
    key: "plan",
    label: "Active Subscription",
    value: "Pro Team (18 seats)",
    badge: "Active",
    badgeTone: "success",
  },
  { key: "renewal", label: "Next Billing Date", value: "January 1, 2027" },
  { key: "card", label: "Primary Payment Method", value: "Visa ending in 4242" },
  {
    key: "invoice",
    label: "Latest Invoice ID",
    value: "INV-2026-1208",
    copyable: true,
    copyValue: "INV-2026-1208",
  },
];

function CommerceAndBillingPortalView(): ReactElement {
  const [activeTab, setActiveTab] = useState("plans");
  const [billingCycle, setBillingCycle] = useState<PricingBillingCycle>("monthly");
  const [selectedPlanName, setSelectedPlanName] = useState("Pro Team");
  const [billingEmail, setBillingEmail] = useState("billing@acme-cloud.dev");
  const [companyName, setCompanyName] = useState("Acme Cloud Systems Inc.");
  const [currency, setCurrency] = useState("USD");
  const [taxRegion, setTaxRegion] = useState("us-de");
  const [autoReceipts, setAutoReceipts] = useState(true);
  const [spendAlerts, setSpendAlerts] = useState(true);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [toasts, setToasts] = useState<readonly ToastEntry[]>([]);

  const pushToast = (
    title: string,
    description: string,
    tone: "success" | "info" = "success",
  ): void => {
    const id = `toast-${Date.now()}-${toasts.length + 1}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
  };

  const handleSavePreferences = (): void => {
    pushToast(
      "Billing preferences saved",
      `Invoices for ${companyName} will be emailed to ${billingEmail} in ${currency}.`,
      "success",
    );
  };

  return (
    <Surface tier="recessed" radius="lg" padding="5" style={{ width: "100%" }}>
      <Stack gap="5">
        <Stack direction="horizontal" justify="between" align="center" wrap gap="3">
          <Stack gap="1">
            <Heading level={2} size="lg">
              Billing &amp; Subscription Portal
            </Heading>
            <Text size="sm" muted>
              Manage workspace plans, seat quotas, tax preferences, and invoice delivery.
            </Text>
          </Stack>
          <Stack direction="horizontal" align="center" gap="2">
            <Badge label={`${selectedPlanName} · ${billingCycle}`} tone="brand" emphasis="soft" />
            <Badge label="Good Standing" tone="success" emphasis="soft" />
          </Stack>
        </Stack>

        {bannerDismissed ? undefined : (
          <Banner
            tone="info"
            emphasis="soft"
            title="Switch to Annual billing to save 20% across every seat"
            description="Lock in discounted volume rates before your next billing cycle renews on January 1, 2027."
            actionLabel="Switch to Annual"
            dismissible
            onAction={() => {
              setBillingCycle("annual");
              pushToast(
                "Annual billing selected",
                "All plan tiers recalculated with 20% annual savings.",
                "info",
              );
            }}
            onDismiss={() => {
              setBannerDismissed(true);
            }}
          />
        )}

        <Alert
          tone="warning"
          emphasis="soft"
          title="Add a backup payment method"
          description="Your primary Visa ending in 4242 is active. Adding a fallback ACH or SEPA Direct Debit method prevents interrupted CI builds."
        />

        <Tabs
          ariaLabel="Billing portal sections"
          value={activeTab}
          onChange={setActiveTab}
          items={[
            {
              value: "plans",
              label: "Plans",
              icon: <Icon name="credit-card" size="sm" />,
              content: (
                <Stack gap="4" style={{ paddingTop: 16 }}>
                  <Stack direction="horizontal" justify="between" align="center" wrap gap="3">
                    <Stack gap="1">
                      <Heading level={3} size="md">
                        Compare Workspace Plans
                      </Heading>
                      <Text size="sm" muted>
                        Active billing cadence:{" "}
                        <strong>
                          {billingCycle === "annual" ? "Annual (20% off)" : "Monthly"}
                        </strong>
                      </Text>
                    </Stack>
                    <SegmentedControl
                      ariaLabel="Billing cadence"
                      value={billingCycle}
                      onChange={(nextValue) => {
                        if (nextValue === "monthly" || nextValue === "annual") {
                          setBillingCycle(nextValue);
                        }
                      }}
                      options={[
                        { value: "monthly", label: "Monthly" },
                        { value: "annual", label: "Annual" },
                      ]}
                      tone="brand"
                    />
                  </Stack>

                  <PricingTable
                    ariaLabel="Voloux workspace pricing tiers"
                    tiers={BILLING_TIERS}
                    billingCycle={billingCycle}
                    onBillingCycleChange={setBillingCycle}
                    currency={currency}
                    annualSavingsLabel="Save 20%"
                    onSelectTier={(tier, cycle) => {
                      setSelectedPlanName(tier.name);
                      pushToast(
                        `${tier.name} plan selected`,
                        `Updated workspace preview to ${tier.name} (${cycle} billing).`,
                        "success",
                      );
                    }}
                  />
                </Stack>
              ),
            },
            {
              value: "billing-details",
              label: "Billing Details",
              icon: <Icon name="receipt" size="sm" />,
              content: (
                <Stack gap="4" style={{ paddingTop: 16 }}>
                  <Surface tier="raised" radius="md" padding="5">
                    <Stack gap="4">
                      <Heading level={3} size="md">
                        Billing Preferences &amp; Tax Details
                      </Heading>

                      <Grid minColumnWidth={260} gap="4">
                        <FormField
                          label="Billing Contact Email"
                          hint="PDF invoices and payment notices are sent here."
                          required
                        >
                          <TextField
                            ariaLabel="Billing contact email"
                            inputType="email"
                            value={billingEmail}
                            onChange={setBillingEmail}
                            placeholder="billing@company.com"
                          />
                        </FormField>

                        <FormField
                          label="Company Legal Name"
                          hint="Displayed verbatim on tax receipts and W-9/VAT statements."
                          required
                        >
                          <TextField
                            ariaLabel="Company legal name"
                            value={companyName}
                            onChange={setCompanyName}
                            placeholder="Acme Inc."
                          />
                        </FormField>

                        <FormField label="Invoice Currency" hint="Applies to all future cycles.">
                          <Select
                            ariaLabel="Invoice currency"
                            options={CURRENCY_OPTIONS}
                            value={currency}
                            onChange={setCurrency}
                          />
                        </FormField>

                        <FormField
                          label="Tax Jurisdiction"
                          hint="Determines automated VAT or sales tax calculation."
                        >
                          <Select
                            ariaLabel="Tax jurisdiction"
                            options={TAX_OPTIONS}
                            value={taxRegion}
                            onChange={setTaxRegion}
                          />
                        </FormField>
                      </Grid>

                      <Divider />

                      <Stack gap="3">
                        <Switch
                          label="Automatic invoice receipts"
                          description="Email a signed PDF receipt immediately after every successful charge."
                          checked={autoReceipts}
                          onCheckedChange={setAutoReceipts}
                        />
                        <Switch
                          label="Spend threshold alerts"
                          description="Notify workspace admins when metered edge usage reaches 85% of monthly quota."
                          checked={spendAlerts}
                          onCheckedChange={setSpendAlerts}
                        />
                      </Stack>

                      <Stack direction="horizontal" justify="end" gap="2">
                        <Button
                          emphasis="outline"
                          onPress={() => {
                            setBillingEmail("billing@acme-cloud.dev");
                            setCompanyName("Acme Cloud Systems Inc.");
                            setCurrency("USD");
                            setTaxRegion("us-de");
                          }}
                        >
                          Reset Changes
                        </Button>
                        <Button emphasis="solid" tone="brand" onPress={handleSavePreferences}>
                          Save Billing Preferences
                        </Button>
                      </Stack>
                    </Stack>
                  </Surface>
                </Stack>
              ),
            },
            {
              value: "usage",
              label: "Usage",
              icon: <Icon name="activity" size="sm" />,
              content: (
                <Stack gap="4" style={{ paddingTop: 16 }}>
                  <Grid minColumnWidth={220} gap="4">
                    <StatCard
                      label="Current Cycle Spend"
                      value="$1,134.00"
                      delta="On track"
                      deltaTone="success"
                      baseline="18 Pro seats + overage buffer"
                    />
                    <StatCard
                      label="Token CI Compiles"
                      value="4,210"
                      delta="42% quota"
                      deltaTone="info"
                      baseline="10,000 monthly allowance"
                    />
                    <StatCard
                      label="Active Team Seats"
                      value="18 / 25"
                      delta="7 open"
                      deltaTone="brand"
                      baseline="Included in Pro Team tier"
                    />
                  </Grid>

                  <Surface tier="raised" radius="md" padding="5">
                    <Stack gap="4">
                      <Heading level={3} size="sm">
                        Metered Resource Utilization
                      </Heading>
                      <Stack gap="3">
                        <Stack gap="1">
                          <Stack direction="horizontal" justify="between">
                            <Text size="sm" weight="medium">
                              Edge CDN Requests
                            </Text>
                            <Text size="sm" muted tabularNumerals>
                              74M / 100M
                            </Text>
                          </Stack>
                          <ProgressBar
                            value={74}
                            tone="brand"
                            ariaLabel="Edge CDN requests usage"
                          />
                        </Stack>
                        <Stack gap="1">
                          <Stack direction="horizontal" justify="between">
                            <Text size="sm" weight="medium">
                              Design Token Compiles
                            </Text>
                            <Text size="sm" muted tabularNumerals>
                              4,210 / 10,000
                            </Text>
                          </Stack>
                          <ProgressBar
                            value={42}
                            tone="success"
                            ariaLabel="Design token compiles usage"
                          />
                        </Stack>
                        <Stack gap="1">
                          <Stack direction="horizontal" justify="between">
                            <Text size="sm" weight="medium">
                              Workspace Seats
                            </Text>
                            <Text size="sm" muted tabularNumerals>
                              18 / 25 seats
                            </Text>
                          </Stack>
                          <ProgressBar value={72} tone="info" ariaLabel="Workspace seats usage" />
                        </Stack>
                      </Stack>
                    </Stack>
                  </Surface>

                  <Surface tier="raised" radius="md" padding="4">
                    <KeyValueList
                      ariaLabel="Upcoming invoice summary"
                      items={INVOICE_PREVIEW_ITEMS}
                      columns={2}
                      dividers
                    />
                  </Surface>
                </Stack>
              ),
            },
          ]}
        />

        {toasts.length > 0 ? (
          <Toast
            ariaLabel="Billing portal notifications"
            items={toasts}
            portalDisabled
            position="bottom-end"
            defaultDurationMs={8000}
            style={{ position: "relative", top: 0, right: 0, bottom: 0, left: 0 }}
            onDismiss={(id) => {
              setToasts((prev) => prev.filter((item) => item.id !== id));
            }}
          />
        ) : undefined}
      </Stack>
    </Surface>
  );
}

/* ============================================================================
 * Storybook Meta & Stories
 * ============================================================================ */

const meta = {
  title: "Design Labs/Product Showcases",
  parameters: {
    volouxFullWidth: true,
    docs: {
      description: {
        component:
          "Three full-scale, production-grade interactive application showcases assembled entirely from @voloux/ui components. Each showcase inherits the active Storybook toolbar Preset, Scheme, Contrast, Density, Direction, Motion, and floating Config Studio overrides (including 1-click Brand Themes).",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const SaaSAnalyticsDashboard: Story = {
  name: "SaaS Analytics Dashboard",
  render: () => <SaaSAnalyticsDashboardView />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Monthly Recurring Revenue")).toBeVisible();
    await expect(canvas.getByText("Active Workspaces")).toBeVisible();
    await expect(canvas.getByText("P99 Edge Latency")).toBeVisible();
    await expect(canvas.getByText("Contrast Pass Rate")).toBeVisible();

    const deploymentsTab = canvas.getByRole("tab", { name: /Deployments/i });
    await userEvent.click(deploymentsTab);
    await expect(deploymentsTab).toHaveAttribute("aria-selected", "true");
    await waitFor(async () => {
      await expect(canvas.getByText("Edge Token Compiler")).toBeVisible();
    });

    const auditTab = canvas.getByRole("tab", { name: /Audit Log/i });
    await userEvent.click(auditTab);
    await expect(auditTab).toHaveAttribute("aria-selected", "true");
    await waitFor(async () => {
      await expect(canvas.getByText("Immutable SOC 2 Type II Audit Stream")).toBeVisible();
    });

    const overviewTab = canvas.getByRole("tab", { name: /Overview/i });
    await userEvent.click(overviewTab);
    await expect(overviewTab).toHaveAttribute("aria-selected", "true");

    assertNoMalformedInlineStyles(canvasElement);
  },
};

export const AIWorkspaceAndCopilot: Story = {
  render: () => <AIWorkspaceAndCopilotView />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Voloux Copilot Studio")).toBeVisible();
    await expect(canvas.getByText("Context Inspector")).toBeVisible();
    await expect(canvas.getByText("Workspace Files")).toBeVisible();
    await expect(canvas.getByLabelText("Ask Voloux Copilot")).toBeVisible();

    assertNoMalformedInlineStyles(canvasElement);
  },
};

export const CommerceAndBillingPortal: Story = {
  render: () => <CommerceAndBillingPortalView />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const cadenceGroup = canvas.getByRole("radiogroup", { name: "Billing cadence" });
    const annualRadio = within(cadenceGroup).getByRole("radio", { name: "Annual" });
    await userEvent.click(annualRadio);
    await expect(annualRadio).toHaveAttribute("aria-checked", "true");
    await expect(canvas.getByText("Annual (20% off)")).toBeVisible();

    const billingDetailsTab = canvas.getByRole("tab", { name: /Billing Details/i });
    await userEvent.click(billingDetailsTab);
    await expect(billingDetailsTab).toHaveAttribute("aria-selected", "true");

    await waitFor(async () => {
      await expect(canvas.getByRole("button", { name: "Save Billing Preferences" })).toBeVisible();
    });
    await userEvent.click(canvas.getByRole("button", { name: "Save Billing Preferences" }));
    await waitFor(async () => {
      await expect(canvas.getByText("Billing preferences saved")).toBeVisible();
    });

    assertNoMalformedInlineStyles(canvasElement);
  },
};
