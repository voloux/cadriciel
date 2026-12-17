import { BaseController } from "../../mvc/controllers/base_controller.js";
import { InputModalityModel } from "../models/input_modality_model.js";

import type { InputModality } from "../types/input_modality.js";

export class InputModalityController extends BaseController<InputModality, InputModalityModel> {
  static readonly #shared = new InputModalityController();
  static #listenerCount = 0;
  static #lastPointerTimestamp = 0;
  static #lastTouchEndTimestamp = 0;

  constructor(model = new InputModalityModel("keyboard")) {
    super(model);
  }

  static getShared(): InputModalityController {
    return InputModalityController.#shared;
  }

  static getModality(): InputModality {
    return InputModalityController.#shared.getState();
  }

  static shouldShowFocusVisible(target?: unknown): boolean {
    return InputModalityModel.shouldShowFocusVisible(
      InputModalityController.#shared.getState(),
      target,
    );
  }

  static subscribe(listener: () => void): () => void {
    return InputModalityController.#shared.subscribe(listener);
  }

  static setModality(modality: InputModality): void {
    InputModalityController.#shared.model.setModality(modality);
    InputModalityController.#syncRootAttribute(modality);
  }

  static resetForTests(modality: InputModality = "keyboard"): void {
    InputModalityController.#lastPointerTimestamp = 0;
    InputModalityController.#lastTouchEndTimestamp = 0;
    InputModalityController.setModality(modality);
  }

  static recordTouchEnd(nowMs = Date.now()): void {
    InputModalityController.#lastTouchEndTimestamp = nowMs;
  }

  static isSyntheticMouseEvent(windowMs = 500, nowMs = Date.now()): boolean {
    if (InputModalityController.#lastTouchEndTimestamp === 0) {
      return false;
    }
    return nowMs - InputModalityController.#lastTouchEndTimestamp <= windowMs;
  }

  static resetTouchTimestampForTests(): void {
    InputModalityController.#lastTouchEndTimestamp = 0;
  }

  static attach(): () => void {
    const doc = InputModalityController.#getHostDocument();
    if (doc === undefined) {
      return (): void => undefined;
    }

    if (InputModalityController.#listenerCount === 0) {
      InputModalityController.#syncRootAttribute(InputModalityController.getModality());
      InputModalityController.#addDocListener(
        doc,
        "keydown",
        InputModalityController.#handleKeyDown,
      );
      InputModalityController.#addDocListener(
        doc,
        "pointerdown",
        InputModalityController.#handlePointerDown,
      );
      InputModalityController.#addDocListener(
        doc,
        "mousedown",
        InputModalityController.#handleMouseDown,
      );
      InputModalityController.#addDocListener(doc, "click", InputModalityController.#handleClick);
    }
    InputModalityController.#listenerCount += 1;

    let detached = false;
    return (): void => {
      if (detached) {
        return;
      }
      detached = true;
      InputModalityController.#listenerCount = Math.max(
        0,
        InputModalityController.#listenerCount - 1,
      );
      if (InputModalityController.#listenerCount === 0) {
        InputModalityController.#removeDocListener(
          doc,
          "keydown",
          InputModalityController.#handleKeyDown,
        );
        InputModalityController.#removeDocListener(
          doc,
          "pointerdown",
          InputModalityController.#handlePointerDown,
        );
        InputModalityController.#removeDocListener(
          doc,
          "mousedown",
          InputModalityController.#handleMouseDown,
        );
        InputModalityController.#removeDocListener(
          doc,
          "click",
          InputModalityController.#handleClick,
        );
      }
    };
  }

  static readonly #handleKeyDown = (event: unknown): void => {
    if (typeof event !== "object" || event === null) {
      return;
    }
    const keyVal: unknown = Reflect.get(event, "key");
    const metaKey = Reflect.get(event, "metaKey") === true;
    const altKey = Reflect.get(event, "altKey") === true;
    const ctrlKey = Reflect.get(event, "ctrlKey") === true;
    if (
      InputModalityModel.isKeyboardModalityEvent({
        key: typeof keyVal === "string" ? keyVal : undefined,
        metaKey,
        altKey,
        ctrlKey,
      })
    ) {
      InputModalityController.setModality("keyboard");
    }
  };

  static readonly #handlePointerDown = (event: unknown): void => {
    InputModalityController.#lastPointerTimestamp = Date.now();
    if (typeof event === "object" && event !== null) {
      const pointerType: unknown = Reflect.get(event, "pointerType");
      if (pointerType === "") {
        InputModalityController.setModality("virtual");
        return;
      }
    }
    InputModalityController.setModality("pointer");
  };

  static readonly #handleMouseDown = (): void => {
    InputModalityController.#lastPointerTimestamp = Date.now();
    InputModalityController.setModality("pointer");
  };

  static readonly #handleClick = (event: unknown): void => {
    if (typeof event !== "object" || event === null) {
      return;
    }
    const detail: unknown = Reflect.get(event, "detail");
    const elapsed = Date.now() - InputModalityController.#lastPointerTimestamp;
    // Screen-reader / virtual activation emits click with detail === 0 and no preceding pointerdown.
    if (detail === 0 && elapsed > 200 && InputModalityController.getModality() !== "keyboard") {
      InputModalityController.setModality("virtual");
    }
  };

  static #getHostDocument(): object | undefined {
    const rawDoc: unknown = Reflect.get(globalThis, "document");
    if (typeof rawDoc === "object" && rawDoc !== null) {
      return rawDoc;
    }
    return undefined;
  }

  static #syncRootAttribute(modality: InputModality): void {
    const doc = InputModalityController.#getHostDocument();
    if (doc === undefined) {
      return;
    }
    const root: unknown = Reflect.get(doc, "documentElement");
    if (typeof root === "object" && root !== null) {
      const setAttr: unknown = Reflect.get(root, "setAttribute");
      if (typeof setAttr === "function") {
        Reflect.apply(setAttr, root, ["data-vx-modality", modality]);
      }
    }
  }

  static #addDocListener(doc: object, type: string, listener: (event: unknown) => void): void {
    const addFn: unknown = Reflect.get(doc, "addEventListener");
    if (typeof addFn === "function") {
      Reflect.apply(addFn, doc, [type, listener, true]);
    }
  }

  static #removeDocListener(doc: object, type: string, listener: (event: unknown) => void): void {
    const removeFn: unknown = Reflect.get(doc, "removeEventListener");
    if (typeof removeFn === "function") {
      Reflect.apply(removeFn, doc, [type, listener, true]);
    }
  }

  getModality(): InputModality {
    return this.getState();
  }

  shouldShowFocusVisible(target?: unknown): boolean {
    return InputModalityModel.shouldShowFocusVisible(this.getState(), target);
  }
}
