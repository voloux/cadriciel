import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  KanbanBoard,
  KanbanBoardController,
  KanbanBoardModel,
} from "../../../../dist/components/kanban-board/index.js";

import type { ReactElement } from "react";

import type {
  KanbanColumn,
  KanbanMoveEvent,
} from "../../../../dist/components/kanban-board/index.js";

function applyCardMove(
  columns: readonly KanbanColumn[],
  move: KanbanMoveEvent,
): readonly KanbanColumn[] {
  const card = columns
    .find((col) => col.id === move.fromColumnId)
    ?.cards.find((entry) => entry.id === move.cardId);
  if (card === undefined) {
    return columns;
  }
  return columns.map((col) => {
    const remaining = col.cards.filter((entry) => entry.id !== move.cardId);
    if (col.id !== move.toColumnId) {
      return { ...col, cards: remaining };
    }
    return {
      ...col,
      cards: [...remaining.slice(0, move.toIndex), card, ...remaining.slice(move.toIndex)],
    };
  });
}

function dragElement(
  node: Element,
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
): void {
  act(() => {
    node.dispatchEvent(
      new MouseEvent("pointerdown", { clientX: from.x, clientY: from.y, bubbles: true }),
    );
  });
  act(() => {
    node.dispatchEvent(
      new MouseEvent("pointermove", { clientX: to.x, clientY: to.y, bubbles: true }),
    );
  });
  act(() => {
    node.dispatchEvent(
      new MouseEvent("pointerup", { clientX: to.x, clientY: to.y, bubbles: true }),
    );
  });
}

function mockRect(
  node: Element,
  rect: {
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly bottom: number;
  },
): void {
  Reflect.set(node, "getBoundingClientRect", () => rect);
}

const COLUMNS = [
  {
    id: "todo",
    title: "To Do",
    wipLimit: 1,
    cards: [
      { id: "c1", title: "Audit tokens", description: "Check contrast ratios", tag: "Design" },
      { id: "c2", title: "Write docs" },
    ],
  },
  { id: "doing", title: "In Progress", wipLimit: 2, cards: [{ id: "c3", title: "Build board" }] },
  { id: "done", title: "Done", cards: [] },
];

await describe("KanbanBoard", async () => {
  await it("shows WIP limit warning badge and moves cards via keyboard and controls with live announcement", () => {
    const moves: KanbanMoveEvent[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(KanbanBoard, {
          columns: COLUMNS,
          onMoveCard: (event: KanbanMoveEvent) => {
            moves.push(event);
          },
          testId: "board",
        }),
      ),
    );

    try {
      // Column 'todo' has 2 cards > wipLimit 1
      assert.ok(tree.getByTestId("board-wip-warning-todo").textContent.includes("WIP limit"));
      assert.equal(tree.container.querySelector('[data-testid="board-wip-warning-doing"]'), null);

      // Keyboard ArrowRight on card c1 moves it from todo -> doing
      const card1 = tree.getByTestId("board-card-c1");
      act(() => {
        card1.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });

      assert.equal(moves.length, 1);
      assert.deepEqual(moves[0], {
        cardId: "c1",
        fromColumnId: "todo",
        toColumnId: "doing",
        toIndex: 1,
      });
      assert.ok(
        tree
          .getByTestId("board-live")
          .textContent.includes('Moved "Audit tokens" from To Do to In Progress'),
      );

      // Keyboard ArrowLeft on card c3 moves it from doing -> todo
      const card3 = tree.getByTestId("board-card-c3");
      act(() => {
        card3.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      });
      assert.equal(moves.length, 2);
      assert.deepEqual(moves[1], {
        cardId: "c3",
        fromColumnId: "doing",
        toColumnId: "todo",
        toIndex: 2,
      });
    } finally {
      tree.unmount();
    }
  });

  await it("reports the final index for pointer drops and keeps focus on keyboard moves", () => {
    const moves: KanbanMoveEvent[] = [];
    const initial: readonly KanbanColumn[] = [
      {
        id: "todo",
        title: "To Do",
        cards: [
          { id: "k1", title: "One" },
          { id: "k2", title: "Two" },
          { id: "k3", title: "Three" },
        ],
      },
      { id: "doing", title: "In Progress", cards: [{ id: "k4", title: "Four" }] },
    ];

    let columns: readonly KanbanColumn[] = initial;
    const renderBoard = (): ReactElement =>
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(KanbanBoard, {
          columns,
          onMoveCard: (event: KanbanMoveEvent) => {
            moves.push(event);
            columns = applyCardMove(columns, event);
          },
          testId: "kb",
        }),
      );

    const tree = DomTestController.renderWeb(renderBoard());

    const mockLayout = (): void => {
      mockRect(tree.getByTestId("kb-column-todo"), { left: 0, right: 200, top: 0, bottom: 400 });
      mockRect(tree.getByTestId("kb-column-doing"), { left: 220, right: 420, top: 0, bottom: 400 });
      const order = ["k1", "k2", "k3"];
      for (const [slot, cardId] of order.entries()) {
        mockRect(tree.getByTestId(`kb-card-${cardId}`), {
          left: 0,
          right: 200,
          top: slot * 50,
          bottom: slot * 50 + 40,
        });
      }
      mockRect(tree.getByTestId("kb-card-k4"), { left: 220, right: 420, top: 0, bottom: 40 });
    };

    try {
      mockLayout();

      // Grab k1 near its top edge and release between k2 and k3: one slot down, not two.
      dragElement(tree.getByTestId("kb-card-k1"), { x: 20, y: 10 }, { x: 20, y: 75 });
      tree.rerender(renderBoard());
      assert.deepEqual(moves[0], {
        cardId: "k1",
        fromColumnId: "todo",
        toColumnId: "todo",
        toIndex: 1,
      });
      assert.ok(
        tree.getByTestId("kb-live").textContent.includes('Moved "One" to position 2 in To Do'),
      );

      // A press that starts on a move button never turns into a card drag.
      const before = moves.length;
      const moveRightK3 = tree.getByTestId("kb-move-right-k3");
      const cardK3 = tree.getByTestId("kb-card-k3");
      act(() => {
        moveRightK3.dispatchEvent(
          new MouseEvent("pointerdown", { clientX: 180, clientY: 110, bubbles: true }),
        );
      });
      act(() => {
        cardK3.dispatchEvent(
          new MouseEvent("pointermove", { clientX: 300, clientY: 60, bubbles: true }),
        );
      });
      act(() => {
        cardK3.dispatchEvent(
          new MouseEvent("pointerup", { clientX: 300, clientY: 60, bubbles: true }),
        );
      });
      assert.equal(moves.length, before);

      // Dropping into another column below its only card inserts at index 1.
      dragElement(tree.getByTestId("kb-card-k3"), { x: 20, y: 110 }, { x: 300, y: 60 });
      tree.rerender(renderBoard());
      mockLayout();
      assert.deepEqual(moves.at(-1), {
        cardId: "k3",
        fromColumnId: "todo",
        toColumnId: "doing",
        toIndex: 1,
      });

      // A keyboard move remounts the card in the next column; focus must follow it.
      const cardK2 = tree.getByTestId("kb-card-k2");
      act(() => {
        cardK2.focus();
        cardK2.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(moves.at(-1)?.toColumnId, "doing");
      tree.rerender(renderBoard());
      assert.equal(tree.container.ownerDocument.activeElement, tree.getByTestId("kb-card-k2"));
    } finally {
      tree.unmount();
    }
  });

  await it("renders columns and cards in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(KanbanBoard, { columns: COLUMNS }),
      ),
    );
    assert.ok(html.includes("To Do"));
    assert.ok(html.includes("Audit tokens"));
    assert.ok(html.includes("WIP limit"));
  });

  await it("manages card movement and announcements via KanbanBoardModel and KanbanBoardController", () => {
    const model = new KanbanBoardModel({ columns: COLUMNS });
    const controller = new KanbanBoardController(model);
    const moves: KanbanMoveEvent[] = [];
    const firstCard = COLUMNS[0]?.cards[0];
    assert.ok(firstCard !== undefined);

    assert.equal(controller.getCollectionController().getState().items.length, 3);
    assert.equal(
      controller.moveCardByDelta(firstCard, 0, 1, "card", (ev) => moves.push(ev)),
      true,
    );
    assert.deepEqual(moves, [
      { cardId: "c1", fromColumnId: "todo", toColumnId: "doing", toIndex: 1 },
    ]);
    assert.ok(
      controller.getState().announcement.includes('Moved "Audit tokens" from To Do to In Progress'),
    );
  });
});
