import { useState } from "react";

import { KanbanBoard, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type KanbanBoardComponentProps = ComponentProps<typeof KanbanBoard>;
type KanbanColumns = KanbanBoardComponentProps["columns"];
type KanbanMoveHandler = NonNullable<KanbanBoardComponentProps["onMoveCard"]>;
type KanbanMoveEvent = Parameters<KanbanMoveHandler>[0];

const initialColumns: KanbanColumns = [
  {
    id: "backlog",
    title: "Backlog",
    cards: [
      {
        id: "c1",
        title: "Audit focus ring contrast",
        description: "Verify WCAG AA ratios across dark and high-contrast themes.",
        tag: "A11y",
        tone: "info",
      },
      {
        id: "c2",
        title: "Add CSV export delimiter option",
        description: "Support semicolon export for European locales.",
        tag: "Data",
        tone: "neutral",
      },
    ],
  },
  {
    id: "in-progress",
    title: "In Progress",
    wipLimit: 2,
    cards: [
      {
        id: "c3",
        title: "Virtualize tree view rows",
        description: "Keep 10,000+ node trees at 60 fps during expand/collapse.",
        tag: "Perf",
        tone: "brand",
      },
      {
        id: "c5",
        title: "Highlight accent semantic ramp",
        description: "Validate accent card tags across light and dark surface tiers.",
        tag: "Accent",
        tone: "accent",
      },
    ],
  },
  {
    id: "done",
    title: "Done",
    cards: [
      {
        id: "c4",
        title: "Publish Storybook 11 CSF3 docs",
        description: "Ship interactive playground stories for all collection components.",
        tag: "Docs",
        tone: "success",
      },
    ],
  },
];

function applyCardMove(columns: KanbanColumns, event: KanbanMoveEvent): KanbanColumns {
  const sourceColumn = columns.find((col) => col.id === event.fromColumnId);
  const movedCard = sourceColumn?.cards.find((card) => card.id === event.cardId);
  if (movedCard === undefined) {
    return columns;
  }

  return columns.map((col) => {
    if (col.id === event.fromColumnId && col.id === event.toColumnId) {
      const remaining = col.cards.filter((card) => card.id !== event.cardId);
      const nextCards = [...remaining];
      nextCards.splice(event.toIndex, 0, movedCard);
      return { ...col, cards: nextCards };
    }
    if (col.id === event.fromColumnId) {
      return { ...col, cards: col.cards.filter((card) => card.id !== event.cardId) };
    }
    if (col.id === event.toColumnId) {
      const nextCards = [...col.cards];
      nextCards.splice(event.toIndex, 0, movedCard);
      return { ...col, cards: nextCards };
    }
    return col;
  });
}

const cardTones = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;

type KanbanCardTone = (typeof cardTones)[number];

interface KanbanBoardStoryArgs extends KanbanBoardComponentProps {
  readonly tone?: KanbanCardTone | undefined;
}

const meta = {
  title: "Components/Collections/KanbanBoard",
  component: KanbanBoard,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Multi-column workflow board supporting card movement across columns, WIP limit indicators, and semantic card tones.",
      },
    },
  },
  argTypes: {
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the Kanban board region.",
      table: { category: "Accessibility" },
    },
    tone: {
      control: "select",
      options: cardTones,
      description: "Semantic tone applied to highlighted cards in the board preview.",
      table: { category: "Appearance" },
    },
    onMoveCard: {
      action: "cardMoved",
      description: "Callback invoked when a card is moved within or across columns.",
      table: { category: "Events" },
    },
  },
  args: { columns: initialColumns, tone: "accent", ariaLabel: "Sprint planning board" },
} satisfies Meta<KanbanBoardStoryArgs>;

export default meta;
type Story = StoryObj<KanbanBoardStoryArgs>;

export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const { tone, ...boardProps } = args;
    const [columns, setColumns] = useState<KanbanColumns>(boardProps.columns);
    const [lastMove, setLastMove] = useState<string>("Move a card to see live state updates");
    const themedColumns: KanbanColumns =
      tone === undefined
        ? columns
        : columns.map((col) => ({
            ...col,
            cards: col.cards.map((card) => (card.id === "c5" ? { ...card, tone } : card)),
          }));

    return (
      <Stack gap="3">
        <Text size="xs" tone="secondary">
          {lastMove}
        </Text>
        <KanbanBoard
          {...boardProps}
          columns={themedColumns}
          onMoveCard={(event) => {
            setColumns((prev) => applyCardMove(prev, event));
            setLastMove(
              `Moved ${event.cardId} from ${event.fromColumnId} to ${event.toColumnId} (index ${String(event.toIndex)})`,
            );
            boardProps.onMoveCard?.(event);
          }}
        />
      </Stack>
    );
  },
};

export const WipLimitExceeded: Story = {
  args: {
    ariaLabel: "Board with WIP limit warning",
    columns: [
      {
        id: "review",
        title: "Code Review",
        wipLimit: 2,
        cards: [
          { id: "r1", title: "PR #401: Glass backdrop blur", tag: "UI", tone: "warning" },
          { id: "r2", title: "PR #402: Token contrast audit", tag: "A11y", tone: "danger" },
          { id: "r3", title: "PR #403: Spring preset tuning", tag: "Motion", tone: "brand" },
        ],
      },
      { id: "ready", title: "Ready to Deploy", cards: [] },
    ],
  },
};

export const EmptyColumns: Story = {
  args: {
    ariaLabel: "Empty sprint board",
    columns: [
      { id: "todo", title: "To Do", cards: [] },
      { id: "doing", title: "Doing", wipLimit: 3, cards: [] },
      { id: "done", title: "Done", cards: [] },
    ],
  },
};
