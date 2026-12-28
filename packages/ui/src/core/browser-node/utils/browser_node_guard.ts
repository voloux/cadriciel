/**
 * Recognizes the nodes of a browser, also those of another window. Views of React Native are
 * instances of the global `HTMLElement` too since version 0.82, but only have a few of its
 * members.
 */
export class BrowserNodeGuard {
  static isNode(value: unknown): value is Node {
    return BrowserNodeGuard.#isInstance(value, "Node");
  }

  static isElement(value: unknown): value is Element {
    return BrowserNodeGuard.#isInstance(value, "Element");
  }

  static isHtmlElement(value: unknown): value is HTMLElement {
    return BrowserNodeGuard.#isInstance(value, "HTMLElement");
  }

  static isDocument(value: unknown): value is Document {
    return BrowserNodeGuard.isNode(value) && value.nodeType === 9;
  }

  static #isInstance(value: unknown, className: string): boolean {
    // A document has no owner. The documents of React Native do not know about a window.
    const document = BrowserNodeGuard.#read(value, "ownerDocument") ?? value;
    const view = BrowserNodeGuard.#read(document, "defaultView");
    const nodeClass = BrowserNodeGuard.#read(view, className);
    return typeof nodeClass === "function" && value instanceof nodeClass;
  }

  static #read(source: unknown, name: string): unknown {
    return typeof source === "object" && source !== null ? Reflect.get(source, name) : undefined;
  }
}
