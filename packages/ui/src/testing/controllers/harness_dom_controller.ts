import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessKeyOptions } from "../types/harness_key_options.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class HarnessDomController {
  static queryByTestId(root: HarnessRootNode, testId: string): HarnessElementNode | null {
    return root.querySelector(`[data-testid="${testId}"]`);
  }

  static getByTestId(root: HarnessRootNode, testId: string): HarnessElementNode {
    const found = HarnessDomController.queryByTestId(root, testId);
    if (found === null) {
      throw new Error(`Harness element with data-testid="${testId}" was not found.`);
    }
    return found;
  }

  static queryByRole(root: HarnessRootNode, role: string): HarnessElementNode | null {
    return root.querySelector(`[role="${role}"]`);
  }

  static getByRole(root: HarnessRootNode, role: string): HarnessElementNode {
    const found = HarnessDomController.queryByRole(root, role);
    if (found === null) {
      throw new Error(`Harness element with role="${role}" was not found.`);
    }
    return found;
  }

  static queryAllByRole(root: HarnessRootNode, role: string): readonly HarnessElementNode[] {
    return HarnessDomController.queryAll(root, `[role="${role}"]`);
  }

  static queryAll(root: HarnessRootNode, selector: string): readonly HarnessElementNode[] {
    return [...root.querySelectorAll(selector)];
  }

  static click(node: HarnessElementNode): void {
    node.click();
  }

  static pointerDown(node: HarnessElementNode): void {
    const pointerCtor: unknown = Reflect.get(globalThis, "PointerEvent");
    const mouseCtor: unknown = Reflect.get(globalThis, "MouseEvent");
    const ctor = typeof pointerCtor === "function" ? pointerCtor : mouseCtor;
    if (typeof ctor === "function") {
      const event: unknown = Reflect.construct(ctor, [
        "pointerdown",
        { bubbles: true, cancelable: true, button: 0, pointerType: "mouse" },
      ]);
      node.dispatchEvent(event);
    }
  }

  static pressKey(node: HarnessElementNode, key: string, options: HarnessKeyOptions = {}): void {
    const keyCtor: unknown = Reflect.get(globalThis, "KeyboardEvent");
    if (typeof keyCtor === "function") {
      const event: unknown = Reflect.construct(keyCtor, [
        "keydown",
        {
          key,
          bubbles: true,
          cancelable: true,
          shiftKey: options.shiftKey === true,
          metaKey: options.metaKey === true,
          ctrlKey: options.ctrlKey === true,
          altKey: options.altKey === true,
        },
      ]);
      node.dispatchEvent(event);
    }
  }

  static setInputValue(node: HarnessElementNode, value: string): void {
    const tag = node.tagName.toUpperCase();
    const ctorName = tag === "TEXTAREA" ? "HTMLTextAreaElement" : "HTMLInputElement";
    const ctor: unknown = Reflect.get(globalThis, ctorName);
    let setViaDescriptor = false;
    if (typeof ctor === "function") {
      const proto: unknown = Reflect.get(ctor, "prototype");
      if (typeof proto === "object" && proto !== null) {
        const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
        const setter: unknown =
          descriptor !== undefined ? Reflect.get(descriptor, "set") : undefined;
        if (typeof setter === "function") {
          Reflect.apply(setter, node, [value]);
          setViaDescriptor = true;
        }
      }
    }
    if (!setViaDescriptor) {
      Reflect.set(node, "value", value);
    }
    const eventCtor: unknown = Reflect.get(globalThis, "Event");
    if (typeof eventCtor === "function") {
      node.dispatchEvent(Reflect.construct(eventCtor, ["input", { bubbles: true }]));
      node.dispatchEvent(Reflect.construct(eventCtor, ["change", { bubbles: true }]));
    }
  }

  static isDisabled(node: HarnessElementNode): boolean {
    return node.getAttribute("disabled") !== null || node.getAttribute("aria-disabled") === "true";
  }

  static isExpanded(node: HarnessElementNode): boolean {
    return node.getAttribute("aria-expanded") === "true";
  }

  static getText(node: HarnessElementNode): string {
    const visible = HarnessDomController.#collectVisibleText(node).trim();
    if (visible.length > 0) {
      return visible;
    }
    return (node.textContent ?? "").trim();
  }

  static #collectVisibleText(node: unknown): string {
    if (typeof node !== "object" || node === null) {
      return "";
    }
    const nodeType: unknown = Reflect.get(node, "nodeType");
    if (nodeType === 3) {
      const nodeVal: unknown = Reflect.get(node, "nodeValue");
      return typeof nodeVal === "string" ? nodeVal : "";
    }
    if (nodeType === 1) {
      const getAttr: unknown = Reflect.get(node, "getAttribute");
      if (
        typeof getAttr === "function" &&
        Reflect.apply(getAttr, node, ["aria-hidden"]) === "true"
      ) {
        return "";
      }
    }
    const childNodes: unknown = Reflect.get(node, "childNodes");
    if (typeof childNodes !== "object" || childNodes === null) {
      return "";
    }
    const lengthVal: unknown = Reflect.get(childNodes, "length");
    if (typeof lengthVal !== "number" || lengthVal === 0) {
      return "";
    }
    let result = "";
    for (let idx = 0; idx < lengthVal; idx += 1) {
      const child: unknown = Reflect.get(childNodes, idx);
      result += HarnessDomController.#collectVisibleText(child);
    }
    return result;
  }
}
