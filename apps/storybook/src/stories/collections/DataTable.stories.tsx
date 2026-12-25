import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Badge, DataTable, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactNode } from "react";

type DefaultColumns = ComponentProps<typeof DataTable>["columns"];

interface TypedDataTableColumn<T> {
  readonly id: string;
  readonly header: string;
  readonly sortable?: boolean | undefined;
  readonly pinned?: "left" | "right" | undefined;
  readonly widthPx?: number | undefined;
  readonly minWidthPx?: number | undefined;
  readonly renderCell?: ((row: T) => ReactNode) | undefined;
}

interface ServiceRow extends Readonly<Record<string, unknown>> {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly status: "Healthy" | "Degraded" | "Deploying";
  readonly latencyMs: number;
  readonly owner: string;
}

const serviceRows: readonly ServiceRow[] = [
  {
    id: "srv-1",
    name: "API Gateway",
    region: "us-east-1",
    status: "Healthy",
    latencyMs: 14,
    owner: "Core Infra",
  },
  {
    id: "srv-2",
    name: "Auth Service",
    region: "us-west-2",
    status: "Healthy",
    latencyMs: 22,
    owner: "Identity",
  },
  {
    id: "srv-3",
    name: "Billing Engine",
    region: "eu-central-1",
    status: "Degraded",
    latencyMs: 184,
    owner: "Payments",
  },
  {
    id: "srv-4",
    name: "Search Indexer",
    region: "us-east-1",
    status: "Deploying",
    latencyMs: 41,
    owner: "Discovery",
  },
  {
    id: "srv-5",
    name: "Webhook Relay",
    region: "ap-northeast-1",
    status: "Healthy",
    latencyMs: 29,
    owner: "Integrations",
  },
];

const defaultColumns: DefaultColumns = [
  { id: "name", header: "Service", sortable: true, widthPx: 180 },
  { id: "region", header: "Region", sortable: true, widthPx: 140 },
  { id: "status", header: "Status", sortable: true, widthPx: 130 },
  { id: "latencyMs", header: "Latency (ms)", sortable: true, widthPx: 130 },
  { id: "owner", header: "Owner", sortable: false, widthPx: 140 },
];

const paginatedServiceRows: readonly ServiceRow[] = [
  ...serviceRows,
  {
    id: "srv-6",
    name: "Edge Router",
    region: "eu-west-1",
    status: "Healthy",
    latencyMs: 11,
    owner: "Core Infra",
  },
  {
    id: "srv-7",
    name: "Metrics Ingest",
    region: "us-east-1",
    status: "Healthy",
    latencyMs: 36,
    owner: "Observability",
  },
  {
    id: "srv-8",
    name: "Email Worker",
    region: "us-west-2",
    status: "Deploying",
    latencyMs: 52,
    owner: "Messaging",
  },
  {
    id: "srv-9",
    name: "Audit Ledger",
    region: "eu-central-1",
    status: "Healthy",
    latencyMs: 19,
    owner: "Security",
  },
  {
    id: "srv-10",
    name: "Feature Flags",
    region: "ap-southeast-1",
    status: "Degraded",
    latencyMs: 142,
    owner: "Platform",
  },
  {
    id: "srv-11",
    name: "Image Proxy",
    region: "us-east-1",
    status: "Healthy",
    latencyMs: 25,
    owner: "Media",
  },
  {
    id: "srv-12",
    name: "Session Store",
    region: "us-west-2",
    status: "Healthy",
    latencyMs: 9,
    owner: "Identity",
  },
];

const meta = {
  title: "Components/Collections/DataTable",
  component: DataTable,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Virtualized data grid supporting multi-column sorting, row selection, inline filtering, pagination, pinned columns, expandable detail rows, and CSV export.",
      },
    },
  },
  argTypes: {
    selectable: {
      control: "boolean",
      description: "Enables row selection checkboxes and select-all controls.",
      table: { category: "Behavior" },
    },
    filterable: {
      control: "boolean",
      description: "Displays the toolbar search input for filtering rows.",
      table: { category: "Behavior" },
    },
    filterPlaceholder: {
      control: "text",
      description: "Placeholder text shown in the filter input.",
      table: { category: "Content" },
    },
    paginated: {
      control: "boolean",
      description: "Slices rows into pages and renders footer pagination controls.",
      table: { category: "Behavior" },
    },
    pageSize: {
      control: { type: "number", min: 2, max: 50, step: 1 },
      description: "Maximum number of rows rendered per page when paginated.",
      table: { category: "Behavior" },
    },
    defaultPage: {
      control: { type: "number", min: 1, max: 10, step: 1 },
      description: "Initial 1-based page index when pagination is uncontrolled.",
      table: { category: "State" },
    },
    rowHeight: {
      control: { type: "number", min: 32, max: 72, step: 4 },
      description:
        "Least height of a row in pixels, from the theme by default. Tables with more than 50 rows use exactly this height.",
      table: { category: "Appearance" },
    },
    viewportHeight: {
      control: { type: "number", min: 180, max: 520, step: 20 },
      description: "Most height of the scrolling part in pixels. Shorter tables hug their rows.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the data grid.",
      table: { category: "Accessibility" },
    },
    onSelectionChange: {
      action: "selectionChanged",
      description: "Callback invoked with the array of selected row IDs.",
      table: { category: "Events" },
    },
    onPageChange: {
      action: "pageChanged",
      description: "Callback invoked when the active page changes.",
      table: { category: "Events" },
    },
    onExportCsv: {
      action: "exportedCsv",
      description: "Callback invoked with serialized CSV output when exporting.",
      table: { category: "Events" },
    },
    getRowId: { table: { disable: true } },
    renderExpandedRow: { table: { disable: true } },
  },
  args: {
    columns: defaultColumns,
    rows: serviceRows,
    getRowId: (row) => (typeof row.id === "string" ? row.id : ""),
    selectable: true,
    filterable: true,
    filterPlaceholder: "Filter services...",
    viewportHeight: 300,
    ariaLabel: "Production services table",
  },
} satisfies Meta<typeof DataTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

const typedColumns: ReadonlyArray<TypedDataTableColumn<ServiceRow>> = [
  { id: "name", header: "Service", sortable: true, pinned: "left", widthPx: 180 },
  { id: "region", header: "Region", sortable: true, widthPx: 140 },
  {
    id: "status",
    header: "Status",
    sortable: true,
    widthPx: 130,
    renderCell: (row) => {
      let tone: "success" | "warning" | "info" = "info";
      if (row.status === "Healthy") {
        tone = "success";
      } else if (row.status === "Degraded") {
        tone = "warning";
      }
      return <Badge tone={tone}>{row.status}</Badge>;
    },
  },
  {
    id: "latencyMs",
    header: "P95 Latency",
    sortable: true,
    widthPx: 130,
    renderCell: (row) => `${String(row.latencyMs)} ms`,
  },
  { id: "owner", header: "Owner", widthPx: 140 },
];

export const InteractiveSelectionAndExport: Story = {
  render: function InteractiveSelectionAndExportStory() {
    const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
    const [exportedPreview, setExportedPreview] = useState<string>("");

    return (
      <Stack gap="3">
        <Text muted size="xs">
          Selected rows: {selectedIds.length > 0 ? selectedIds.join(", ") : "None"}
        </Text>
        <DataTable<ServiceRow>
          ariaLabel="Interactive services table"
          columns={typedColumns}
          filterPlaceholder="Search by service, region, or owner..."
          filterable
          getRowId={(row) => row.id}
          onExportCsv={(csv) => {
            setExportedPreview(csv.split("\n").slice(0, 3).join("\n"));
          }}
          onSelectionChange={setSelectedIds}
          rows={serviceRows}
          selectable
          viewportHeight={280}
        />
        {exportedPreview.length > 0 ? (
          <Stack gap="1">
            <Text size="xs" weight="medium">
              CSV Export Preview (first 3 lines):
            </Text>
            <pre style={{ fontSize: 12, margin: 0 }}>{exportedPreview}</pre>
          </Stack>
        ) : null}
      </Stack>
    );
  },
};

export const ExpandableRows: Story = {
  render: () => (
    <DataTable<ServiceRow>
      ariaLabel="Expandable services table"
      columns={typedColumns}
      getRowId={(row) => row.id}
      renderExpandedRow={(row) => (
        <Stack gap="1" style={{ padding: "8px 12px" }}>
          <Text size="xs" weight="semibold">
            {row.name} — Diagnostic Summary
          </Text>
          <Text muted size="xs">
            Maintained by {row.owner} in {row.region}. Current P95 latency is {row.latencyMs} ms.
          </Text>
        </Stack>
      )}
      rows={serviceRows}
      viewportHeight={320}
    />
  ),
};

export const PaginatedTable: Story = {
  render: () => (
    <DataTable<ServiceRow>
      ariaLabel="Paginated services table"
      columns={typedColumns}
      defaultPage={1}
      filterPlaceholder="Filter services..."
      filterable
      getRowId={(row) => row.id}
      pageSize={4}
      paginated
      rows={paginatedServiceRows}
      selectable
      viewportHeight={220}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const sortButton = canvas.getByRole("button", { name: "Sort by Service" });
    await userEvent.click(sortButton);

    const nextPageButton = canvas.getByRole("button", { name: /next/i });
    await userEvent.click(nextPageButton);
    await expect(canvas.getByText(/Showing 5–8 of 12/i)).toBeInTheDocument();

    const filterInput = canvas.getByLabelText("Filter rows");
    await userEvent.type(filterInput, "Gateway");
    await expect(canvas.getByText("API Gateway")).toBeInTheDocument();
    await expect(canvas.getByText(/Showing 1–1 of 1/i)).toBeInTheDocument();

    await userEvent.clear(filterInput);
    await expect(canvas.getByText(/Showing 1–4 of 12/i)).toBeInTheDocument();
  },
};

export const EmptyTable: Story = {
  render: () => (
    <DataTable<ServiceRow>
      ariaLabel="Empty services table"
      columns={typedColumns}
      filterable
      getRowId={(row) => row.id}
      rows={[]}
      viewportHeight={200}
    />
  ),
};
