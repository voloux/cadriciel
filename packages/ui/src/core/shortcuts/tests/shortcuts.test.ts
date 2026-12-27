import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { OverlayStackController } from "../../../../dist/core/overlay-stack/index.js";
import {
  ShortcutRegistryController,
  matchesShortcutKey,
} from "../../../../dist/core/shortcuts/index.js";

await describe("@voloux/ui/core/shortcuts", async () => {
  await it("resolves platform Mod keys, respects editable targets, and dispatches sequential chords", () => {
    ShortcutRegistryController.clearForTests();
    OverlayStackController.clearForTests();

    const fired: string[] = [];
    const modId = ShortcutRegistryController.register({
      combo: "Mod+K",
      handler: () => {
        fired.push("mod+k");
      },
    });
    const chordId = ShortcutRegistryController.register({
      combo: "g i",
      handler: () => {
        fired.push("g i");
      },
    });

    // Mod resolves to Meta on Apple platforms and Ctrl on non-Apple platforms
    let prevented = false;
    assert.equal(
      ShortcutRegistryController.dispatchKeyEvent(
        {
          key: "k",
          metaKey: true,
          preventDefault: () => {
            prevented = true;
          },
        },
        true,
        100,
      ),
      true,
    );
    assert.equal(prevented, true);
    assert.equal(
      ShortcutRegistryController.dispatchKeyEvent({ key: "k", metaKey: true }, false, 150),
      false,
    );
    assert.equal(
      ShortcutRegistryController.dispatchKeyEvent({ key: "k", ctrlKey: true }, false, 160),
      true,
    );

    // Sequential chord within timeout triggers handler; expired chord does not
    assert.equal(ShortcutRegistryController.dispatchKeyEvent({ key: "g" }, true, 1000), false);
    assert.equal(ShortcutRegistryController.dispatchKeyEvent({ key: "i" }, true, 1200), true);
    assert.equal(ShortcutRegistryController.dispatchKeyEvent({ key: "g" }, true, 2000), false);
    assert.equal(ShortcutRegistryController.dispatchKeyEvent({ key: "i" }, true, 3500), false);

    // Editable targets block unmodified chords and single-key shortcuts
    assert.equal(ShortcutRegistryController.isEditableTarget({ tagName: "INPUT" }), true);
    assert.equal(
      ShortcutRegistryController.isEditableTarget({
        tagName: "DIV",
        getAttribute: (name: string) => (name === "role" ? "textbox" : null),
      }),
      true,
    );
    assert.equal(
      ShortcutRegistryController.dispatchKeyEvent(
        { key: "g", target: { tagName: "TEXTAREA" } },
        true,
        4000,
      ),
      false,
    );

    assert.deepEqual(fired, ["mod+k", "mod+k", "g i"]);
    ShortcutRegistryController.unregister(modId);
    ShortcutRegistryController.unregister(chordId);
  });

  await it("finds a key by what it types, or by its place where it types no Latin letter", () => {
    const cases: ReadonlyArray<readonly [string, string, string, boolean]> = [
      ["k", "KeyK", "k", true],
      ["K", "KeyK", "k", true],
      ["л", "KeyK", "k", true],
      ["κ", "KeyK", "k", true],
      // Dvorak and French keyboards have letters in another place.
      ["t", "KeyK", "k", false],
      ["k", "KeyV", "k", true],
      ["q", "KeyA", "a", false],
      // Shift turns a digit into a sign, and a French keyboard needs it for the digit.
      ["!", "Digit1", "1", true],
      ["&", "Digit1", "1", true],
      ["1", "Digit1", "1", true],
      ["1", "Numpad1", "1", true],
      ["2", "Digit1", "1", false],
      ["Escape", "Escape", "escape", true],
      ["Enter", "Enter", "escape", false],
    ];
    for (const [key, code, wanted, isMatch] of cases) {
      assert.equal(matchesShortcutKey({ code, key }, wanted), isMatch, `${key} on ${code}`);
    }
  });

  await it("takes signs that a keyboard types with Shift", () => {
    ShortcutRegistryController.clearForTests();
    const fired: string[] = [];
    for (const combo of ["/", "?", "Shift+1", "a", "Space"]) {
      ShortcutRegistryController.register({
        combo,
        handler: () => {
          fired.push(combo);
        },
      });
    }
    const press = (key: string, code: string, shiftKey: boolean): readonly string[] => {
      ShortcutRegistryController.dispatchKeyEvent({ code, key, shiftKey }, false);
      return fired.splice(0);
    };
    assert.deepEqual(press("/", "Slash", false), ["/"], "English keyboard");
    assert.deepEqual(press("/", "Digit7", true), ["/"], "German keyboard");
    assert.deepEqual(press("?", "Slash", true), ["?"]);
    assert.deepEqual(press("!", "Digit1", true), ["Shift+1"]);
    assert.deepEqual(press("1", "Digit1", false), []);
    // Shift with a letter or the space bar stays another shortcut.
    assert.deepEqual(press("A", "KeyA", true), []);
    assert.deepEqual(press(" ", "Space", true), []);
    assert.deepEqual(press("a", "KeyA", false), ["a"]);
    ShortcutRegistryController.clearForTests();
  });

  await it("gates lower-depth shortcuts when a modal overlay is active", () => {
    ShortcutRegistryController.clearForTests();
    OverlayStackController.clearForTests();

    const fired: string[] = [];
    ShortcutRegistryController.register({
      combo: "Escape",
      scopeDepth: 0,
      handler: () => {
        fired.push("root");
      },
    });
    ShortcutRegistryController.register({
      combo: "Escape",
      scopeDepth: 2,
      handler: () => {
        fired.push("modal");
      },
    });

    const modalOverlay = OverlayStackController.register({
      depth: 2,
      parentId: null,
      isModal: true,
      outsidePressMode: "consume",
    });

    assert.equal(ShortcutRegistryController.dispatchKeyEvent({ key: "Escape" }, true, 100), true);
    assert.deepEqual(fired, ["modal"]);

    OverlayStackController.unregister(modalOverlay);
    ShortcutRegistryController.clearForTests();
  });
});
