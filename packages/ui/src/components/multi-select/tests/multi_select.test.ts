import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  MultiSelect,
  MultiSelectController,
  MultiSelectModel,
} from "../../../../dist/components/multi-select/index.js";

const PEOPLE = [
  { value: "alice", label: "Alice", description: "Sales" },
  { value: "bob", label: "Bob", description: "Support" },
  { value: "carol", label: "Carol", description: "Sales" },
  { value: "dan", label: "Dan", description: "Legal", disabled: true },
];

function typeInto(element: Element, text: string): void {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(element, text);
  const key = Object.keys(element).find((name) => name.startsWith("__reactProps$"));
  const reactProps: unknown = key === undefined ? undefined : Reflect.get(element, key);
  assert.ok(typeof reactProps === "object" && reactProps !== null);
  const onChange: unknown = Reflect.get(reactProps, "onChange");
  assert.ok(typeof onChange === "function");
  act(() => {
    Reflect.apply(onChange, undefined, [{ target: element, currentTarget: element }]);
  });
}

const TAG_OPTIONS = [
  { value: "react", label: "React" },
  { value: "ts", label: "TypeScript" },
  { value: "node", label: "Node.js" },
  { value: "css", label: "CSS" },
];

await describe("MultiSelect", async () => {
  await it("supports select all, overflow +N collapse, chip removal, and clear", () => {
    const snapshots: Array<readonly string[]> = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MultiSelect, {
          options: TAG_OPTIONS,
          maxVisibleChips: 2,
          testId: "tags-multi",
          onChange: (next: readonly string[]) => {
            snapshots.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("tags-multi-trigger");
      act(() => {
        trigger.click();
      });

      const selectAll = tree.getByTestId("tags-multi-select-all");
      act(() => {
        selectAll.click();
      });

      // 4 selected with maxVisibleChips=2 => "+2" overflow badge
      const overflow = tree.getByTestId("tags-multi-overflow");
      assert.equal(overflow.textContent, "+2");

      // Remove first visible chip ("react")
      const removeReact = tree.getByTestId("tags-multi-chip-remove-react");
      assert.equal(removeReact.getAttribute("data-vx-hit-expand"), "end");
      act(() => {
        removeReact.click();
      });
      assert.equal(tree.getByTestId("tags-multi-overflow").textContent, "+1");

      // Clear all
      const clear = tree.getByTestId("tags-multi-clear");
      act(() => {
        clear.click();
      });
      assert.deepEqual(snapshots.at(-1), []);
    } finally {
      tree.unmount();
    }
  });

  await it("renders inline chips and overflow in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(MultiSelect, {
          options: TAG_OPTIONS,
          value: ["react", "ts", "node"],
          maxVisibleChips: 2,
        }),
      ),
    );
    assert.ok(html.includes("React"));
    assert.ok(html.includes("TypeScript"));
    assert.ok(html.includes("+1"));
  });

  await it("keeps values of disabled options and handles search-field keys exactly once", () => {
    const snapshots: Array<readonly string[]> = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MultiSelect, {
          options: [
            { value: "react", label: "React" },
            { value: "ts", label: "TypeScript", disabled: true },
            { value: "node", label: "Node.js" },
          ],
          defaultValue: ["ts"],
          searchable: true,
          testId: "locked-multi",
          onChange: (next: readonly string[]) => {
            snapshots.push(next);
          },
        }),
      ),
    );

    try {
      act(() => {
        tree.getByTestId("locked-multi-trigger").click();
      });
      act(() => {
        tree.getByTestId("locked-multi-option-node").click();
      });
      assert.deepEqual([...(snapshots.at(-1) ?? [])].toSorted(), ["node", "ts"]);

      act(() => {
        tree.getByTestId("locked-multi-clear").click();
      });
      assert.deepEqual(snapshots.at(-1), ["ts"]);

      const search = tree.getByTestId("locked-multi-search");
      const firstOption = tree.getByTestId("locked-multi-option-react");
      assert.equal(search.getAttribute("aria-activedescendant"), firstOption.id);
      assert.equal(firstOption.getAttribute("tabindex"), "-1");
      const before = snapshots.length;
      DomTestController.dispatchKey(search, "Enter");
      assert.equal(snapshots.length, before + 1);
      assert.deepEqual([...(snapshots.at(-1) ?? [])].toSorted(), ["react", "ts"]);

      // Space types into the search field instead of toggling the active option.
      DomTestController.dispatchKey(search, " ");
      assert.equal(snapshots.length, before + 1);
    } finally {
      tree.unmount();
    }
  });

  await it("manages multi-selection, chip overflow, and disabled locks via MultiSelectModel and MultiSelectController", () => {
    const snapshots: Array<readonly string[]> = [];
    const model = new MultiSelectModel({
      options: [
        { value: "react", label: "React" },
        { value: "ts", label: "TypeScript", disabled: true },
        { value: "node", label: "Node.js" },
      ],
      initialValues: ["ts"],
      maxVisibleChips: 1,
    });
    const controller = new MultiSelectController(model);
    controller.syncOptions({
      options: [
        { value: "react", label: "React" },
        { value: "ts", label: "TypeScript", disabled: true },
        { value: "node", label: "Node.js" },
      ],
      controlled: false,
      searchable: true,
      maxVisibleChips: 1,
      disabled: false,
      invalid: false,
      onChange: (values) => {
        snapshots.push(values);
      },
    });

    controller.toggleOption("react", false);
    assert.deepEqual(controller.getState().values, ["ts", "react"]);
    assert.equal(controller.getState().overflowCount, 1);
    controller.clearAll();
    assert.deepEqual(controller.getState().values, ["ts"]);
    assert.equal(snapshots.length, 2);
  });

  await it("uses two-step Backspace to highlight then remove the last selected chip", () => {
    const changes: Array<readonly string[]> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MultiSelect, {
          testId: "ms-backspace",
          options: [
            { value: "ts", label: "TypeScript" },
            { value: "rs", label: "Rust" },
          ],
          defaultValue: ["ts", "rs"],
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("ms-backspace");
      act(() => {
        trigger.click();
      });
      const input =
        tree.container.ownerDocument.body.querySelector("input") ??
        tree.container.querySelector('[role="combobox"]') ??
        trigger;
      DomTestController.dispatchKey(input, "Backspace");
      assert.equal(changes.length, 0);
      DomTestController.dispatchKey(input, "Backspace");
      assert.equal(changes.length, 1);
      assert.deepEqual(changes[0], ["ts"]);
    } finally {
      tree.unmount();
    }
  });

  await it("is operated from its button: open, highlight, tick, and stay open", () => {
    const picks: Array<readonly string[]> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MultiSelect, {
          options: TAG_OPTIONS,
          testId: "keys",
          onChange: (next: readonly string[]) => {
            picks.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("keys-trigger");
      DomTestController.dispatchKey(trigger, "Enter");
      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      assert.equal(picks.length, 0);

      DomTestController.dispatchKey(trigger, "ArrowDown");
      DomTestController.dispatchKey(trigger, "Enter");
      DomTestController.dispatchKey(trigger, "ArrowDown");
      DomTestController.dispatchKey(trigger, " ");
      assert.deepEqual(picks.at(-1), ["ts", "node"]);
      assert.equal(trigger.getAttribute("aria-expanded"), "true");

      // A key on another button of the control only presses that button.
      const selectAll = tree.getByTestId("keys-select-all");
      DomTestController.dispatchKey(selectAll, "Enter");
      assert.equal(picks.at(-1)?.length, 4);
      assert.equal(picks.length, 3);

      // From there, the arrow keys go on in the list.
      act(() => {
        selectAll.focus();
      });
      DomTestController.dispatchKey(selectAll, "ArrowDown");
      assert.ok(document.activeElement === trigger);

      DomTestController.dispatchKey(trigger, "Escape");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.equal(picks.length, 3);
    } finally {
      tree.unmount();
    }
  });

  await it("removes the chip whose button has the focus with Backspace or Delete", () => {
    const picks: Array<readonly string[]> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MultiSelect, {
          options: TAG_OPTIONS,
          defaultValue: ["react", "ts", "node"],
          testId: "chips",
          onChange: (next: readonly string[]) => {
            picks.push(next);
          },
        }),
      ),
    );

    try {
      DomTestController.dispatchKey(tree.getByTestId("chips-chip-remove-react"), "Backspace");
      assert.deepEqual(picks.at(-1), ["ts", "node"]);
      DomTestController.dispatchKey(tree.getByTestId("chips-chip-remove-ts"), "Delete");
      assert.deepEqual(picks.at(-1), ["node"]);
    } finally {
      tree.unmount();
    }
  });

  await it("types into the search field, or jumps to a match without one", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MultiSelect, { options: TAG_OPTIONS, testId: "search" }),
        createElement(MultiSelect, { options: TAG_OPTIONS, searchable: false, testId: "plain" }),
      ),
    );

    try {
      const searchTrigger = tree.getByTestId("search-trigger");
      act(() => {
        searchTrigger.focus();
      });
      DomTestController.dispatchKey(searchTrigger, "n");
      assert.ok(document.activeElement === tree.getByTestId("search-search"));

      const plainTrigger = tree.getByTestId("plain-trigger");
      act(() => {
        plainTrigger.focus();
      });
      DomTestController.dispatchKey(plainTrigger, "n");
      assert.ok(document.activeElement === plainTrigger);
      assert.equal(plainTrigger.getAttribute("aria-expanded"), "true");
      assert.equal(
        plainTrigger.getAttribute("aria-activedescendant"),
        tree.getByTestId("plain-option-node").id,
      );
    } finally {
      tree.unmount();
    }
  });

  await it("keeps chosen values whose option is not listed, and counts them", () => {
    const changes: Array<readonly string[]> = [];
    const controller = new MultiSelectController({ options: PEOPLE.slice(0, 1) });
    const list = (options: typeof PEOPLE, max?: number): void => {
      controller.syncOptions({
        options,
        controlled: false,
        searchable: true,
        maxVisibleChips: 5,
        max,
        disabled: false,
        invalid: false,
        onChange: (values) => {
          changes.push(values);
        },
      });
    };
    const [alice, bob, carol, dan] = PEOPLE;
    assert.ok(alice !== undefined && bob !== undefined && carol !== undefined && dan !== undefined);

    list([alice]);
    controller.toggleOption("alice", false);
    list([bob, carol], 2);
    controller.toggleOption("bob", false);
    assert.deepEqual(changes.at(-1), ["alice", "bob"]);
    const chipLabels = controller.getState().visibleChips.map((chip) => chip.label);
    assert.deepEqual(chipLabels, ["Alice", "Bob"]);

    // The limit counts the person who is not listed as well.
    assert.equal(controller.toggleOption("carol", false), null);
    assert.equal(controller.selectAll(), null);
    list([bob, carol]);
    assert.deepEqual(controller.selectAll(), ["alice", "bob", "carol"]);
    assert.deepEqual(controller.removeChip("alice"), ["bob", "carol"]);
    list([alice]);
    assert.deepEqual(controller.clearAll(), []);
    assert.equal(changes.length, 5);
  });

  await it("keeps the choice of a disabled option, listed or not", () => {
    const controller = new MultiSelectController({ options: PEOPLE, initialValues: ["dan"] });
    controller.syncOptions({
      options: PEOPLE.slice(0, 2),
      controlled: false,
      searchable: true,
      maxVisibleChips: 3,
      disabled: false,
      invalid: false,
    });
    assert.deepEqual(controller.toggleOption("bob", false), ["dan", "bob"]);
    assert.deepEqual(controller.clearAll(), ["dan"]);
    assert.equal(controller.removeChip("dan"), null);
  });

  await it("shows loaded options as the app has found them, and keeps the choice while searching", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const changes: Array<readonly string[]> = [];
    const queries: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MultiSelect, {
          options: [{ value: "erin", label: "Erin" }],
          defaultValue: ["erin"],
          debounceMs: 40,
          testId: "people",
          onChange: (next: readonly string[]) => {
            changes.push(next);
          },
          // Finds people by their nickname, which is not part of the options.
          onLoadOptions: async (query: string) => {
            queries.push(query);
            await Promise.resolve();
            return query === "boss" ? PEOPLE.slice(1, 2) : PEOPLE.slice(0, 1);
          },
        }),
      ),
    );
    const load = async (): Promise<void> => {
      await act(async () => {
        context.mock.timers.tick(20);
        context.mock.timers.tick(20);
        await Promise.resolve();
      });
      await act(async () => {
        await Promise.resolve();
      });
    };

    try {
      act(() => {
        tree.getByTestId("people-trigger").click();
      });
      await load();
      act(() => {
        tree.getByTestId("people-option-alice").click();
      });
      assert.deepEqual(changes.at(-1), ["erin", "alice"]);

      const search = tree.getByTestId("people-search");
      typeInto(search, "boss");
      // Nobody listed so far fits, and what the app finds is not here yet.
      assert.equal(tree.queryAll("[role='option']").length, 0);
      DomTestController.dispatchKey(search, "Enter");
      await load();
      assert.deepEqual(queries, ["", "boss"]);
      act(() => {
        tree.getByTestId("people-option-bob").click();
      });
      assert.deepEqual(changes, [
        ["erin", "alice"],
        ["erin", "alice", "bob"],
      ]);
      const chips = ["erin", "alice", "bob"].map(
        (name) => tree.getByTestId(`people-chip-${name}`).textContent,
      );
      assert.deepEqual(chips, ["Erin", "Alice", "Bob"]);
    } finally {
      tree.unmount();
    }
  });

  await it("loads its options once while the app renders again", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const queries: string[] = [];
    // A new function each time, as in an app that defines it while it renders.
    const draw = (): ReturnType<typeof createElement> =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MultiSelect, {
          options: [],
          debounceMs: 40,
          testId: "people",
          onLoadOptions: async (query: string) => {
            queries.push(query);
            await Promise.resolve();
            return PEOPLE.slice(0, 1);
          },
        }),
      );
    const tree = DomTestController.renderWeb(draw());
    try {
      act(() => {
        tree.getByTestId("people-trigger").click();
      });
      for (let step = 0; step < 4; step += 1) {
        // oxlint-disable-next-line no-await-in-loop -- time passes in small steps
        await act(async () => {
          context.mock.timers.tick(20);
          await Promise.resolve();
        });
        tree.rerender(draw());
      }
      assert.deepEqual(queries, [""]);
      assert.ok(tree.getByTestId("people-option-alice").textContent.includes("Alice"));
    } finally {
      tree.unmount();
    }
  });

  await it("chooses nothing with Enter while the options are hidden behind the loading text", () => {
    const changes: Array<readonly string[]> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MultiSelect, {
          options: TAG_OPTIONS,
          creatable: true,
          loading: true,
          testId: "busy",
          onChange: (next: readonly string[]) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("busy-trigger");
      act(() => {
        trigger.click();
      });
      assert.equal(tree.queryAll("[role='option']").length, 0);
      assert.equal(trigger.getAttribute("aria-activedescendant"), null);
      const search = tree.getByTestId("busy-search");
      DomTestController.dispatchKey(search, "Enter");
      DomTestController.dispatchKey(trigger, " ");
      typeInto(search, "Rust");
      assert.equal(tree.query("[data-testid='busy-create']"), null);
      assert.deepEqual(changes, []);
    } finally {
      tree.unmount();
    }
  });
});
