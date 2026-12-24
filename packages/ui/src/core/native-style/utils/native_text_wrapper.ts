import { Fragment, createElement, isValidElement } from "react";

import type { ReactNode } from "react";

/**
 * React Native crashes on text outside a `Text` element, while a component that takes any content
 * accepts a plain string. This puts loose text into the element `renderText` returns.
 */
export class NativeTextWrapper {
  /** `key` keeps the rendered text apart from its siblings. */
  static wrap(
    children: ReactNode,
    renderText: (text: string, key: string | undefined) => ReactNode,
  ): ReactNode {
    if (NativeTextWrapper.#isText(children)) {
      return NativeTextWrapper.#renderRun(String(children), undefined, renderText);
    }
    if (Array.isArray(children)) {
      const list: readonly ReactNode[] = children;
      return list.some((child) => NativeTextWrapper.#holdsText(child))
        ? NativeTextWrapper.#wrapList(list, renderText)
        : list;
    }
    if (
      NativeTextWrapper.#holdsText(children) &&
      isValidElement<{ children?: ReactNode }>(children)
    ) {
      return createElement(
        Fragment,
        { key: children.key },
        NativeTextWrapper.wrap(children.props.children, renderText),
      );
    }
    return children;
  }

  /**
   * Joins neighboring pieces of text. The pieces it empties stay as `null`, so siblings keep their
   * place.
   */
  static #wrapList(
    children: readonly ReactNode[],
    renderText: (text: string, key: string | undefined) => ReactNode,
  ): readonly ReactNode[] {
    const slots: ReactNode[] = [];
    let run = "";
    let runSlot = -1;
    const finishRun = (): void => {
      if (runSlot >= 0) {
        slots[runSlot] = NativeTextWrapper.#renderRun(run, `text-${String(runSlot)}`, renderText);
      }
      run = "";
      runSlot = -1;
    };
    for (const child of children) {
      if (NativeTextWrapper.#isText(child)) {
        runSlot = runSlot < 0 ? slots.length : runSlot;
        run += String(child);
        slots.push(null);
      } else {
        finishRun();
        slots.push(NativeTextWrapper.wrap(child, renderText));
      }
    }
    finishRun();
    return slots;
  }

  /** Blank text between elements takes no room in a flex container. */
  static #renderRun(
    text: string,
    key: string | undefined,
    renderText: (text: string, key: string | undefined) => ReactNode,
  ): ReactNode {
    return text.trim().length > 0 ? renderText(text, key) : null;
  }

  static #isText(node: ReactNode): node is bigint | number | string {
    return typeof node === "string" || typeof node === "number" || typeof node === "bigint";
  }

  static #holdsText(node: ReactNode): boolean {
    if (NativeTextWrapper.#isText(node)) {
      return true;
    }
    if (Array.isArray(node)) {
      const list: readonly ReactNode[] = node;
      return list.some((child) => NativeTextWrapper.#holdsText(child));
    }
    return (
      isValidElement<{ children?: ReactNode }>(node) &&
      node.type === Fragment &&
      NativeTextWrapper.#holdsText(node.props.children)
    );
  }
}
