import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { Badge, FilterBar, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type FilterBarComponentProps = ComponentProps<typeof FilterBar>;
type FilterFacets = FilterBarComponentProps["facets"];
type ActiveFilters = FilterBarComponentProps["activeFilters"];
type SavedFilterViews = NonNullable<FilterBarComponentProps["savedViews"]>;

const sampleFacets: FilterFacets = [
  { id: "status", label: "Status", options: ["Open", "In Progress", "Blocked", "Resolved"] },
  { id: "priority", label: "Priority", options: ["P0", "P1", "P2", "P3"] },
  { id: "assignee", label: "Assignee", options: ["Elena", "Marcus", "Priya", "Unassigned"] },
];

const initialFilters: ActiveFilters = [
  { id: "f1", facetId: "status", operator: "is", value: "Open" },
  { id: "f2", facetId: "priority", operator: "is", value: "P0" },
];

const savedViews: SavedFilterViews = [
  {
    id: "critical",
    label: "Critical Open",
    filters: [
      { id: "sv1", facetId: "status", operator: "is", value: "Open" },
      { id: "sv2", facetId: "priority", operator: "is", value: "P0" },
    ],
  },
  {
    id: "blocked",
    label: "Blocked Items",
    filters: [{ id: "sv3", facetId: "status", operator: "is", value: "Blocked" }],
  },
  {
    id: "unassigned",
    label: "Unassigned Triage",
    filters: [{ id: "sv4", facetId: "assignee", operator: "is", value: "Unassigned" }],
  },
];

const meta = {
  title: "Components/Collections/FilterBar",
  component: FilterBar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Faceted filter toolbar combining free-text search, saved views, operator-based filter builders, and removable active filter tokens.",
      },
    },
  },
  argTypes: {
    searchQuery: {
      control: "text",
      description: "Controlled search query string displayed in the toolbar search field.",
      table: { category: "State" },
    },
    searchPlaceholder: {
      control: "text",
      description: "Placeholder text shown inside the search input.",
      table: { category: "Content" },
    },
    activeViewId: {
      control: "select",
      options: ["critical", "blocked", "unassigned"],
      description: "Identifier of the currently selected saved filter view.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label describing the filter toolbar.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "filtersChanged",
      description: "Callback invoked with the updated list of active filters.",
      table: { category: "Events" },
    },
    onSearchChange: {
      action: "searchChanged",
      description: "Callback invoked when the search query text changes.",
      table: { category: "Events" },
    },
    onSelectView: {
      action: "viewSelected",
      description: "Callback invoked when a saved view preset is selected.",
      table: { category: "Events" },
    },
  },
  args: {
    facets: sampleFacets,
    activeFilters: initialFilters,
    searchQuery: "",
    searchPlaceholder: "Search issues...",
    savedViews,
    activeViewId: "critical",
    ariaLabel: "Issue filters",
    onChange: fn(),
  },
} satisfies Meta<typeof FilterBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const baseQuery = args.searchQuery ?? "";
    const [filtersOverride, setFiltersOverride] = useState<{
      readonly base: ActiveFilters;
      readonly value: ActiveFilters;
    }>({ base: args.activeFilters, value: args.activeFilters });
    const [queryOverride, setQueryOverride] = useState<{
      readonly base: string;
      readonly value: string;
    }>({ base: baseQuery, value: baseQuery });
    const [activeViewOverride, setActiveViewOverride] = useState<{
      readonly base: string | undefined;
      readonly value: string | undefined;
    }>({ base: args.activeViewId, value: args.activeViewId });

    const filters =
      filtersOverride.base === args.activeFilters ? filtersOverride.value : args.activeFilters;
    const query = queryOverride.base === baseQuery ? queryOverride.value : baseQuery;
    const activeViewId =
      activeViewOverride.base === args.activeViewId ? activeViewOverride.value : args.activeViewId;

    const setFilters = (next: ActiveFilters): void => {
      setFiltersOverride({ base: args.activeFilters, value: next });
    };
    const setQuery = (next: string): void => {
      setQueryOverride({ base: baseQuery, value: next });
    };
    const setActiveViewId = (next: string | undefined): void => {
      setActiveViewOverride({ base: args.activeViewId, value: next });
    };

    return (
      <Stack gap="3">
        <FilterBar
          {...args}
          activeFilters={filters}
          activeViewId={activeViewId}
          onChange={(next) => {
            setFilters(next);
            setActiveViewId(undefined);
            args.onChange(next);
          }}
          onSearchChange={(nextQuery) => {
            setQuery(nextQuery);
            args.onSearchChange?.(nextQuery);
          }}
          onSelectView={(view) => {
            setActiveViewId(view.id);
            setFilters(view.filters);
            args.onSelectView?.(view);
          }}
          searchQuery={query}
        />
        <Text size="xs" tone="secondary">
          Active filters: {filters.length} | Search: {query.length > 0 ? query : "(empty)"}
        </Text>
      </Stack>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText(/Active filters: 2/i)).toBeInTheDocument();

    const resetButton = canvas.getByRole("button", { name: "Reset filters" });
    await userEvent.click(resetButton);
    await expect(canvas.getByText(/Active filters: 0/i)).toBeInTheDocument();

    const valuePicker = canvas.getByRole("button", { name: "Filter value" });
    await userEvent.click(valuePicker);
    const blockedOption = canvas.getByRole("option", { name: "Blocked" });
    await userEvent.click(blockedOption);

    const addButton = canvas.getByRole("button", { name: "Add filter" });
    await userEvent.click(addButton);
    await expect(canvas.getByText(/Active filters: 1/i)).toBeInTheDocument();
  },
};

const sampleIssues = [
  {
    id: "ISS-101",
    title: "OAuth callback timeout",
    status: "Open",
    priority: "P0",
    assignee: "Elena",
  },
  {
    id: "ISS-102",
    title: "Dark theme border contrast",
    status: "In Progress",
    priority: "P2",
    assignee: "Marcus",
  },
  {
    id: "ISS-103",
    title: "CSV export missing headers",
    status: "Blocked",
    priority: "P1",
    assignee: "Priya",
  },
  {
    id: "ISS-104",
    title: "Mobile drawer focus trap",
    status: "Open",
    priority: "P1",
    assignee: "Unassigned",
  },
] as const;

export const SavedViewsWorkflow: Story = {
  render: function SavedViewsWorkflowStory() {
    const [filters, setFilters] = useState<ActiveFilters>(savedViews[0]?.filters ?? []);
    const [activeViewId, setActiveViewId] = useState<string | undefined>("critical");
    const [searchQuery, setSearchQuery] = useState("");

    const matchingIssues = sampleIssues.filter((issue) => {
      if (
        searchQuery.length > 0 &&
        !issue.title.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return filters.every((filter) => {
        if (filter.facetId === "status") {
          return issue.status === filter.value;
        }
        if (filter.facetId === "priority") {
          return issue.priority === filter.value;
        }
        if (filter.facetId === "assignee") {
          return issue.assignee === filter.value;
        }
        return true;
      });
    });

    return (
      <Stack gap="4">
        <FilterBar
          activeFilters={filters}
          activeViewId={activeViewId}
          ariaLabel="Triage filter bar"
          facets={sampleFacets}
          onChange={(next) => {
            setFilters(next);
            setActiveViewId(undefined);
          }}
          onSearchChange={setSearchQuery}
          onSelectView={(view) => {
            setActiveViewId(view.id);
            setFilters(view.filters);
          }}
          savedViews={savedViews}
          searchPlaceholder="Filter issue titles..."
          searchQuery={searchQuery}
        />

        <Stack gap="2">
          <Text size="xs" tone="secondary">
            Showing {matchingIssues.length} of {sampleIssues.length} issues
          </Text>
          {matchingIssues.map((issue) => (
            <Stack align="center" direction="horizontal" gap="2" key={issue.id}>
              <Text size="sm" weight="medium">
                {issue.id}
              </Text>
              <Text size="sm">{issue.title}</Text>
              <Badge tone="neutral">{issue.status}</Badge>
              <Badge tone={issue.priority === "P0" ? "danger" : "info"}>{issue.priority}</Badge>
            </Stack>
          ))}
        </Stack>
      </Stack>
    );
  },
};

export const EmptyFilters: Story = {
  render: function EmptyFiltersStory() {
    const [filters, setFilters] = useState<ActiveFilters>([]);

    return (
      <FilterBar
        activeFilters={filters}
        ariaLabel="Empty filter bar"
        facets={sampleFacets}
        onChange={setFilters}
        searchPlaceholder="Search all records..."
      />
    );
  },
};
