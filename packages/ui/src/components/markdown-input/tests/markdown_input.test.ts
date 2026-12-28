import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Card } from "../../../../dist/components/card/index.js";
import {
  MarkdownInput,
  MarkdownInputController,
  MarkdownInputModel,
  parseMarkdownBlocks,
} from "../../../../dist/components/markdown-input/index.js";

type Edit = readonly [shortcut: string, before: string, after: string];

/** Reads a text in which `{…}` stands for the selection, or `|` for the cursor. */
function readMarked(marked: string): { text: string; start: number; end: number } {
  const start = marked.search(/[{|]/u);
  const end = marked.includes("{") ? marked.indexOf("}") - 1 : start;
  return { text: marked.replaceAll(/[{}|]/gu, ""), start, end };
}

/** Selects a part of the text, presses the button of a shortcut, and tells what is there then. */
function pressShortcut(shortcut: string, marked: string, maxLength?: number): string {
  const { text, start, end } = readMarked(marked);
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(MarkdownInput, { defaultValue: text, maxLength, testId: "md" }),
    ),
  );
  try {
    const field = tree.getByTestId("md-input");
    assert.ok(field instanceof HTMLTextAreaElement);
    act(() => {
      field.focus();
      field.setSelectionRange(start, end);
    });
    act(() => {
      tree.getByTestId(`md-shortcut-${shortcut}`).click();
    });
    assert.ok(document.activeElement === field, "the focus stays in the text");
    const { value, selectionStart: from, selectionEnd: to } = field;
    return from === to
      ? `${value.slice(0, from)}|${value.slice(from)}`
      : `${value.slice(0, from)}{${value.slice(from, to)}}${value.slice(to)}`;
  } finally {
    tree.unmount();
  }
}

/** Presses an element with the mouse, and tells whether the browser leaves the focus alone. */
function pressMouse(node: Element | null | undefined, button = 0): boolean {
  assert.ok(node instanceof HTMLElement);
  const event = new MouseEvent("mousedown", { bubbles: true, button, cancelable: true });
  act(() => {
    node.dispatchEvent(event);
    node.click();
  });
  return event.defaultPrevented;
}

await describe("MarkdownInput", async () => {
  await it("switches write/preview/split modes, applies shortcuts, and tracks live character count", () => {
    let latestValue = "";
    let latestMode = "";

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MarkdownInput, {
          defaultValue: "# Title\n\nHello **world**",
          maxLength: 200,
          testId: "md",
          onChange: (next) => {
            latestValue = next;
          },
          onModeChange: (nextMode) => {
            latestMode = nextMode;
          },
        }),
      ),
    );

    try {
      const count = tree.getByTestId("md-count");
      assert.equal(count.textContent, "24 / 200 characters");

      act(() => {
        tree.getByTestId("md-shortcut-italic").click();
      });
      assert.ok(latestValue.includes("*italic*"));

      act(() => {
        tree.getByTestId("md-mode-split").click();
      });
      assert.equal(latestMode, "split");

      const preview = tree.getByTestId("md-preview");
      assert.ok(preview.textContent.includes("Title"));
      assert.ok(preview.textContent.includes("world"));
      assert.equal(preview.querySelector("h1")?.textContent, "Title");
      assert.equal(preview.querySelector("strong")?.textContent, "world");

      act(() => {
        tree.getByTestId("md-mode-preview").click();
      });
      assert.equal(latestMode, "preview");
      assert.equal(tree.query('[data-testid="md-input"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("shows the preview below the editor where the two do not fit side by side", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", surface: { border: { width: 2 } } } },
        createElement(MarkdownInput, { defaultMode: "split", testId: "md" }),
      ),
    );
    try {
      const grid = [...tree.container.querySelectorAll("div")].find((node) =>
        node.style.gridTemplateColumns.includes("auto-fit"),
      );
      assert.equal(
        grid?.style.gridTemplateColumns,
        "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
      );
      // Only the line between the two is in sight, wherever the preview is.
      const preview = grid.lastElementChild;
      assert.ok(preview instanceof HTMLElement);
      assert.equal(grid.style.overflow, "hidden");
      assert.deepEqual(
        [preview.style.borderTopWidth, preview.style.marginTop, preview.style.marginInlineStart],
        ["2px", "-2px", "-2px"],
      );
      // `borderLeftWidth: 0` would be the same side again, and take the line away.
      assert.deepEqual(
        [preview.style.borderInlineStartWidth, preview.style.borderLeftWidth],
        ["2px", ""],
      );
    } finally {
      tree.unmount();
    }
  });

  await it("parses structured markdown blocks safely and renders in SSR", () => {
    const blocks = parseMarkdownBlocks("## Heading\n> Quote\n- Item\n```\ncode()\n```");
    assert.equal(blocks.length, 4);
    assert.equal(blocks[0]?.kind, "heading");
    assert.equal(blocks[1]?.kind, "blockquote");
    assert.equal(blocks[2]?.kind, "list-item");
    assert.equal(blocks[3]?.kind, "code-block");

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(MarkdownInput, { defaultMode: "preview", defaultValue: "# Release Notes" }),
      ),
    );
    assert.ok(html.includes("Release Notes"));
  });

  await it("supports arrow-key tab navigation with a roving tabindex and emits a single id", () => {
    let latestMode = "";
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MarkdownInput, {
          id: "md-field",
          testId: "md-kb",
          onModeChange: (nextMode) => {
            latestMode = nextMode;
          },
        }),
      ),
    );

    try {
      assert.equal(tree.container.querySelectorAll("#md-field").length, 1);
      const writeTab = tree.getByTestId("md-kb-mode-write");
      assert.equal(writeTab.getAttribute("tabindex"), "0");
      assert.equal(tree.getByTestId("md-kb-mode-preview").getAttribute("tabindex"), "-1");

      DomTestController.dispatchKey(writeTab, "ArrowRight");
      assert.equal(latestMode, "preview");
      const previewTab = tree.getByTestId("md-kb-mode-preview");
      assert.equal(tree.container.ownerDocument.activeElement, previewTab);
      assert.equal(previewTab.getAttribute("tabindex"), "0");

      DomTestController.dispatchKey(previewTab, "End");
      assert.equal(latestMode, "split");
    } finally {
      tree.unmount();
    }
  });

  await it("marks what is selected, and takes the marks away again", () => {
    const edits: readonly Edit[] = [
      ["bold", "one {two} three", "one **{two}** three"],
      ["bold", "one **{two}** three", "one {two} three"],
      ["bold", "one {**two**} three", "one {two} three"],
      ["bold", "one{ two }three", "one **{two}** three"],
      ["bold", "{one **two** three}", "**{one two three}**"],
      ["bold", "**one {two} three**", "**one** {two} **three**"],
      ["italic", "one **{two}** three", "one ***{two}*** three"],
      ["italic", "one ***{two}*** three", "one **{two}** three"],
      ["italic", "**one {two** three}", "**one *{two*** *three}*"],
      ["italic", "{2 * 3 * 4}", "*{2 * 3 * 4}*"],
      ["bold", "a `{code}` b", "a **{`code`}** b"],
      // Marks end with their line, and stand behind those of the line.
      ["bold", "{one\n\ntwo}", "**{one**\n\n**two}**"],
      ["bold", "{- [ ] one\n- [ ] two}", "- [ ] **{one**\n- [ ] **two}**"],
      ["bold", "- **{one**\n- **two}**", "- {one\n- two}"],
      // A triple click also selects the end of the line.
      ["bold", "{one\n}two", "**{one}**\ntwo"],
      ["code", "one\n{two\n  three}\nfour", "one\n```\n{two\n  three}\n```\nfour"],
      ["code", "one\n```\n{two\n  three}\n```\nfour", "one\n{two\n  three}\nfour"],
      ["heading", "one {two} three", "## one {two} three"],
      ["heading", "# {one}", "## {one}"],
      ["heading", "> - {one}", "> ## {one}"],
      ["quote", "{one\n\ntwo}\nthree", "> {one\n\n> two}\nthree"],
      ["quote", "> {one\n\n> two}\nthree", "{one\n\ntwo}\nthree"],
      ["list", "{one\n1. two}\nthree", "- {one\n- two}\nthree"],
    ];
    assert.deepEqual(
      edits.map(([shortcut, before]) => pressShortcut(shortcut, before)),
      edits.map(([, , after]) => after),
    );
  });

  await it("marks the word that the cursor is in, and begins a new text elsewhere", () => {
    const edits: readonly Edit[] = [
      ["bold", "one tw|o three", "one **tw|o** three"],
      ["bold", "one **tw|o** three", "one tw|o three"],
      ["bold", "don|'t", "**don|'t**"],
      ["bold", "**one| two**", "one| two"],
      ["bold", "|", "**{bold}**"],
      ["bold", "one |two", "one **{bold}** two"],
      ["bold", "one|, two", "one **{bold}**, two"],
      ["italic", "one\n|\ntwo", "one\n*{italic}*\ntwo"],
      ["bold", "|- one", "- **{bold}** one"],
      // The second press of a shortcut ends the text that the first one has begun.
      ["bold", "**one|**", "**one**|"],
      ["bold", "**one |**", "**one** |"],
      ["italic", "***one|***", "***one*|**"],
      ["bold", "***one*|**", "***one***|"],
      ["bold", "one **|**", "one |"],
      ["heading", "one\ntw|o\nthree", "one\n## tw|o\nthree"],
      ["heading", "## tw|o", "tw|o"],
      ["heading", "one\n|", "one\n## {Heading}"],
      ["list", "|", "- {Item}"],
    ];
    assert.deepEqual(
      edits.map(([shortcut, before]) => pressShortcut(shortcut, before)),
      edits.map(([, , after]) => after),
    );
  });

  await it("knows its shortcuts on every keyboard, and leaves those of the browser alone", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MarkdownInput, { defaultValue: "one", testId: "md" }),
      ),
    );
    try {
      const field = tree.getByTestId("md-input");
      assert.ok(field instanceof HTMLTextAreaElement);
      act(() => {
        field.focus();
      });
      const pressKey = (key: string, code: string, held: KeyboardEventInit = {}): string => {
        const event = new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          code,
          ctrlKey: true,
          key,
          ...held,
        });
        act(() => {
          field.setSelectionRange(0, field.value.length);
          field.dispatchEvent(event);
        });
        return `${field.value}${event.defaultPrevented ? "" : ", left to the browser"}`;
      };
      assert.equal(pressKey("b", "KeyB"), "**one**");
      assert.equal(pressKey("b", "KeyB"), "one");
      // Dvorak and Russian.
      assert.equal(pressKey("i", "KeyG"), "*one*");
      assert.equal(pressKey("\u0448", "KeyI"), "one");
      // Most browsers open their tools with this one.
      assert.equal(pressKey("I", "KeyI", { shiftKey: true }), "one, left to the browser");
      assert.equal(pressKey("b", "KeyB", { altKey: true }), "one, left to the browser");
      assert.equal(pressKey("c", "KeyI"), "one, left to the browser");
    } finally {
      tree.unmount();
    }
  });

  await it("never cuts the text for marks that do not fit", () => {
    assert.equal(pressShortcut("bold", "{one} two", 9), "{one} two");
    assert.equal(pressShortcut("italic", "{one} two", 9), "*{one}* two");
    // An app can give a text that is too long. It can become shorter.
    assert.equal(pressShortcut("bold", "**{one}** two", 5), "{one} two");
  });

  await it("continues the text where nobody has put a cursor into it yet", () => {
    // The cursor of a field that never had the focus stands in front of the text.
    const untouched = { selectionStart: 0, selectionEnd: 0 };
    const values = MarkdownInputController.SHORTCUTS.map((shortcut) => {
      const controller = new MarkdownInputController("one\ntwo");
      controller.handleShortcut(shortcut, untouched);
      return controller.getState().value;
    });
    assert.deepEqual(values, [
      "one\ntwo **bold**",
      "one\ntwo *italic*",
      "one\ntwo `code`",
      "one\ntwo\n## Heading",
      "one\ntwo\n> Quote",
      "one\ntwo\n- Item",
    ]);
  });

  await it("takes a press on the bars around the text for one of the text", () => {
    let cardPresses = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Card,
          {
            onPress: () => {
              cardPresses += 1;
            },
          },
          createElement(MarkdownInput, { defaultValue: "one two", testId: "md" }),
        ),
      ),
    );
    try {
      const field = tree.getByTestId("md-input");
      const count = tree.getByTestId("md-count");
      const toolbar = tree.query('[role="toolbar"]');
      assert.ok(field instanceof HTMLTextAreaElement);
      const readSelection = (): readonly [boolean, number, number] => [
        document.activeElement === field,
        field.selectionStart,
        field.selectionEnd,
      ];

      // A right click opens the menu of the browser.
      assert.equal(pressMouse(count, 2), false);
      assert.equal(pressMouse(count), true);
      assert.deepEqual(readSelection(), [true, 7, 7]);

      act(() => {
        field.setSelectionRange(0, 3);
        field.blur();
      });
      assert.equal(pressMouse(toolbar?.parentElement), true);
      assert.deepEqual(readSelection(), [true, 0, 3]);

      // The buttons keep their own press.
      act(() => {
        field.blur();
      });
      assert.equal(pressMouse(tree.getByTestId("md-mode-split")), false);
      assert.equal(document.activeElement === field, false);
      assert.equal(cardPresses, 0);
    } finally {
      tree.unmount();
    }
  });

  await it("shows text that is bold and italic in the preview", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(MarkdownInput, {
          defaultMode: "preview",
          defaultValue: "***one* two** `*three*` 2 * 3 * 4",
        }),
      ),
    );
    const text = html
      .replaceAll(/<(?!\/?(?:strong|em|code)\b)[^>]*>/gu, "")
      .replaceAll(/ [a-z]+="[^"]*"/gu, "");
    assert.ok(
      text.includes(
        "<strong><em>one</em></strong><strong> two</strong> <code>*three*</code> 2 * 3 * 4",
      ),
      text,
    );
  });

  await it("wraps selections and manages modes via MarkdownInputModel and MarkdownInputController", () => {
    const model = new MarkdownInputModel("hello world", "write", false, false);
    const controller = new MarkdownInputController(model);
    const bold = MarkdownInputController.SHORTCUTS[0];
    assert.ok(bold !== undefined);
    controller.handleShortcut(bold, { selectionStart: 6, selectionEnd: 11 });
    assert.equal(controller.getState().value, "hello **world**");
    controller.handleModeChange("split");
    assert.equal(controller.getState().mode, "split");
  });
});
