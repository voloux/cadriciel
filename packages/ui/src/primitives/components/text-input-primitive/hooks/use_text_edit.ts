import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { resolveCaret } from "../utils/resolve_caret.js";

import type { RefObject } from "react";

import type { TextEdit } from "../types/text_edit.js";
import type { TextEditTracker } from "../types/text_edit_tracker.js";

/**
 * Lets an app answer what people type with another text, such as capitals or a grouped number. The
 * cursor keeps its place then. While an input method or the keyboard of a phone is working on a
 * word, the field shows it as it was typed: they would add it once more to a text that has
 * changed.
 */
export function useTextEdit(
  nodeRef: RefObject<HTMLInputElement | HTMLTextAreaElement | null>,
  value: string | undefined,
): TextEditTracker {
  const [edit, setEdit] = useState<TextEdit | null>(null);
  const isComposingRef = useRef(false);

  if (edit !== null && value !== undefined) {
    if (edit.answer === undefined) {
      setEdit({ ...edit, answer: value });
    } else if (edit.answer !== value) {
      // The app shows a text of its own, for example none after it has sent the typed one.
      setEdit(null);
    }
  }

  const trackEdit = useCallback((): void => {
    const node = nodeRef.current;
    if (node !== null && value !== undefined) {
      const { selectionStart: caret, value: text } = node;
      setEdit({ text, caret, isComposing: isComposingRef.current });
    }
  }, [nodeRef, value]);

  const startComposition = useCallback((): void => {
    isComposingRef.current = true;
  }, []);

  const endComposition = useCallback((): void => {
    isComposingRef.current = false;
    const node = nodeRef.current;
    if (node !== null) {
      const { selectionStart: caret, value: text } = node;
      // Firefox changes the text once more before this event, and only then reports it as typed.
      setEdit((last) => (last?.text === text ? { ...last, caret, isComposing: false } : last));
    }
  }, [nodeRef]);

  useLayoutEffect(() => {
    const node = nodeRef.current;
    if (edit === null || node === null || node.value === edit.text) {
      return;
    }
    // Some browsers would move the focus back to a field that has just lost it.
    if (edit.caret !== null && node.matches(":focus")) {
      const caret = resolveCaret(edit.text, edit.caret, node.value);
      node.setSelectionRange(caret, caret);
    }
  }, [edit, nodeRef]);

  const shownValue = edit?.isComposing === true ? edit.text : value;
  return { shownValue, trackEdit, startComposition, endComposition };
}
