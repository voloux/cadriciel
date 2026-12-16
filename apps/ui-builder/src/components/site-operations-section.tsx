"use client";

import { useMemo, useState } from "react";

import {
  ActionBar,
  Badge,
  Button,
  Card,
  DataTable,
  FilterBar,
  Grid,
  Heading,
  KanbanBoard,
  List,
  Pagination,
  SortableList,
  Stack,
  Surface,
  SwipeableRow,
  Text,
  TreeView,
} from "@voloux/ui";

import type { ComponentProps, ReactElement, ReactNode } from "react";

import type { SiteOperationsSectionProps } from "../types/site-operations-section-props";

type FilterBarProps = ComponentProps<typeof FilterBar>;
type FilterFacets = FilterBarProps["facets"];
type ActiveFilters = FilterBarProps["activeFilters"];
type SavedFilterViews = NonNullable<FilterBarProps["savedViews"]>;
type KanbanColumns = ComponentProps<typeof KanbanBoard>["columns"];

interface ServiceRow extends Readonly<Record<string, unknown>> {
  readonly id: string;
  readonly service: string;
  readonly region: string;
  readonly status: "Healthy" | "Deploying" | "Degraded";
  readonly latency: string;
  readonly owner: string;
}

interface TypedColumn<T> {
  readonly id: string;
  readonly header: string;
  readonly sortable?: boolean | undefined;
  readonly widthPx?: number | undefined;
  readonly renderCell?: ((row: T) => ReactNode) | undefined;
}

const SERVICE_ROWS: readonly ServiceRow[] = [
  {
    id: "dep-104",
    service: "Edge Token Compiler",
    region: "us-east-1",
    status: "Healthy",
    latency: "12 ms",
    owner: "Design Platform",
  },
  {
    id: "dep-105",
    service: "Realtime Sync Gateway",
    region: "eu-central-1",
    status: "Healthy",
    latency: "16 ms",
    owner: "Core Runtime",
  },
  {
    id: "dep-106",
    service: "Billing Webhook Worker",
    region: "us-west-2",
    status: "Degraded",
    latency: "74 ms",
    owner: "Revenue Infra",
  },
  {
    id: "dep-107",
    service: "AI Assistant Router",
    region: "ap-east-1",
    status: "Deploying",
    latency: "28 ms",
    owner: "Applied AI",
  },
  {
    id: "dep-108",
    service: "Identity Broker",
    region: "us-east-1",
    status: "Healthy",
    latency: "11 ms",
    owner: "Security",
  },
];

const FACETS: FilterFacets = [
  { id: "status", label: "Status", options: ["Healthy", "Deploying", "Degraded"] },
  {
    id: "region",
    label: "Region",
    options: ["us-east-1", "eu-central-1", "us-west-2", "ap-east-1"],
  },
];

const SAVED_VIEWS: SavedFilterViews = [
  { id: "all", label: "All Services", filters: [] },
  {
    id: "degraded",
    label: "Needs Attention",
    filters: [{ id: "f-deg", facetId: "status", operator: "is", value: "Degraded" }],
  },
];

const INITIAL_KANBAN: KanbanColumns = [
  {
    id: "backlog",
    title: "Planned",
    cards: [
      { id: "k1", title: "Audit APCA strict mode across dark presets" },
      { id: "k2", title: "Publish Tailwind v4 token emitter" },
    ],
  },
  {
    id: "progress",
    title: "In Progress",
    cards: [
      { id: "k3", title: "Verify concentric radius nesting on cards" },
      { id: "k4", title: "Tune spring damping for bottom sheets" },
    ],
  },
  {
    id: "shipped",
    title: "Shipped",
    cards: [{ id: "k5", title: "Launch interactive Voloux UI Builder" }],
  },
];

const RELEASE_FEED = [
  { id: "r1", label: "v3.4.2 — Deployed zero-downtime edge cache invalidation" },
  { id: "r2", label: "v3.4.1 — Upgraded OKLCH tonal ramp contrast guard" },
  { id: "r3", label: "v3.4.0 — Added drag-and-drop sprint board & scrubbing physics" },
  { id: "r4", label: "v3.3.9 — Reduced P99 EU-Central cold start latency by 22%" },
  { id: "r5", label: "v3.3.8 — Added SAML 2.0 certificate rotation workflow" },
] as const;

export function SiteOperationsSection({
  onNotify,
  onInspectItem,
}: SiteOperationsSectionProps): ReactElement {
  const [activeFilters, setActiveFilters] = useState<ActiveFilters>([]);
  const [activeViewId, setActiveViewId] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCount, setSelectedCount] = useState(2);
  const [page, setPage] = useState(1);
  const [checklist, setChecklist] = useState<
    ReadonlyArray<{ readonly id: string; readonly label: string }>
  >([
    { id: "c1", label: "1. Validate voloux.config.json schema" },
    { id: "c2", label: "2. Run WCAG 2.2 + APCA contrast audit" },
    { id: "c3", label: "3. Promote compiled tokens to edge CDN" },
    { id: "c4", label: "4. Notify release channels" },
  ]);

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return SERVICE_ROWS.filter((row) => {
      for (const filter of activeFilters) {
        const value = row[filter.facetId];
        if (typeof value === "string") {
          if (filter.operator === "is" && value !== filter.value) {
            return false;
          }
          if (
            filter.operator === "contains" &&
            !value.toLowerCase().includes(filter.value.toLowerCase())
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
        row.owner.toLowerCase().includes(query)
      );
    });
  }, [activeFilters, searchQuery]);

  const columns: ReadonlyArray<TypedColumn<ServiceRow>> = useMemo(
    () => [
      { id: "id", header: "ID", sortable: true, widthPx: 100 },
      { id: "service", header: "Service", sortable: true, widthPx: 200 },
      { id: "region", header: "Region", sortable: true, widthPx: 130 },
      {
        id: "status",
        header: "Status",
        sortable: true,
        widthPx: 120,
        renderCell: (row) => {
          let tone: "success" | "warning" | "info" = "info";
          if (row.status === "Healthy") {
            tone = "success";
          } else if (row.status === "Degraded") {
            tone = "warning";
          }
          return <Badge label={row.status} tone={tone} />;
        },
      },
      { id: "latency", header: "P99", sortable: true, widthPx: 90 },
      { id: "owner", header: "Team", widthPx: 140 },
      {
        id: "action",
        header: "Inspect",
        widthPx: 100,
        renderCell: (row) => (
          <Button
            size="sm"
            emphasis="soft"
            onPress={() => {
              onInspectItem(
                row.service,
                `${row.id} · Region ${row.region} · Status: ${row.status} · P99: ${row.latency} · Owner: ${row.owner}`,
              );
            }}
          >
            Inspect
          </Button>
        ),
      },
    ],
    [onInspectItem],
  );

  return (
    <section id="operations" aria-label="Operations and sprint delivery">
      <Stack gap="4">
        <Stack gap="1">
          <Heading level={2}>Operations, Triage & Sprint Board</Heading>
          <Text size="sm" muted>
            Filter production deployments, inspect service drawers, drag Kanban cards, reorder
            checklists, and swipe inbox actions.
          </Text>
        </Stack>

        <Card
          header={
            <Stack direction="horizontal" align="center" justify="between" wrap gap="2">
              <Text weight="semibold" size="sm">
                Active Deployments ({filteredRows.length})
              </Text>
              {selectedCount === 0 ? (
                <Button
                  size="sm"
                  emphasis="soft"
                  onPress={() => {
                    setSelectedCount(2);
                  }}
                >
                  Select 2 Rows
                </Button>
              ) : null}
            </Stack>
          }
        >
          <Stack gap="4">
            <FilterBar
              ariaLabel="Filter production services"
              facets={FACETS}
              activeFilters={activeFilters}
              onChange={(next) => {
                setActiveFilters(next);
                setActiveViewId("custom");
              }}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search services, regions, or owners..."
              savedViews={SAVED_VIEWS}
              activeViewId={activeViewId}
              onSelectView={(view) => {
                setActiveViewId(view.id);
                setActiveFilters(view.filters);
              }}
            />

            <DataTable<ServiceRow>
              ariaLabel="Production deployments data table"
              columns={columns}
              rows={filteredRows}
              getRowId={(row) => row.id}
              selectable
              rowHeight={48}
              viewportHeight={260}
            />

            {/* Contained in-flow ActionBar so it never overlaps the left configurator sidebar */}
            {selectedCount > 0 ? (
              <div style={{ display: "flex", justifyContent: "center" }}>
                <ActionBar
                  selectedCount={selectedCount}
                  style={{ position: "static", transform: "none" }}
                  actions={[
                    {
                      id: "promote",
                      label: "Promote",
                      onPress: () => {
                        onNotify(
                          "Services Promoted",
                          `Promoted ${selectedCount} selected services to production.`,
                          "success",
                        );
                      },
                    },
                    {
                      id: "restart",
                      label: "Rolling Restart",
                      onPress: () => {
                        onNotify(
                          "Rolling Restart Queued",
                          `Restarting ${selectedCount} services cleanly.`,
                          "warning",
                        );
                      },
                    },
                  ]}
                  onClear={() => {
                    setSelectedCount(0);
                  }}
                />
              </div>
            ) : null}

            <Stack direction="horizontal" align="center" justify="between" wrap gap="3">
              <Text size="xs" muted>
                Showing page {page} of 5 · Click any row&apos;s Inspect button to open the Drawer
              </Text>
              <Pagination page={page} totalPages={5} onPageChange={setPage} />
            </Stack>
          </Stack>
        </Card>

        <Card header="Delivery Sprint Board (Drag & Drop)">
          <KanbanBoard columns={INITIAL_KANBAN} />
        </Card>

        <Grid minColumnWidth={260} gap="4">
          <Card header="Repository Explorer">
            <TreeView
              nodes={[
                {
                  id: "root",
                  label: "northstar-platform/",
                  children: [
                    {
                      id: "tokens",
                      label: "tokens/",
                      children: [
                        { id: "oklch", label: "oklch-ramps.ts" },
                        { id: "contrast", label: "apca-guard.ts" },
                      ],
                    },
                    {
                      id: "ui",
                      label: "components/",
                      children: [
                        { id: "surface", label: "surface-frame.tsx" },
                        { id: "motion", label: "spring-solver.ts" },
                      ],
                    },
                    { id: "cfg", label: "voloux.config.json" },
                  ],
                },
              ]}
            />
          </Card>

          <Card header="Launch Priority Checklist (Reorderable)">
            <SortableList items={checklist} onReorder={setChecklist} />
          </Card>

          <Card header="Release Feed & Swipe Triage">
            <Stack gap="3">
              <List
                items={RELEASE_FEED}
                itemHeight={36}
                viewportHeight={120}
                renderItem={(item) => <Text size="sm">{item.label}</Text>}
              />
              <SwipeableRow
                leadingActions={[
                  {
                    id: "pin",
                    label: "Pin",
                    tone: "brand",
                    onAction: () => {
                      onNotify("Pinned Item", "Pinned deployment note to top of feed.", "brand");
                    },
                  },
                ]}
                trailingActions={[
                  {
                    id: "archive",
                    label: "Archive",
                    tone: "danger",
                    onAction: () => {
                      onNotify("Archived", "Moved triage alert to archive.", "warning");
                    },
                  },
                ]}
              >
                <Surface padding="3" tier="recessed" radius="md">
                  <Stack gap="1">
                    <Text size="sm" weight="medium">
                      Swipe left or right to triage
                    </Text>
                    <Text size="xs" muted>
                      Webhook retry queue recovered (2m ago)
                    </Text>
                  </Stack>
                </Surface>
              </SwipeableRow>
            </Stack>
          </Card>
        </Grid>
      </Stack>
    </section>
  );
}
