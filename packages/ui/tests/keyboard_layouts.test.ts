import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  AudioPlayer,
  DataTable,
  DiffViewer,
  List,
  SignaturePad,
  TreeView,
  VideoPlayer,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

type Page = ReturnType<typeof DomTestController.renderWeb>;

const IDS = ["one", "two"];

/** Components whose rows can be selected together, and a part of them that takes the keys. */
const SELECTABLE: ReadonlyArray<{
  readonly name: string;
  readonly pressed: string;
  readonly render: (onSelect: (ids: readonly string[]) => void) => ReactElement;
}> = [
  {
    name: "DataTable",
    pressed: "control-cell-one-id",
    render: (onSelect) =>
      createElement(DataTable<{ readonly id: string }>, {
        columns: [{ id: "id", header: "Id" }],
        getRowId: (row) => row.id,
        rows: IDS.map((id) => ({ id })),
        selectable: true,
        testId: "control",
        onSelectionChange: onSelect,
      }),
  },
  {
    name: "List",
    pressed: "control-item-0",
    render: (onSelect) =>
      createElement(List<string>, {
        getItemKey: (item) => item,
        items: IDS,
        renderItem: (item) => item,
        selectionMode: "multiple",
        testId: "control",
        onSelectionChange: onSelect,
      }),
  },
  {
    name: "TreeView",
    pressed: "control-item-one",
    render: (onSelect) =>
      createElement(TreeView, {
        multiple: true,
        nodes: IDS.map((id) => ({ id, label: id })),
        testId: "control",
        onSelect,
      }),
  },
];

function render(element: ReactElement): Page {
  return DomTestController.renderWeb(createElement(VolouxProvider, null, element));
}

/**
 * Presses a key that types `key`, and has the place that `code` names on a US keyboard. Returns
 * whether something has used it.
 */
function press(node: Element, init: KeyboardEventInit): boolean {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  act(() => {
    node.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

function pressCtrl(node: Element, key: string, code: string, shiftKey = false): void {
  press(node, { code, ctrlKey: true, key, shiftKey });
}

function drawStroke(canvas: HTMLElement): void {
  act(() => {
    for (const [type, clientX] of [
      ["pointerdown", 20],
      ["pointermove", 80],
      ["pointerup", 140],
    ] as const) {
      canvas.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX, clientY: 80 }));
    }
  });
}

await describe("Keyboard layouts", async () => {
  await it("select all rows also without Latin letters, but not with another letter", () => {
    for (const { name, pressed, render: renderRows } of SELECTABLE) {
      const selected: Array<readonly string[]> = [];
      const view = render(
        renderRows((ids) => {
          selected.push([...ids]);
        }),
      );
      try {
        const node = view.getByTestId(pressed);
        // Ctrl+Q on a French keyboard, where Q is in the place of A.
        pressCtrl(node, "q", "KeyA");
        assert.deepEqual(selected, [], `${name}, French Q`);
        // Russian.
        pressCtrl(node, "ф", "KeyA");
        assert.deepEqual(selected, [IDS], `${name}, Russian`);
      } finally {
        view.unmount();
      }
    }
  });

  await it("take the single keys of players and diffs also without Latin letters", () => {
    const src = "https://example.com/file";
    const cases = [
      {
        element: createElement(AudioPlayer, {
          durationSec: 60,
          src,
          testId: "control",
          title: "Song",
        }),
        keys: [
          ["л", "KeyK"],
          ["ь", "KeyM"],
        ],
        name: "AudioPlayer",
        pressed: "control",
      },
      {
        element: createElement(VideoPlayer, { src, testId: "control", title: "Film" }),
        keys: [
          ["л", "KeyK"],
          ["ь", "KeyM"],
          ["а", "KeyF"],
        ],
        name: "VideoPlayer",
        pressed: "control",
      },
      {
        element: createElement(DiffViewer, { after: "a\nc", before: "a\nb", testId: "control" }),
        keys: [
          ["т", "KeyN"],
          ["з", "KeyP"],
        ],
        name: "DiffViewer",
        pressed: "control-stats",
      },
    ];
    for (const { element, keys, name, pressed } of cases) {
      const view = render(element);
      try {
        const node = view.getByTestId(pressed);
        for (const [key = "", code = ""] of keys) {
          assert.equal(press(node, { code, key }), true, `${name}, ${key} on ${code}`);
          assert.equal(press(node, { code, key: "w" }), false, `${name}, W on ${code}`);
        }
      } finally {
        view.unmount();
      }
    }
  });

  await it("undo and redo a signature also without Latin letters", () => {
    const counts: number[] = [];
    const view = render(
      createElement(SignaturePad, {
        height: 160,
        testId: "pad",
        width: 320,
        onChange: (paths) => {
          counts.push(paths.length);
        },
      }),
    );
    try {
      const canvas = view.getByTestId("pad-canvas");
      drawStroke(canvas);
      drawStroke(canvas);
      assert.deepEqual(counts.splice(0), [1, 2]);

      pressCtrl(canvas, "я", "KeyZ");
      pressCtrl(canvas, "я", "KeyZ");
      pressCtrl(canvas, "Я", "KeyZ", true);
      pressCtrl(canvas, "н", "KeyY");
      assert.deepEqual(counts.splice(0), [1, 0, 1, 2]);

      // A German keyboard has Y and Z the other way round.
      pressCtrl(canvas, "z", "KeyY");
      pressCtrl(canvas, "y", "KeyZ");
      assert.deepEqual(counts, [1, 2]);
    } finally {
      view.unmount();
    }
  });
});
