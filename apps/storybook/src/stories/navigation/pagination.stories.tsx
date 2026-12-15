import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Pagination, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const tones = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const meta = {
  title: "Components/Navigation/Pagination",
  component: Pagination,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Page navigation control with configurable sibling/boundary counts, compact mode, page-size selector, and direct jump input.",
      },
    },
  },
  argTypes: {
    page: {
      control: { type: "number", min: 1, max: 25 },
      description: "Currently active 1-based page number.",
      table: { category: "State" },
    },
    totalPages: {
      control: { type: "number", min: 1, max: 100 },
      description: "Total number of available pages.",
      table: { category: "Content" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied to the active page button.",
      table: { category: "Appearance" },
    },
    siblingCount: {
      control: { type: "number", min: 0, max: 3 },
      description: "Number of page buttons displayed on each side of the current page.",
      table: { category: "Behavior" },
    },
    boundaryCount: {
      control: { type: "number", min: 0, max: 3 },
      description: "Number of page buttons always shown at the start and end.",
      table: { category: "Behavior" },
    },
    compact: {
      control: "boolean",
      description: "Renders a condensed previous/next indicator without numbered page buttons.",
      table: { category: "Appearance" },
    },
    showJumpInput: {
      control: "boolean",
      description: "Displays a numeric input for jumping directly to a specific page.",
      table: { category: "Behavior" },
    },
    pageSize: {
      control: "select",
      options: [10, 25, 50, 100],
      description: "Current items-per-page selection when page-size controls are enabled.",
      table: { category: "State" },
    },
    disabled: {
      control: "boolean",
      description: "Disables all pagination buttons and inputs.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible landmark label for the pagination navigation.",
      table: { category: "Accessibility" },
    },
    onPageChange: {
      action: "pageChanged",
      description: "Called with the target page number when navigation occurs.",
      table: { category: "Events" },
    },
    onPageSizeChange: {
      action: "pageSizeChanged",
      description: "Called when the user chooses a new page size.",
      table: { category: "Events" },
    },
  },
  args: {
    page: 5,
    totalPages: 20,
    tone: "brand",
    siblingCount: 1,
    boundaryCount: 1,
    compact: false,
    showJumpInput: false,
    disabled: false,
    ariaLabel: "Results pagination",
  },
} satisfies Meta<typeof Pagination>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundRender(args) {
    const [pageOverride, setPageOverride] = useState<{
      readonly base: number;
      readonly value: number;
    }>({ base: args.page, value: args.page });
    const page = pageOverride.base === args.page ? pageOverride.value : args.page;
    const setPage = (nextPage: number): void => {
      setPageOverride({ base: args.page, value: nextPage });
    };

    return (
      <Stack gap="3">
        <Pagination
          {...args}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            args.onPageChange?.(nextPage);
          }}
          page={page}
        />
        <Text size="sm">
          Showing page {page} of {args.totalPages}
        </Text>
      </Stack>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Showing page 5 of 20")).toBeVisible();
    const nextButton = canvas.getByRole("button", { name: "Next page" });
    await userEvent.click(nextButton);
    await expect(canvas.getByText("Showing page 6 of 20")).toBeVisible();
  },
};

export const WithPageSizeAndJumpInput: Story = {
  render: function WithPageSizeAndJumpInputRender() {
    const [page, setPage] = useState(3);
    const [pageSize, setPageSize] = useState(25);
    const totalItems = 480;
    const totalPages = Math.ceil(totalItems / pageSize);

    return (
      <Surface padding="4" tier="raised">
        <Stack gap="4">
          <Text size="sm">
            Displaying items {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalItems)} of{" "}
            {totalItems} ({pageSize} per page)
          </Text>
          <Pagination
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
            page={page}
            pageSize={pageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            showJumpInput
            totalPages={totalPages}
          />
        </Stack>
      </Surface>
    );
  },
};

export const CompactAndDisabledStates: Story = {
  render: function CompactAndDisabledStatesRender() {
    const [compactPage, setCompactPage] = useState(2);

    return (
      <Stack gap="5">
        <Stack gap="2">
          <Text size="sm" weight="medium">
            Compact Mode
          </Text>
          <Pagination compact onPageChange={setCompactPage} page={compactPage} totalPages={12} />
        </Stack>

        <Stack gap="2">
          <Text size="sm" weight="medium">
            Disabled State
          </Text>
          <Pagination disabled page={4} totalPages={10} />
        </Stack>
      </Stack>
    );
  },
};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="4">
      {(["brand", "secondary", "accent", "success", "danger"] as const).map((tone) => (
        <Stack gap="1" key={tone}>
          <Text size="xs" weight="medium">
            Tone: {tone}
          </Text>
          <Pagination page={3} tone={tone} totalPages={8} />
        </Stack>
      ))}
    </Stack>
  ),
};
