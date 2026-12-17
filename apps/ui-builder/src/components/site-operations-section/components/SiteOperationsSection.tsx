"use client";

import { useMemo } from "react";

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
import { useMvcController } from "@voloux/ui/core";

import { operationsFilterFacets } from "../constants/operations_filter_facets.ts";
import { operationsInitialKanban } from "../constants/operations_initial_kanban.ts";
import { operationsReleaseFeed } from "../constants/operations_release_feed.ts";
import { operationsSavedViews } from "../constants/operations_saved_views.ts";
import { SiteOperationsSectionController } from "../controllers/site_operations_section_controller.ts";

import type { ReactElement } from "react";

import type { OperationsServiceRow } from "../types/operations_service_row.ts";
import type { OperationsTypedColumn } from "../types/operations_typed_column.ts";
import type { SiteOperationsSectionProps } from "../types/site_operations_section_props.ts";
import type { SiteOperationsSectionState } from "../types/site_operations_section_state.ts";

export function SiteOperationsSection({
  onNotify,
  onInspectItem,
}: SiteOperationsSectionProps): ReactElement {
  const [state, controller] = useMvcController<
    SiteOperationsSectionState,
    SiteOperationsSectionController
  >(() => new SiteOperationsSectionController());

  const filteredRows = useMemo(
    () => SiteOperationsSectionController.filterRows(state.activeFilters, state.searchQuery),
    [state.activeFilters, state.searchQuery],
  );

  const columns: ReadonlyArray<OperationsTypedColumn<OperationsServiceRow>> = useMemo(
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
              {state.selectedCount === 0 ? (
                <Button
                  size="sm"
                  emphasis="soft"
                  onPress={() => {
                    controller.setSelectedCount(2);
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
              facets={operationsFilterFacets}
              activeFilters={state.activeFilters}
              onChange={(next) => {
                controller.updateFilters(next);
              }}
              searchQuery={state.searchQuery}
              onSearchChange={(query) => {
                controller.setSearchQuery(query);
              }}
              searchPlaceholder="Search services, regions, or owners..."
              savedViews={operationsSavedViews}
              activeViewId={state.activeViewId}
              onSelectView={(view) => {
                controller.selectSavedView(view.id, view.filters);
              }}
            />

            <DataTable<OperationsServiceRow>
              ariaLabel="Production deployments data table"
              columns={columns}
              rows={filteredRows}
              getRowId={(row) => row.id}
              selectable
              rowHeight={48}
              viewportHeight={260}
            />

            {state.selectedCount > 0 ? (
              <div style={{ display: "flex", justifyContent: "center" }}>
                <ActionBar
                  selectedCount={state.selectedCount}
                  style={{ position: "static", transform: "none" }}
                  actions={[
                    {
                      id: "promote",
                      label: "Promote",
                      onPress: () => {
                        onNotify(
                          "Services Promoted",
                          `Promoted ${state.selectedCount} selected services to production.`,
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
                          `Restarting ${state.selectedCount} services cleanly.`,
                          "warning",
                        );
                      },
                    },
                  ]}
                  onClear={() => {
                    controller.setSelectedCount(0);
                  }}
                />
              </div>
            ) : null}

            <Stack direction="horizontal" align="center" justify="between" wrap gap="3">
              <Text size="xs" muted>
                Showing page {state.page} of 5 · Click any row&apos;s Inspect button to open the
                Drawer
              </Text>
              <Pagination
                page={state.page}
                totalPages={5}
                onPageChange={(nextPage) => {
                  controller.setPage(nextPage);
                }}
              />
            </Stack>
          </Stack>
        </Card>

        <Card header="Delivery Sprint Board (Drag & Drop)">
          <KanbanBoard columns={operationsInitialKanban} />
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
            <SortableList
              items={state.checklist}
              onReorder={(items) => {
                controller.reorderChecklist(items);
              }}
            />
          </Card>

          <Card header="Release Feed & Swipe Triage">
            <Stack gap="3">
              <List
                items={operationsReleaseFeed}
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
