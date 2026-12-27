import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  ReactionPicker,
  ReactionPickerController,
  ReactionPickerModel,
} from "../../../../dist/components/reaction-picker/index.js";

const SAMPLE_REACTIONS = [
  { id: "thumbs-up", emoji: "👍", label: "Like", count: 4 },
  { id: "heart", emoji: "❤️", label: "Love", count: 2 },
  { id: "rocket", emoji: "🚀", label: "Launch", count: 1 },
];

/** The test id of the element that has the focus. */
function readFocus(): string | null | undefined {
  return document.activeElement?.getAttribute("data-testid");
}

/** Focuses an element, which may be in a panel at the end of the page, and presses a key there. */
function press(testId: string, key: string, isComposing = false): void {
  const node = document.body.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  act(() => {
    node?.focus();
    node?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, cancelable: true, isComposing, key }),
    );
  });
}

await describe("ReactionPicker", async () => {
  await it("toggles reactions, updates pill counts, and opens expandable grid", () => {
    const toggled: Array<readonly [string, boolean]> = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ReactionPicker, {
          reactions: SAMPLE_REACTIONS,
          defaultSelectedIds: ["heart"],
          expandable: true,
          testId: "msg-reactions",
          onToggleReaction: (reactionId: string, selected: boolean) => {
            toggled.push([reactionId, selected]);
          },
        }),
      ),
    );

    try {
      const thumbsPill = view.getByTestId("msg-reactions-pill-thumbs-up");
      assert.equal(thumbsPill.getAttribute("aria-pressed"), "false");
      assert.ok(thumbsPill.textContent.includes("4"));

      act(() => {
        thumbsPill.click();
      });
      assert.equal(thumbsPill.getAttribute("aria-pressed"), "true");
      assert.ok(thumbsPill.textContent.includes("5"));
      assert.deepEqual(toggled, [["thumbs-up", true]]);

      const expandBtn = view.getByTestId("msg-reactions-expand");
      assert.equal(expandBtn.getAttribute("aria-expanded"), "false");

      act(() => {
        expandBtn.click();
      });
      assert.equal(expandBtn.getAttribute("aria-expanded"), "true");

      const gridItem = document.body.querySelector<HTMLElement>(
        '[data-testid="msg-reactions-grid-item-rocket"]',
      );
      assert.ok(gridItem !== null);
      act(() => {
        gridItem.click();
      });
      assert.deepEqual(toggled, [
        ["thumbs-up", true],
        ["rocket", true],
      ]);
    } finally {
      view.unmount();
    }
  });

  await it("ignores the click that ends a long press, but no press after it", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const heard: string[] = [];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ReactionPicker, {
          reactions: SAMPLE_REACTIONS,
          testId: "held",
          onLongPressReaction: (reactionId: string) => {
            heard.push(`held ${reactionId}`);
          },
          onToggleReaction: (reactionId: string) => {
            heard.push(`toggled ${reactionId}`);
          },
        }),
      ),
    );
    const pill = view.getByTestId("held-pill-heart");
    const hold = (releasedOn: Element): void => {
      act(() => {
        pill.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
        context.mock.timers.tick(1000);
      });
      act(() => {
        releasedOn.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
      });
    };
    const click = (): void => {
      act(() => {
        pill.click();
      });
    };

    try {
      hold(pill);
      click();
      assert.deepEqual(heard.splice(0), ["held heart"]);

      // Released beside the reaction there is no click. Later, a screen reader sends one of its own.
      hold(document.body);
      act(() => {
        context.mock.timers.tick(1);
        context.mock.timers.tick(1);
      });
      click();
      assert.deepEqual(heard, ["held heart", "toggled heart"]);
    } finally {
      view.unmount();
    }
  });

  await it("renders reaction pills in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(ReactionPicker, { reactions: SAMPLE_REACTIONS, selectedIds: ["thumbs-up"] }),
      ),
    );
    assert.ok(html.includes('aria-pressed="true"'));
    assert.ok(html.includes("👍"));
  });

  await it("handles each popover key press exactly once", () => {
    const toggled: Array<readonly [string, boolean]> = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ReactionPicker, {
          reactions: SAMPLE_REACTIONS,
          expandable: true,
          testId: "kb-reactions",
          onToggleReaction: (reactionId: string, selected: boolean) => {
            toggled.push([reactionId, selected]);
          },
        }),
      ),
    );

    try {
      act(() => {
        view.getByTestId("kb-reactions-expand").click();
      });
      const search = document.body.querySelector<HTMLElement>(
        '[data-testid="kb-reactions-search"]',
      );
      assert.ok(search !== null);

      DomTestController.dispatchKey(search, "Enter");
      assert.deepEqual(toggled, [["thumbs-up", true]]);

      // Enter on a grid button activates only that button, not the highlighted reaction as well.
      const rocket = document.body.querySelector<HTMLElement>(
        '[data-testid="kb-reactions-grid-item-rocket"]',
      );
      assert.ok(rocket !== null);
      DomTestController.dispatchKey(rocket, "Enter");
      assert.deepEqual(toggled, [
        ["thumbs-up", true],
        ["rocket", true],
      ]);

      // Arrow keys from inside the popover still move the highlight (handled once, at the root).
      DomTestController.dispatchKey(rocket, "ArrowRight");
      DomTestController.dispatchKey(search, "Enter");
      assert.deepEqual(toggled.at(-1), ["heart", true]);
    } finally {
      view.unmount();
    }
  });

  await it("gives the focus back on Escape, and leaves the keys of an input method to it", () => {
    const toggled: string[] = [];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(ReactionPicker, {
          expandable: true,
          reactions: SAMPLE_REACTIONS,
          testId: "ime",
          onToggleReaction: (reactionId: string) => {
            toggled.push(reactionId);
          },
        }),
      ),
    );
    const expandButton = view.getByTestId("ime-expand");
    try {
      act(() => {
        expandButton.click();
      });
      press("ime-search", "Enter", true);
      press("ime-search", "Escape", true);
      assert.equal(toggled.length, 0);
      assert.equal(expandButton.getAttribute("aria-expanded"), "true");

      press("ime-search", "Escape");
      assert.equal(expandButton.getAttribute("aria-expanded"), "false");
      assert.equal(readFocus(), "ime-expand");

      act(() => {
        expandButton.click();
      });
      press("ime-pill-heart", "Escape");
      assert.equal(expandButton.getAttribute("aria-expanded"), "false");
      assert.equal(readFocus(), "ime-pill-heart", "the focus was not in the panel");
    } finally {
      view.unmount();
    }
  });

  await it("moves through the grid of reactions by tile and by row, as they are on screen", () => {
    assert.equal(ReactionPickerController.countColumns(240, 64, 6), 3);
    assert.equal(ReactionPickerController.countColumns(0, 64, 6), 1);

    const reactions = Array.from({ length: 8 }, (_unused, index) => ({
      id: String(index),
      emoji: "🙂",
      label: `Reaction ${String(index)}`,
      count: 0,
    }));
    const walk = (isRtl: boolean, keys: readonly string[]): readonly number[] => {
      const controller = new ReactionPickerController(new ReactionPickerModel({ reactions }));
      controller.syncOptions({ reactions, controlled: false });
      controller.handleToggleExpand();
      return keys.map((key) => {
        controller.handlePopoverKeyDown(
          { key, preventDefault: () => undefined },
          { columns: 3, isRtl },
        );
        return controller.getState().activeGridIndex;
      });
    };
    // 0 1 2 / 3 4 5 / 6 7
    assert.deepEqual(
      walk(false, ["ArrowDown", "ArrowRight", "ArrowDown", "ArrowDown"]),
      [3, 4, 7, 1],
    );
    assert.deepEqual(walk(false, ["ArrowRight", "ArrowRight", "ArrowUp"]), [1, 2, 7]);
    assert.deepEqual(walk(true, ["ArrowLeft", "ArrowLeft", "ArrowRight"]), [1, 2, 1]);
  });

  await it("names its panel and the field in it", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(ReactionPicker, {
          reactions: SAMPLE_REACTIONS,
          expandable: true,
          testId: "named",
        }),
      ),
    );
    try {
      act(() => {
        view.getByTestId("named-expand").click();
      });
      const panel = document.body.querySelector('[role="dialog"]');
      assert.ok(panel !== null);
      assert.notEqual(panel.getAttribute("aria-label") ?? "", "");
      const search = document.body.querySelector('[data-testid="named-search"]');
      const active = search?.getAttribute("aria-activedescendant") ?? "";
      assert.ok(panel.querySelector(`[id="${active}"]`) !== null, "the marked tile exists");
    } finally {
      view.unmount();
    }
  });

  await it("manages reaction toggling and fuzzy search via ReactionPickerModel and ReactionPickerController", () => {
    const toggled: Array<readonly [string, boolean]> = [];
    const model = new ReactionPickerModel({
      reactions: SAMPLE_REACTIONS,
      defaultSelectedIds: ["heart"],
    });
    const controller = new ReactionPickerController(model);
    controller.syncOptions({
      reactions: SAMPLE_REACTIONS,
      controlled: false,
      onToggleReaction: (id, selected) => {
        toggled.push([id, selected]);
      },
    });

    controller.handleToggle("thumbs-up");
    assert.deepEqual(toggled, [["thumbs-up", true]]);
    controller.setSearchQuery("launch");
    assert.equal(controller.getState().filteredGridReactions[0]?.id, "rocket");
  });
});
