import { isComposingKeyEvent } from "../../composition/utils/is_composing_key_event.js";
import { BaseModel } from "../../mvc/models/base_model.js";
import { OverlayStackModel } from "../../overlay-stack/models/overlay_stack_model.js";
import { matchesShortcutKey } from "../utils/matches_shortcut_key.js";

import type { ShortcutBinding } from "../types/shortcut_binding.js";
import type { ShortcutKeyEvent } from "../types/shortcut_key_event.js";
import type { ShortcutOptions } from "../types/shortcut_options.js";

export class ShortcutRegistryModel extends BaseModel<{ readonly count: number }> {
  static readonly #bindings: ShortcutBinding[] = [];
  static readonly #chordBuffer: Array<{
    readonly key: string;
    readonly code: string | undefined;
    readonly atMs: number;
  }> = [];
  static readonly #handledEvents = new WeakSet<object>();
  static #chordTimeoutMs = 800;

  constructor() {
    super({ count: ShortcutRegistryModel.#bindings.length });
  }

  static setChordTimeoutMs(timeoutMs: number): void {
    ShortcutRegistryModel.#chordTimeoutMs = Math.max(150, timeoutMs);
  }

  static parseCombo(combo: string): ShortcutBinding["steps"] {
    const rawSteps = combo
      .trim()
      .split(/\s+/u)
      .filter((part) => part.length > 0);
    return rawSteps.map((step) => {
      const tokens = step.split("+").filter((part) => part.length > 0);
      let mod = false;
      let ctrl = false;
      let meta = false;
      let alt = false;
      let shift = false;
      let key = "";

      for (const token of tokens) {
        const lower = token.toLowerCase();
        if (lower === "mod" || lower === "$mod") {
          mod = true;
        } else if (lower === "ctrl" || lower === "control") {
          ctrl = true;
        } else if (lower === "meta" || lower === "cmd" || lower === "command") {
          meta = true;
        } else if (lower === "alt" || lower === "option") {
          alt = true;
        } else if (lower === "shift") {
          shift = true;
        } else {
          key = lower === "space" ? " " : lower;
        }
      }
      return { key, mod, ctrl, meta, alt, shift };
    });
  }

  static register(options: ShortcutOptions): symbol {
    const id = Symbol(`voloux-shortcut:${options.combo}`);
    const steps = ShortcutRegistryModel.parseCombo(options.combo);
    ShortcutRegistryModel.#bindings.push({
      id,
      combo: options.combo,
      steps,
      scopeDepth: options.scopeDepth ?? 0,
      allowInEditable: options.allowInEditable ?? false,
      preventDefault: options.preventDefault ?? true,
      handler: options.handler,
    });
    return id;
  }

  static unregister(id: symbol): void {
    const index = ShortcutRegistryModel.#bindings.findIndex((entry) => entry.id === id);
    if (index !== -1) {
      ShortcutRegistryModel.#bindings.splice(index, 1);
    }
  }

  static isEditableTarget(target: unknown): boolean {
    if (typeof target !== "object" || target === null) {
      return false;
    }
    const tagRaw: unknown = Reflect.get(target, "tagName");
    const tag = typeof tagRaw === "string" ? tagRaw.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
      return true;
    }
    if (Reflect.get(target, "isContentEditable") === true) {
      return true;
    }
    const getAttr: unknown = Reflect.get(target, "getAttribute");
    if (typeof getAttr === "function") {
      const ce: unknown = Reflect.apply(getAttr, target, ["contenteditable"]);
      if (ce === "" || ce === "true" || ce === "plaintext-only") {
        return true;
      }
      const role: unknown = Reflect.apply(getAttr, target, ["role"]);
      if (role === "textbox" || role === "combobox" || role === "searchbox") {
        return true;
      }
    }
    return false;
  }

  static dispatchKeyEvent(
    event: ShortcutKeyEvent,
    isApplePlatform: boolean,
    nowMs: number = Date.now(),
  ): boolean {
    if (event.defaultPrevented === true || event.repeat === true || isComposingKeyEvent(event)) {
      return false;
    }
    // Every listener passes on the same press, which counts once.
    const { nativeEvent } = event;
    if (typeof nativeEvent === "object" && nativeEvent !== null) {
      if (ShortcutRegistryModel.#handledEvents.has(nativeEvent)) {
        return false;
      }
      ShortcutRegistryModel.#handledEvents.add(nativeEvent);
    }

    const activeModalDepth = OverlayStackModel.getTopmostModalDepth();
    const isEditable = ShortcutRegistryModel.isEditableTarget(event.target);
    const eventKey = event.key.toLowerCase();
    const hasModifier = event.ctrlKey === true || event.metaKey === true || event.altKey === true;

    // Prune expired chord steps
    while (
      ShortcutRegistryModel.#chordBuffer.length > 0 &&
      nowMs - (ShortcutRegistryModel.#chordBuffer[0]?.atMs ?? 0) >
        ShortcutRegistryModel.#chordTimeoutMs
    ) {
      ShortcutRegistryModel.#chordBuffer.shift();
    }

    // Iterate newest-first (LIFO) respecting layer-stack precedence
    const eligible = ShortcutRegistryModel.#bindings
      .filter((binding) => binding.scopeDepth >= activeModalDepth)
      .toReversed();

    // 1. Check multi-step sequential chords first when buffer has prior keys
    if (!hasModifier && !isEditable && eventKey.length === 1) {
      const candidateKeys = [...ShortcutRegistryModel.#chordBuffer, event];
      for (const binding of eligible) {
        if (binding.steps.length <= 1) {
          continue;
        }
        if (binding.steps.length !== candidateKeys.length) {
          continue;
        }
        const matched = candidateKeys.every((pressed, idx) =>
          ShortcutRegistryModel.#matchesChordStep(binding.steps[idx], pressed),
        );
        if (matched) {
          ShortcutRegistryModel.#chordBuffer.length = 0;
          if (binding.preventDefault) {
            event.preventDefault?.();
          }
          binding.handler(event);
          return true;
        }
      }
    }

    // 2. Check single-step shortcuts
    for (const binding of eligible) {
      if (binding.steps.length !== 1) {
        continue;
      }
      const step = binding.steps[0];
      if (step === undefined) {
        continue;
      }
      if (!ShortcutRegistryModel.#matchesStep(step, event, isApplePlatform)) {
        continue;
      }
      const isUnmodifiedSingle =
        !step.mod && !step.ctrl && !step.meta && !step.alt && !eventKey.startsWith("f");
      if (isEditable && !binding.allowInEditable && (isUnmodifiedSingle || !step.mod)) {
        continue;
      }
      ShortcutRegistryModel.#chordBuffer.length = 0;
      if (binding.preventDefault) {
        event.preventDefault?.();
      }
      binding.handler(event);
      return true;
    }

    // 3. Record chord prefix if any registered multi-step chord starts with this sequence
    if (!hasModifier && !isEditable && eventKey.length === 1) {
      const nextSeq = [...ShortcutRegistryModel.#chordBuffer, event];
      const hasPrefix = eligible.some(
        (binding) =>
          binding.steps.length > nextSeq.length &&
          nextSeq.every((pressed, idx) =>
            ShortcutRegistryModel.#matchesChordStep(binding.steps[idx], pressed),
          ),
      );
      if (hasPrefix) {
        ShortcutRegistryModel.#chordBuffer.push({ key: event.key, code: event.code, atMs: nowMs });
      } else {
        ShortcutRegistryModel.#chordBuffer.length = 0;
      }
    } else if (
      eventKey !== "shift" &&
      eventKey !== "control" &&
      eventKey !== "meta" &&
      eventKey !== "alt"
    ) {
      ShortcutRegistryModel.#chordBuffer.length = 0;
    }

    return false;
  }

  static clearForTests(): void {
    ShortcutRegistryModel.#bindings.length = 0;
    ShortcutRegistryModel.#chordBuffer.length = 0;
    ShortcutRegistryModel.#chordTimeoutMs = 800;
  }

  static #matchesChordStep(
    step: ShortcutBinding["steps"][number] | undefined,
    pressed: Pick<ShortcutKeyEvent, "code" | "key">,
  ): boolean {
    const isPlain = step !== undefined && !step.mod && !step.ctrl && !step.meta && !step.alt;
    return isPlain && matchesShortcutKey(pressed, step.key);
  }

  static #matchesStep(
    step: ShortcutBinding["steps"][number],
    event: ShortcutKeyEvent,
    isApplePlatform: boolean,
  ): boolean {
    if (!matchesShortcutKey(event, step.key)) {
      return false;
    }
    const wantMeta = step.meta || (step.mod && isApplePlatform);
    const wantCtrl = step.ctrl || (step.mod && !isApplePlatform);
    // Many keyboards type signs such as "/" and "?" with Shift, which is no part of the shortcut.
    const needsShift = /^[^\p{L}\s]$/u.test(step.key) && event.key === step.key;

    return (
      (event.metaKey === true) === wantMeta &&
      (event.ctrlKey === true) === wantCtrl &&
      (event.altKey === true) === step.alt &&
      ((event.shiftKey === true) === step.shift || (needsShift && !step.shift))
    );
  }
}
