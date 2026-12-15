import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { KanbanBoard } from "../../../../dist/components/kanban-board/index.js";

import type { KanbanMoveEvent } from "../../../../dist/components/kanban-board/index.js";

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
    const tree = renderWeb(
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

  await it("renders columns and cards in SSR", () => {
    const html = renderSsr(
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
});
