import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { KeyShortcutMatcher } from "../../../dist/shared/index.js";

type Press = readonly [keyboard: string, held: string, typed: string, code: string];

const isPressed = ([, held, key, code]: Press, shortcut: string, isApple = true): boolean =>
  KeyShortcutMatcher.matches(
    {
      altKey: held.includes("Alt"),
      code,
      ctrlKey: held.includes("Ctrl"),
      key,
      metaKey: held.includes("Cmd"),
      shiftKey: held.includes("Shift"),
    },
    shortcut,
    isApple,
  );

await describe("KeyShortcutMatcher", async () => {
  await it("goes by what a key types, wherever the layout has it", () => {
    const presses: ReadonlyArray<readonly [press: Press, shortcut: string]> = [
      [["US", "Cmd", "b", "KeyB"], "Mod+B"],
      [["Dvorak", "Cmd", "b", "KeyN"], "Mod+B"],
      [["US", "Cmd+Shift", "X", "KeyX"], "Mod+Shift+X"],
      [["French", "Cmd", "z", "KeyW"], "Mod+Z"],
      [["Dvorak", "Cmd+Shift", ">", "KeyE"], "Mod+Shift+."],
      [["French", "Cmd+Shift", "8", "Digit8"], "Mod+Shift+8"],
      [["US", "", "Tab", "Tab"], "Tab"],
      [["US", "Cmd", "Enter", "NumpadEnter"], "Mod+Enter"],
    ];
    assert.deepEqual(
      presses.filter(([press, shortcut]) => !isPressed(press, shortcut)),
      [],
    );
  });

  await it("leaves the keys to others that only stand in the place of a shortcut", () => {
    const presses: ReadonlyArray<readonly [press: Press, shortcut: string]> = [
      // Cut, copy, and two shortcuts of browsers.
      [["Dvorak", "Cmd", "x", "KeyB"], "Mod+B"],
      [["Dvorak", "Cmd", "c", "KeyI"], "Mod+I"],
      [["Dvorak", "Cmd", ".", "KeyE"], "Mod+E"],
      [["Dvorak", "Cmd+Shift", "V", "Period"], "Mod+Shift+."],
      [["German", "Ctrl", "y", "KeyZ"], "Mod+Z"],
      [["US", "Cmd", "Escape", "Escape"], "Mod+E"],
    ];
    assert.deepEqual(
      presses.filter(([press, shortcut]) => isPressed(press, shortcut, !press[1].includes("Ctrl"))),
      [],
    );
  });

  await it("goes by the place of a key that types none of the letters and digits", () => {
    const presses: ReadonlyArray<readonly [press: Press, shortcut: string]> = [
      [["Russian", "Ctrl", "и", "KeyB"], "Mod+B"],
      [["Greek", "Ctrl", "β", "KeyB"], "Mod+B"],
      [["US", "Ctrl+Shift", "*", "Digit8"], "Mod+Shift+8"],
      [["German", "Ctrl+Shift", "(", "Digit8"], "Mod+Shift+8"],
      [["German", "Ctrl+Shift", ":", "Period"], "Mod+Shift+."],
    ];
    assert.deepEqual(
      presses.filter(([press, shortcut]) => !isPressed(press, shortcut, false)),
      [],
    );
    // Option turns letters and digits into signs.
    assert.equal(isPressed(["US", "Cmd+Alt", "ç", "KeyC"], "Mod+Alt+C"), true);
    assert.equal(isPressed(["US", "Cmd+Alt", "™", "Digit2"], "Mod+Alt+2"), true);
  });

  await it("compares all keys that are held, and knows the main one of the platform", () => {
    assert.equal(isPressed(["US", "Cmd", "b", "KeyB"], "Mod+B", false), false);
    assert.equal(isPressed(["US", "Ctrl", "b", "KeyB"], "Mod+B"), false);
    assert.equal(isPressed(["US", "Cmd+Ctrl", "b", "KeyB"], "Mod+B"), false);
    assert.equal(isPressed(["US", "Cmd+Shift", "B", "KeyB"], "Mod+B"), false);
    assert.equal(isPressed(["US", "Cmd+Alt", "∫", "KeyB"], "Mod+B"), false);
    assert.equal(isPressed(["US", "", "b", "KeyB"], "Mod+B"), false);
  });
});
