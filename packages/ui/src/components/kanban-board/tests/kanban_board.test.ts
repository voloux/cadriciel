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

const noop = (): void => {};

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

  await it("keeps a dragged card at the pointer while the board scrolls below it", async () => {
    const moves: KanbanMoveEvent[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", motion: { reducedMotion: "instant" } } },
        createElement(KanbanBoard, {
          columns: COLUMNS,
          onMoveCard: (event: KanbanMoveEvent) => {
            moves.push(event);
          },
          testId: "kb",
        }),
      ),
    );
    try {
      const board = tree.getByTestId("kb");
      const offset = { left: 0 };
      mockRect(board, { left: 0, right: 300, top: 0, bottom: 400 });
      Object.defineProperties(board, {
        clientWidth: { value: 300 },
        scrollWidth: { value: 820 },
        scrollLeft: { get: () => offset.left },
        scrollTo: {
          value: ({ left }: { readonly left: number }) => {
            offset.left = left;
          },
        },
      });
      for (const [index, { id }] of COLUMNS.entries()) {
        Reflect.set(tree.getByTestId(`kb-column-${id}`), "getBoundingClientRect", () => {
          const left = index * 280 - offset.left;
          return { left, right: left + 260, top: 0, bottom: 400 };
        });
      }
      const card = tree.getByTestId("kb-card-c1");
      const send = (type: string, clientX: number): void => {
        act(() => {
          card.dispatchEvent(new MouseEvent(type, { clientX, clientY: 60, bubbles: true }));
        });
      };
      send("pointerdown", 100);
      send("pointermove", 299);
      await act(async () => {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 900);
        });
      });
      assert.equal(offset.left, 520, "it goes on to the last column");
      assert.equal(card.style.transform, "translate3d(719px, 0px, 0)");
      send("pointerup", 299);
      assert.equal(card.style.transform, "");
      assert.equal(moves[0]?.toColumnId, "done");
    } finally {
      tree.unmount();
    }
  });

  await it("moves a dragged card on React Native as well", () => {
    const controller = new KanbanBoardController({ columns: COLUMNS });
    const styles: unknown[] = [];
    const node = {
      setNativeProps: ({ style }: { readonly style: unknown }): void => {
        styles.push(style);
      },
    };
    const context = {
      dndEnabled: true,
      activationDistancePx: 6,
      touchLongPressToDrag: false,
      autoScrollEdgePx: 48,
      longPressDelayMs: 300,
      isRtl: false,
      reducedMotion: true,
      boardNode: null,
      columnNodes: new Map<string, unknown>(),
      cardNodes: new Map<string, unknown>([["c1", node]]),
    };
    const pointer = {
      button: 0,
      clientY: 10,
      pointerId: 1,
      preventDefault: noop,
      stopPropagation: noop,
    };
    const card = COLUMNS[0]?.cards[0];
    assert.ok(card !== undefined);
    controller.handleCardPointerDown({ ...pointer, clientX: 10 }, card, "todo", 0, context);
    controller.handleCardPointerMove({ ...pointer, clientX: 30 }, context);
    controller.handleCardPointerUp({ ...pointer, clientX: 30 }, context);
    assert.deepEqual(styles, [{ transform: "translate3d(20px, 0px, 0)" }, { transform: "" }]);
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
