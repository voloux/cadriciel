import { Children, Fragment, isValidElement } from "react";

import { BrowserNodeGuard } from "@voloux/ui/core";

import { ControlAttributesController } from "../../../controllers/control_attributes_controller.js";

import type { ReactElement, ReactNode } from "react";

import type { ControlScope } from "@voloux/ui/core";

import type { TriggerKind } from "../types/trigger_kind.js";
import type { UnwrappedTrigger } from "../types/unwrapped_trigger.js";

/** Finds out whether what an app passes as a trigger is a control. */
export class TriggerController implements ControlScope {
  readonly #attributesController = new ControlAttributesController();
  readonly #onKindChange: (kind: TriggerKind) => void;
  #controlCount = 0;
  #node: unknown = null;
  #changes: MutationObserver | null = null;
  #attributes: Readonly<Record<string, string | undefined>> = {};

  constructor(onKindChange: (kind: TriggerKind) => void) {
    this.#onKindChange = onKindChange;
  }

  /** Whether a component only adds something to its child, as a tooltip does. */
  static #isWrapper(element: ReactElement): boolean {
    return (
      typeof element.type === "function" &&
      "wrapsTrigger" in element.type &&
      element.type.wrapsTrigger === true
    );
  }

  /** Separates the trigger from a fragment or a tooltip around it. */
  static unwrap(trigger: ReactNode): UnwrappedTrigger {
    if (
      !isValidElement<{ readonly children?: ReactNode }>(trigger) ||
      Children.count(trigger.props.children) !== 1
    ) {
      return { content: trigger, wrappers: [] };
    }
    if (trigger.type === Fragment) {
      return TriggerController.unwrap(trigger.props.children);
    }
    if (TriggerController.#isWrapper(trigger)) {
      const { content, wrappers } = TriggerController.unwrap(trigger.props.children);
      return { content, wrappers: [trigger, ...wrappers] };
    }
    return { content: trigger, wrappers: [] };
  }

  /** Whether only what the trigger draws tells its kind. */
  static isComponent(trigger: ReactNode): boolean {
    // The type of a fragment is a symbol.
    return isValidElement(trigger) && !["string", "symbol"].includes(typeof trigger.type);
  }

  /** The kind of a trigger that is not a component. */
  static resolveKind(trigger: ReactNode): TriggerKind {
    return isValidElement(trigger) && ControlAttributesController.isControlTag(trigger.type)
      ? "control"
      : "content";
  }

  /** Ref for the element around a component. Watches it, because a component may load first. */
  readonly attachNode = (node: unknown): void => {
    this.#changes?.disconnect();
    this.#changes = null;
    this.#node = node;
    this.readContent();
    if (BrowserNodeGuard.isElement(node) && typeof globalThis.MutationObserver === "function") {
      this.#changes = new globalThis.MutationObserver(() => {
        this.readContent();
      });
      this.#changes.observe(node, { childList: true, subtree: true });
    }
  };

  /** Counts a control inside of the trigger. Only the controls of React Native report themselves. */
  readonly addControl = (): (() => void) => {
    this.#controlCount += 1;
    this.readContent();
    return (): void => {
      this.#controlCount -= 1;
      this.readContent();
    };
  };

  /** Gives the attributes to a control whose component does not pass them on. */
  setAttributes(attributes: Readonly<Record<string, string | undefined>>): void {
    this.#attributes = attributes;
    this.#attributesController.complete(this.#node, attributes);
  }

  readContent(): void {
    if (this.#node === null) {
      return;
    }
    if (BrowserNodeGuard.isElement(this.#node)) {
      const control = ControlAttributesController.findControl(this.#node);
      this.#attributesController.complete(this.#node, this.#attributes);
      this.#onKindChange(control === null ? "content" : "control");
    } else {
      this.#onKindChange(this.#controlCount > 0 ? "control" : "unknown");
    }
  }
}
