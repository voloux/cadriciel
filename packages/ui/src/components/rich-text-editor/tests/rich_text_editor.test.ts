import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxI18nProvider } from "@voloux/ui/i18n";
import { deMessages } from "@voloux/ui/i18n/locales/de";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  defaultSlashCommands,
  RichTextEditor,
  RichTextEditorController,
} from "../../../../dist/components/rich-text-editor/index.js";

import type { ReactElement } from "react";

function editorTree(props: Record<string, unknown>): ReactElement {
  return createElement(
    VolouxProvider,
    { config: { preset: "elevated" } },
    createElement(RichTextEditor, { testId: "rte", ...props }),
  );
}

function dispatchInput(root: HTMLElement, inputType: string, data: string | null = null): void {
  act(() => {
    root.dispatchEvent(
      new InputEvent("beforeinput", { inputType, data, bubbles: true, cancelable: true }),
    );
  });
}

function typeText(root: HTMLElement, text: string): void {
  for (const character of text) {
    if (character === "\n") {
      dispatchInput(root, "insertParagraph");
    } else {
      dispatchInput(root, "insertText", character);
    }
  }
}

function setInputValue(element: HTMLElement, nextValue: string): void {
  if (!(element instanceof HTMLInputElement)) {
    throw new TypeError("Expected HTMLInputElement");
  }
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(element, nextValue);
  const propsKey = Object.keys(element).find((key) => key.startsWith("__reactProps$"));
  if (propsKey === undefined) {
    throw new Error("React props not found on input element");
  }
  const reactProps: unknown = Reflect.get(element, propsKey);
  if (typeof reactProps === "object" && reactProps !== null && "onChange" in reactProps) {
    const handler: unknown = Reflect.get(reactProps, "onChange");
    if (typeof handler === "function") {
      act(() => {
        Reflect.apply(handler, undefined, [{ target: element, currentTarget: element }]);
      });
    }
  }
}

function placeCaretAtEnd(root: HTMLElement): void {
  act(() => {
    root.focus();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let last: Node | null = null;
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      last = node;
    }
    const selection = document.getSelection();
    if (last !== null && selection !== null) {
      const end = last.textContent?.length ?? 0;
      selection.setBaseAndExtent(last, end, last, end);
    }
  });
}

function findText(root: HTMLElement, text: string): readonly [node: Node, offset: number] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const offset = node.textContent?.indexOf(text) ?? -1;
    if (offset >= 0) {
      return [node, offset];
    }
  }
  throw new Error(`Expected the text ${text}`);
}

/**
 * Selects a line with a triple click as Chrome and Safari do, up to the start of the next one. Then
 * types an X and makes it a heading, and returns the values of both steps.
 */
function replaceLine(defaultValue: string, line: string, next: string): readonly string[] {
  const changes: string[] = [];
  const tree = DomTestController.renderWeb(
    editorTree({
      defaultValue,
      onChange: (value: string) => {
        changes.push(value);
      },
    }),
  );
  try {
    const root = tree.getByTestId("rte-input");
    act(() => {
      root.focus();
      root.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, detail: 3 }));
      document.getSelection()?.setBaseAndExtent(...findText(root, line), ...findText(root, next));
      root.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, detail: 3 }));
    });
    typeText(root, "X");
    act(() => {
      tree.getByTestId("rte-format-heading1").click();
    });
    return changes;
  } finally {
    tree.unmount();
  }
}

await describe("RichTextEditor", async () => {
  await it("renders a WYSIWYG document, toolbar, and history controls during SSR", () => {
    const html = DomTestController.renderSsr(editorTree({ defaultValue: "# Title\n\n- [x] done" }));
    assert.match(html, /role="textbox"/u);
    assert.match(html, /<h1[^>]*data-vx-content/u);
    assert.match(html, /role="checkbox"/u);
    assert.match(html, /aria-label="Undo/u);
    assert.match(html, /role="toolbar"/u);
  });

  await it("formats Markdown shortcuts as they are typed", () => {
    const changes: string[] = [];
    const tree = DomTestController.renderWeb(
      editorTree({
        onChange: (next: string) => {
          changes.push(next);
        },
      }),
    );
    try {
      const root = tree.getByTestId("rte-input");
      act(() => {
        root.focus();
      });
      typeText(root, "# Title\nSome **bold** text\n- item");
      assert.equal(changes.at(-1), "# Title\n\nSome **bold** text\n\n- item");
      assert.notEqual(root.querySelector("h1"), null);
      assert.notEqual(root.querySelector("li"), null);
    } finally {
      tree.unmount();
    }
  });

  await it("reverts a Markdown shortcut to literal text on immediate Backspace", () => {
    const changes: string[] = [];
    const tree = DomTestController.renderWeb(
      editorTree({
        onChange: (next: string) => {
          changes.push(next);
        },
      }),
    );
    try {
      const root = tree.getByTestId("rte-input");
      act(() => {
        root.focus();
      });
      typeText(root, "# ");
      assert.notEqual(root.querySelector("h1"), null);
      dispatchInput(root, "deleteContentBackward");
      assert.equal(changes.at(-1), "\\# ");
      assert.equal(root.querySelector("h1"), null);
    } finally {
      tree.unmount();
    }
  });

  await it("applies toolbar formatting to the selection and undoes it", () => {
    const changes: string[] = [];
    const tree = DomTestController.renderWeb(
      editorTree({
        defaultValue: "Hello",
        onChange: (next: string) => {
          changes.push(next);
        },
      }),
    );
    try {
      const root = tree.getByTestId("rte-input");
      act(() => {
        root.focus();
      });
      DomTestController.dispatchKey(root, "a", { ctrlKey: true });
      act(() => {
        tree.getByTestId("rte-format-bold").click();
      });
      assert.equal(changes.at(-1), "**Hello**");
      assert.equal(tree.getByTestId("rte-format-bold").getAttribute("aria-pressed"), "true");
      act(() => {
        tree.getByTestId("rte-format-undo").click();
      });
      assert.equal(changes.at(-1), "Hello");
    } finally {
      tree.unmount();
    }
  });

  await it("inserts, previews, and removes links through the link panel", () => {
    const changes: string[] = [];
    const tree = DomTestController.renderWeb(
      editorTree({
        defaultValue: "Voloux",
        onChange: (next: string) => {
          changes.push(next);
        },
      }),
    );
    try {
      const root = tree.getByTestId("rte-input");
      act(() => {
        root.focus();
      });
      DomTestController.dispatchKey(root, "a", { ctrlKey: true });
      act(() => {
        tree.getByTestId("rte-format-link").click();
      });
      setInputValue(tree.getByTestId("rte-link-url"), "https://voloux.dev");
      act(() => {
        tree.getByTestId("rte-link-apply").click();
      });
      assert.equal(changes.at(-1), "[Voloux](https://voloux.dev)");
      const link = root.querySelector("a[data-vx-link]");
      assert.equal(link?.getAttribute("href"), "https://voloux.dev");

      act(() => {
        tree.getByTestId("rte-link-remove").click();
      });
      assert.equal(changes.at(-1), "Voloux");
      assert.equal(root.querySelector("a[data-vx-link]"), null);
    } finally {
      tree.unmount();
    }
  });

  await it("names the buttons of the link panel in the language of the app", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxI18nProvider,
        { locale: "de", messages: deMessages },
        editorTree({ defaultValue: "Voloux" }),
      ),
    );
    try {
      const root = tree.getByTestId("rte-input");
      act(() => {
        root.focus();
      });
      DomTestController.dispatchKey(root, "a", { ctrlKey: true });
      act(() => {
        tree.getByTestId("rte-format-link").click();
      });
      assert.equal(tree.getByTestId("rte-link-cancel").textContent, "Abbrechen");
    } finally {
      tree.unmount();
    }
  });

  await it("toggles task checkboxes directly and emits Markdown updates", () => {
    const changes: string[] = [];
    const tree = DomTestController.renderWeb(
      editorTree({
        defaultValue: "- [ ] Ship editor",
        onChange: (next: string) => {
          changes.push(next);
        },
      }),
    );
    try {
      const checkbox = tree.query("[data-vx-task-toggle]");
      if (checkbox === null) {
        assert.fail("Expected task checkbox to be rendered");
      }
      // The arrow keys of Chrome stop at a box that is empty, so the mark is only hidden.
      const readMark = (): string | undefined =>
        tree.query("[data-vx-task-toggle] svg")?.style.opacity;
      assert.equal(checkbox.getAttribute("aria-checked"), "false");
      assert.equal(readMark(), "0");
      act(() => {
        checkbox.click();
      });
      assert.equal(changes.at(-1), "- [x] Ship editor");
      assert.equal(tree.query("[data-vx-task-toggle]")?.getAttribute("aria-checked"), "true");
      assert.equal(readMark(), "1");
    } finally {
      tree.unmount();
    }
  });

  await it("enforces maxLength and renders word and character counts", () => {
    const changes: string[] = [];
    const tree = DomTestController.renderWeb(
      editorTree({
        maxLength: 5,
        showCount: true,
        onChange: (next: string) => {
          changes.push(next);
        },
      }),
    );
    try {
      const root = tree.getByTestId("rte-input");
      act(() => {
        root.focus();
      });
      typeText(root, "abcdefg");
      assert.equal(changes.at(-1), "abcde");
      const footer = tree.getByTestId("rte-count");
      assert.match(footer.textContent, /1 word/u);
      assert.match(footer.textContent, /5 \/ 5/u);
    } finally {
      tree.unmount();
    }
  });

  await it("rejects edits when readOnly or disabled and supports keyboard shortcuts with toolbar='none'", () => {
    const readOnlyChanges: string[] = [];
    const readOnlyTree = DomTestController.renderWeb(
      editorTree({
        defaultValue: "Locked",
        readOnly: true,
        onChange: (next: string) => {
          readOnlyChanges.push(next);
        },
      }),
    );
    try {
      const root = readOnlyTree.getByTestId("rte-input");
      typeText(root, "nope");
      assert.equal(readOnlyChanges.length, 0);
      assert.equal(root.getAttribute("aria-readonly"), "true");
    } finally {
      readOnlyTree.unmount();
    }

    const disabledChanges: string[] = [];
    const disabledTree = DomTestController.renderWeb(
      editorTree({
        defaultValue: "Off",
        disabled: true,
        onChange: (next: string) => {
          disabledChanges.push(next);
        },
      }),
    );
    try {
      const root = disabledTree.getByTestId("rte-input");
      typeText(root, "nope");
      assert.equal(disabledChanges.length, 0);
      assert.equal(root.getAttribute("aria-disabled"), "true");
    } finally {
      disabledTree.unmount();
    }

    const noToolbarChanges: string[] = [];
    const noToolbarTree = DomTestController.renderWeb(
      editorTree({
        defaultValue: "Hello",
        toolbar: "none",
        onChange: (next: string) => {
          noToolbarChanges.push(next);
        },
      }),
    );
    try {
      assert.equal(noToolbarTree.query("[data-testid='rte-toolbar']"), null);
      const root = noToolbarTree.getByTestId("rte-input");
      act(() => {
        root.focus();
      });
      DomTestController.dispatchKey(root, "a", { ctrlKey: true });
      DomTestController.dispatchKey(root, "b", { ctrlKey: true });
      assert.equal(noToolbarChanges.at(-1), "**Hello**");
    } finally {
      noToolbarTree.unmount();
    }
  });

  await it("goes by the letter of a shortcut on keyboards that have it in another place", () => {
    const changes: string[] = [];
    const tree = DomTestController.renderWeb(
      editorTree({
        defaultValue: "Hello",
        onChange: (next: string) => {
          changes.push(next);
        },
      }),
    );
    try {
      const root = tree.getByTestId("rte-input");
      act(() => {
        root.focus();
      });
      DomTestController.dispatchKey(root, "a", { ctrlKey: true });
      const pressKey = (key: string, code: string): boolean => {
        const event = new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          code,
          ctrlKey: true,
          key,
        });
        act(() => {
          root.dispatchEvent(event);
        });
        return event.defaultPrevented;
      };
      // Copy and cut on a Dvorak keyboard, in the places of I and B on others.
      assert.deepEqual([pressKey("c", "KeyI"), pressKey("x", "KeyB")], [false, false]);
      assert.deepEqual(changes, []);
      assert.equal(pressKey("b", "KeyN"), true);
      assert.deepEqual(changes, ["**Hello**"]);
      // A Russian keyboard has no Latin letters.
      assert.equal(pressKey("\u0438", "KeyB"), true);
      assert.deepEqual(changes, ["**Hello**", "Hello"]);
    } finally {
      tree.unmount();
    }
  });

  await it("changes only the line that a triple click selects", () => {
    assert.deepEqual(replaceLine("one\n\ntwo", "one", "two"), ["X\n\ntwo", "# X\n\ntwo"]);
    assert.deepEqual(replaceLine("one\n\n---\n\ntwo", "one", "two"), [
      "X\n\n---\n\ntwo",
      "# X\n\n---\n\ntwo",
    ]);
    assert.equal(
      replaceLine("```\none\ntwo\nthree\n```", "two", "three")[0],
      "```\none\nX\nthree\n```",
    );
  });

  await it("supports roving keyboard navigation across toolbar buttons", () => {
    const tree = DomTestController.renderWeb(editorTree({ defaultValue: "Hello" }));
    try {
      const toolbar = tree.getByTestId("rte-toolbar");
      const buttons = [...toolbar.querySelectorAll("button")];
      const first = buttons.at(0);
      const second = buttons.at(1);
      const last = buttons.at(-1);
      if (first === undefined || second === undefined || last === undefined) {
        assert.fail("Expected toolbar buttons to be rendered");
      }
      assert.equal(first.tabIndex, 0);
      assert.equal(second.tabIndex, -1);

      DomTestController.dispatchKey(toolbar, "ArrowRight");
      assert.equal(first.tabIndex, -1);
      assert.equal(second.tabIndex, 0);

      DomTestController.dispatchKey(toolbar, "End");
      assert.equal(last.tabIndex, 0);

      DomTestController.dispatchKey(toolbar, "Home");
      assert.equal(first.tabIndex, 0);
    } finally {
      tree.unmount();
    }
  });

  await it("names the highlighted command whatever an app calls it", () => {
    const command = { type: "insertDivider" } as const;
    const tree = DomTestController.renderWeb(
      editorTree({
        slashCommands: [
          { id: "big line", label: "Line", description: "", icon: "dash", command },
          { id: "small line", label: "Small line", description: "", icon: "dash", command },
        ],
      }),
    );
    try {
      const root = tree.getByTestId("rte-input");
      act(() => {
        root.focus();
      });
      typeText(root, "/");
      DomTestController.dispatchKey(root, "ArrowDown");
      const id = root.getAttribute("aria-activedescendant") ?? "";
      assert.doesNotMatch(id, /\s/u);
      assert.match(root.ownerDocument.getElementById(id)?.textContent ?? "", /Small line/u);
    } finally {
      tree.unmount();
    }
  });

  await it("opens the slash menu, filters it, and runs the chosen block command", () => {
    const changes: string[] = [];
    const tree = DomTestController.renderWeb(
      editorTree({
        onChange: (next: string) => {
          changes.push(next);
        },
      }),
    );
    try {
      const root = tree.getByTestId("rte-input");
      act(() => {
        root.focus();
      });
      typeText(root, "/quo");
      const menu = tree.getByTestId("rte-slash-menu");
      assert.equal(menu.getAttribute("role"), "listbox");
      assert.equal(root.getAttribute("aria-controls"), menu.id);
      DomTestController.dispatchKey(root, "Enter");
      // Simulate browsers/CDP emitting a follow-up `insertParagraph` after a prevented Enter keydown.
      dispatchInput(root, "insertParagraph");
      assert.notEqual(root.querySelector("blockquote"), null);
      typeText(root, "Wise words");
      assert.equal(changes.at(-1), "> Wise words");
      assert.equal(tree.query("[data-testid='rte-slash-menu']"), null);
    } finally {
      tree.unmount();
    }
  });

  await it("resets to a plain paragraph after Select All and Backspace so Markdown triggers fire immediately", () => {
    const changes: string[] = [];
    const tree = DomTestController.renderWeb(
      editorTree({
        defaultValue: "## Title\n\nBody",
        onChange: (next: string) => {
          changes.push(next);
        },
      }),
    );
    try {
      const root = tree.getByTestId("rte-input");
      act(() => {
        root.focus();
      });
      DomTestController.dispatchKey(root, "a", { ctrlKey: true });
      dispatchInput(root, "deleteContentBackward");
      typeText(root, "# Fresh");
      assert.equal(changes.at(-1), "# Fresh");
      assert.notEqual(root.querySelector("h1"), null);
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the caret position when typing into existing content", () => {
    const changes: string[] = [];
    const tree = DomTestController.renderWeb(
      editorTree({
        defaultValue: "Hello",
        onChange: (next: string) => {
          changes.push(next);
        },
      }),
    );
    try {
      const root = tree.getByTestId("rte-input");
      placeCaretAtEnd(root);
      typeText(root, " *world* ");
      assert.equal(changes.at(-1), "Hello *world* ");
    } finally {
      tree.unmount();
    }
  });

  await it("renders in Electron and activates links on Mod+click", () => {
    const activated: string[] = [];
    const tree = DomTestController.renderElectron(
      editorTree({
        defaultValue: "[Docs](https://voloux.dev)",
        onLinkActivate: (href: string) => {
          activated.push(href);
        },
      }),
    );
    try {
      const link = tree.query("a[data-vx-link]");
      assert.notEqual(link, null);
      act(() => {
        link?.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true }),
        );
      });
      assert.deepEqual(activated, ["https://voloux.dev"]);
    } finally {
      tree.unmount();
    }
  });

  await it("formats the labels of shortcuts and finds commands by other names", () => {
    assert.equal(RichTextEditorController.shortcutLabel("Mod+Shift+X", true), "⌘⇧X");
    assert.equal(RichTextEditorController.shortcutLabel("Mod+Shift+X", false), "Ctrl+Shift+X");
    assert.equal(
      RichTextEditorController.filterSlashCommands(defaultSlashCommands, "todo")[0]?.id,
      "task",
    );
  });
});
