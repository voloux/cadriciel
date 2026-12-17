import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  RichTextEngineController,
  RichTextMarkdownParser,
  RichTextMarkdownSerializer,
  RichTextPositionEngine,
} from "../../../../dist/core/rich-text/index.js";

function createEngine(
  value = "",
  maxLength?: number,
): { readonly engine: RichTextEngineController; readonly changes: string[] } {
  const changes: string[] = [];
  const engine = new RichTextEngineController({
    mode: "document",
    value,
    maxLength,
    onChange: (markdown) => {
      changes.push(markdown);
    },
  });
  return { engine, changes };
}

function typeInto(engine: RichTextEngineController, text: string): void {
  for (const character of text) {
    if (character === "\n") {
      engine.insertParagraph();
    } else {
      engine.insertText(character);
    }
  }
}

await describe("RichTextMarkdown round trip", async () => {
  await it("preserves canonical Markdown for every supported construct", () => {
    const samples = [
      "# Title\n\nSome **bold** and *italic* and <u>under</u> and ~~strike~~ and `code`.",
      "- one\n- two\n    - nested\n- three",
      "- [ ] todo\n- [x] done",
      "> quoted **text**",
      "```ts\nconst x = 1;\n```",
      "before\n\n---\n\nafter",
      "[Voloux](https://voloux.dev) and <https://example.com>",
      "line one\\\nline two",
      "para\n\n<br>\n\npara2",
      "Escapes: \\*not bold\\* and 2 \\< 3",
    ];
    for (const sample of samples) {
      assert.equal(
        RichTextMarkdownSerializer.serialize(RichTextMarkdownParser.parse(sample)),
        sample,
      );
    }
  });

  await it("parses block structure into typed blocks", () => {
    const document = RichTextMarkdownParser.parse("## Heading\n\n1. one\n2. two\n\n> quote\n\n---");
    assert.deepEqual(
      document.blocks.map((block) => block.type),
      ["heading2", "ordered", "ordered", "quote", "divider", "paragraph"],
    );
  });

  await it("drops unsafe link protocols", () => {
    const scheme = ["java", "script:"].join("");
    const markdown = RichTextMarkdownSerializer.serialize(
      RichTextMarkdownParser.parse(`[click](${scheme}alert(1))`),
    );
    assert.equal(markdown.includes(scheme), false);
  });
});

await describe("RichTextEngineController typing", async () => {
  await it("converts Markdown shortcuts into formatting as the user types", () => {
    const cases: ReadonlyArray<readonly [string, string]> = [
      ["# Hello", "# Hello"],
      ["**bold** x", "**bold** x"],
      ["*it* ", "*it* "],
      ["`c` ", "`c` "],
      ["- a\nb", "- a\n- b"],
      ["- a\n\nb", "- a\n\nb"],
      ["1. a\nb", "1. a\n2. b"],
      ["[ ] task", "- [ ] task"],
      ["> q", "> q"],
      ["---", "---"],
      ["see https://x.com ", "see <https://x.com> "],
    ];
    for (const [typed, expected] of cases) {
      const { engine } = createEngine();
      typeInto(engine, typed);
      assert.equal(engine.getMarkdown(), expected, `typing ${JSON.stringify(typed)}`);
    }
  });

  await it("restores the literal trigger when Backspace follows a shortcut", () => {
    const { engine } = createEngine();
    typeInto(engine, "# ");
    assert.equal(engine.getState().document.blocks[0]?.type, "heading1");
    engine.deleteContent("backward");
    assert.equal(engine.getMarkdown(), "\\# ");
  });

  await it("applies stored marks to the next typed text", () => {
    const { engine } = createEngine();
    engine.execute({ type: "toggleMark", mark: "bold" });
    typeInto(engine, "hi");
    assert.equal(engine.getMarkdown(), "**hi**");
  });

  await it("exits a code block on Enter at an empty trailing line", () => {
    const { engine } = createEngine();
    typeInto(engine, "```\ncode\n\nafter");
    assert.equal(engine.getMarkdown(), "```\ncode\n```\n\nafter");
  });

  await it("coalesces typing into undo steps and redoes them", () => {
    const { engine } = createEngine();
    typeInto(engine, "hello world");
    engine.undo();
    assert.equal(engine.getMarkdown(), "hello");
    engine.redo();
    assert.equal(engine.getMarkdown(), "hello world");
  });

  await it("indents list items and links selections", () => {
    const list = createEngine("- a\n- b").engine;
    list.setSelection(RichTextPositionEngine.collapsed({ block: 1, offset: 0 }));
    list.execute({ type: "indent" });
    assert.equal(list.getMarkdown(), "- a\n    - b");

    const link = createEngine("hello").engine;
    link.setSelection({ anchor: { block: 0, offset: 0 }, focus: { block: 0, offset: 5 } });
    link.execute({ type: "setLink", href: "https://a.com" });
    assert.equal(link.getMarkdown(), "[hello](https://a.com)");
  });

  await it("enforces maxLength and reports stats", () => {
    const { engine } = createEngine("", 5);
    typeInto(engine, "abcdefg");
    assert.equal(engine.getMarkdown(), "abcde");
    assert.deepEqual(engine.getStats(), { characters: 5, words: 1 });
  });

  await it("resets the document to an empty paragraph when deleting a full-document selection", () => {
    for (const direction of ["backward", "forward"] as const) {
      const { engine } = createEngine("## Heading\n\nBody");
      engine.selectAll();
      engine.deleteContent(direction);
      const blocks = engine.getState().document.blocks;
      assert.equal(blocks.length, 1);
      assert.equal(blocks[0]?.type, "paragraph");
      assert.equal(engine.getMarkdown(), "");
    }
  });

  await it("runs slash commands as a single edit", () => {
    const { engine } = createEngine();
    typeInto(engine, "/hea");
    assert.equal(engine.getState().slashQuery, "hea");
    engine.executeSlashCommand({ type: "setBlockType", blockType: "heading1" });
    typeInto(engine, "T");
    assert.equal(engine.getMarkdown(), "# T");
  });

  await it("emits onChange only for content changes and ignores edits when read-only", () => {
    const { engine, changes } = createEngine("x");
    engine.setSelection(RichTextPositionEngine.collapsed({ block: 0, offset: 1 }));
    assert.equal(changes.length, 0);
    typeInto(engine, "y");
    assert.deepEqual(changes, ["xy"]);
    engine.syncOptions({ controlled: false, disabled: false, readOnly: true });
    typeInto(engine, "z");
    assert.equal(engine.getMarkdown(), "xy");
  });

  await it("adopts controlled value changes without emitting them back", () => {
    const { engine, changes } = createEngine("one");
    engine.syncOptions({ controlled: true, value: "**two**", disabled: false, readOnly: false });
    assert.equal(engine.getMarkdown(), "**two**");
    assert.equal(changes.length, 0);
  });
});

await describe("RichTextEngineController source mode", async () => {
  await it("continues lists when Enter is typed into Markdown source", () => {
    const engine = new RichTextEngineController({ mode: "source", value: "" });
    engine.setSource("- a", { start: 3, end: 3 });
    engine.setSource("- a\n", { start: 4, end: 4 });
    assert.equal(engine.getMarkdown(), "- a\n- ");
  });

  await it("produces highlight segments that tile the source exactly", () => {
    const engine = new RichTextEngineController({
      mode: "source",
      value: "# Hi **there**\n\n- [x] done",
    });
    const segments = engine.getState().segments;
    assert.equal(segments.map((segment) => segment.text).join(""), "# Hi **there**\n\n- [x] done");
  });
});
