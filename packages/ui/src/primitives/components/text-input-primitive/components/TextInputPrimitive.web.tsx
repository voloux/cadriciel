import { useCallback, useContext, useEffect, useLayoutEffect, useRef } from "react";

import { VolouxContext } from "@voloux/ui/surface";

import { TextInputPrimitiveController } from "../controllers/text_input_primitive_controller.js";
import { useTextEdit } from "../hooks/use_text_edit.js";

import type {
  ChangeEvent,
  ClipboardEvent,
  CompositionEvent,
  FocusEvent,
  ReactElement,
  SyntheticEvent,
} from "react";

import type { TextInputPrimitiveProps } from "../types/text_input_primitive_props.js";
import type { TextSelectionSnapshot } from "../types/text_selection_snapshot.js";

export function TextInputPrimitive(props: TextInputPrimitiveProps): ReactElement {
  const {
    ref,
    value,
    defaultValue,
    dir,
    placeholder,
    disabled,
    readOnly,
    multiline,
    rows,
    autoGrow,
    secureTextEntry,
    inputType,
    inputMode,
    autoComplete,
    autoCapitalize,
    autoCorrect,
    spellCheck,
    enterKeyHint,
    maxLength,
    minLength,
    required,
    pattern,
    min,
    max,
    step,
    name,
    id,
    className,
    dataAttributes,
    translate,
    role,
    ariaLabel,
    ariaLabelledBy,
    ariaInvalid,
    ariaRequired,
    ariaDescribedBy,
    ariaErrorMessage,
    ariaControls,
    ariaActiveDescendant,
    ariaExpanded,
    ariaHasPopup,
    testId,
    style,
    onChangeText,
    onFocus,
    onBlur,
    onKeyDown,
    onPaste,
    onCompositionStart,
    onCompositionEnd,
    onInvalid,
    onSubmit,
  } = props;

  const scrollbar = useContext(VolouxContext)?.config.layout.scrollbar;
  const nodeRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const selectionAtFocusRef = useRef<TextSelectionSnapshot | null>(null);
  const hasFittedHeightRef = useRef(false);
  const isEnterDownRef = useRef(false);
  const { shownValue, trackEdit, startComposition, endComposition } = useTextEdit(nodeRef, value);

  const assignRef = useCallback(
    (node: HTMLInputElement | HTMLTextAreaElement | null): void => {
      nodeRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const growsWithText = multiline === true && autoGrow === true;
  const fitHeight = useCallback((): void => {
    const node = nodeRef.current;
    if (growsWithText && node !== null && "rows" in node) {
      hasFittedHeightRef.current = true;
      TextInputPrimitiveController.fitHeight(node);
    }
  }, [growsWithText]);

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
      selectionAtFocusRef.current = null;
      fitHeight();
      trackEdit();
      onChangeText?.(event.currentTarget.value);
    },
    [fitHeight, onChangeText, trackEdit],
  );

  const handleFocus = useCallback(
    (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
      selectionAtFocusRef.current = TextInputPrimitiveController.readSelection(event.currentTarget);
      onFocus?.();
    },
    [onFocus],
  );

  const handleBlur = useCallback((): void => {
    // The focus can move on before the text is drawn again, and selecting it would bring it back.
    selectionAtFocusRef.current = null;
    isEnterDownRef.current = false;
    onBlur?.();
  }, [onBlur]);

  const handlePaste = useCallback(
    (event: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
      if (onPaste === undefined) {
        return;
      }
      const pastedText = event.clipboardData.getData("text");
      onPaste({
        pastedText,
        preventDefault: (): void => {
          event.preventDefault();
        },
      });
    },
    [onPaste],
  );

  const handleCompositionStart = useCallback((): void => {
    startComposition();
    onCompositionStart?.();
  }, [onCompositionStart, startComposition]);

  const handleCompositionEnd = useCallback(
    (event: CompositionEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
      endComposition();
      onCompositionEnd?.(event.data);
    },
    [endComposition, onCompositionEnd],
  );

  const handleInvalid = useCallback(
    (event: SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
      onInvalid?.(event.currentTarget.validationMessage);
    },
    [onInvalid],
  );

  // Android moves on to the next field of a form with a key that says nothing of its own.
  const shownKeyHint =
    enterKeyHint ??
    (multiline === true || onSubmit === undefined
      ? undefined
      : TextInputPrimitiveController.resolveSubmitHint(inputType));
  const closesKeyboard =
    multiline !== true && TextInputPrimitiveController.closesKeyboard(shownKeyHint);

  useEffect(() => {
    const node = nodeRef.current;
    if (node === null || (onKeyDown === undefined && onSubmit === undefined)) {
      return undefined;
    }

    const handleNativeKeyDown = (event: Event): void => {
      if (!(event instanceof KeyboardEvent)) {
        return;
      }
      onKeyDown?.(event);
      if (
        TextInputPrimitiveController.shouldSubmitOnEnter({
          key: event.key,
          multiline,
          defaultPrevented: event.defaultPrevented,
          isComposing: event.isComposing,
          // Safari reports isComposing=false on the Enter that confirms an IME candidate, but
          // still marks the keydown with the IME keyCode 229.
          // oxlint-disable-next-line typescript/no-deprecated -- keyCode 229 is the only signal Safari gives for an IME-confirming Enter; `isComposing` is already false there.
          keyCode: event.keyCode,
          disabled,
          readOnly,
        })
      ) {
        if (onSubmit !== undefined) {
          TextInputPrimitiveController.confineKeyPress(node);
          onSubmit(node.value);
        }
      }
    };

    node.addEventListener("keydown", handleNativeKeyDown);
    return (): void => {
      node.removeEventListener("keydown", handleNativeKeyDown);
    };
  }, [onKeyDown, multiline, onSubmit, disabled, readOnly]);

  // Browsers leave it to the page to close the keyboard on a screen. It closes when Enter is
  // released, because a form is only submitted from a field that still has the focus.
  useEffect(() => {
    const node = nodeRef.current;
    if (node === null || !closesKeyboard) {
      return undefined;
    }
    const handleKeyDown = (event: Event): void => {
      isEnterDownRef.current =
        event instanceof KeyboardEvent && TextInputPrimitiveController.isEnter(event);
    };
    const handleKeyUp = (): void => {
      if (isEnterDownRef.current) {
        isEnterDownRef.current = false;
        TextInputPrimitiveController.closeKeyboard(node);
      }
    };
    node.addEventListener("keydown", handleKeyDown);
    node.addEventListener("keyup", handleKeyUp);
    return (): void => {
      node.removeEventListener("keydown", handleKeyDown);
      node.removeEventListener("keyup", handleKeyUp);
    };
  }, [closesKeyboard]);

  const cssStyle = TextInputPrimitiveController.resolveWebFieldStyle(style);
  const autoCorrectAttribute = TextInputPrimitiveController.resolveWebAutoCorrect(autoCorrect);

  // A new value, font, or padding all change the height.
  useLayoutEffect(fitHeight);

  // A box that no longer grows gets its own height back, which React does not know as changed.
  useLayoutEffect(() => {
    const node = nodeRef.current;
    if (!growsWithText && hasFittedHeightRef.current && node !== null) {
      hasFittedHeightRef.current = false;
      TextInputPrimitiveController.restoreHeight(node, cssStyle.height);
    }
  });

  // Fields may show another text while they are edited, such as a number without its currency. What
  // Tab has selected stays selected, and the cursor stays between the same characters: Firefox has
  // already put it where the mouse is.
  useLayoutEffect(() => {
    const node = nodeRef.current;
    if (selectionAtFocusRef.current !== null && node !== null) {
      TextInputPrimitiveController.restoreSelection(node, selectionAtFocusRef.current);
      selectionAtFocusRef.current = null;
    }
  });

  // A narrower box needs more lines.
  useEffect(() => {
    const node = nodeRef.current;
    if (!growsWithText || node === null || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    let width = node.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (node.offsetWidth !== width) {
        width = node.offsetWidth;
        fitHeight();
      }
    });
    observer.observe(node);
    return (): void => {
      observer.disconnect();
    };
  }, [growsWithText, fitHeight]);

  if (multiline === true) {
    return (
      <textarea
        {...(dataAttributes ?? {})}
        data-vx-autogrow={growsWithText ? "true" : undefined}
        data-vx-scrollbar={scrollbar}
        aria-activedescendant={ariaActiveDescendant}
        aria-controls={ariaControls}
        aria-describedby={ariaDescribedBy}
        aria-errormessage={ariaErrorMessage}
        aria-expanded={ariaExpanded}
        aria-haspopup={ariaHasPopup}
        aria-invalid={ariaInvalid}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-required={ariaRequired}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        autoCorrect={autoCorrectAttribute}
        className={className}
        data-testid={testId}
        defaultValue={defaultValue}
        dir={dir}
        disabled={disabled}
        enterKeyHint={shownKeyHint}
        id={id}
        inputMode={inputMode}
        maxLength={maxLength}
        minLength={minLength}
        name={name}
        onBlur={handleBlur}
        onChange={handleChange}
        onCompositionEnd={handleCompositionEnd}
        onCompositionStart={handleCompositionStart}
        onFocus={handleFocus}
        onInvalid={onInvalid !== undefined ? handleInvalid : undefined}
        onPaste={onPaste !== undefined ? handlePaste : undefined}
        placeholder={placeholder}
        readOnly={readOnly}
        ref={assignRef}
        required={required}
        role={role}
        rows={rows}
        spellCheck={spellCheck}
        style={growsWithText ? { boxSizing: "border-box", ...cssStyle } : cssStyle}
        translate={translate}
        value={shownValue}
      />
    );
  }

  const resolvedType = TextInputPrimitiveController.resolveWebInputType(secureTextEntry, inputType);

  return (
    <input
      {...(dataAttributes ?? {})}
      aria-activedescendant={ariaActiveDescendant}
      aria-controls={ariaControls}
      aria-describedby={ariaDescribedBy}
      aria-errormessage={ariaErrorMessage}
      aria-expanded={ariaExpanded}
      aria-haspopup={ariaHasPopup}
      aria-invalid={ariaInvalid}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-required={ariaRequired}
      autoCapitalize={autoCapitalize}
      autoComplete={autoComplete}
      autoCorrect={autoCorrectAttribute}
      className={className}
      data-testid={testId}
      defaultValue={defaultValue}
      dir={dir}
      disabled={disabled}
      enterKeyHint={shownKeyHint}
      id={id}
      inputMode={inputMode}
      max={max}
      maxLength={maxLength}
      min={min}
      minLength={minLength}
      name={name}
      onBlur={handleBlur}
      onChange={handleChange}
      onCompositionEnd={handleCompositionEnd}
      onCompositionStart={handleCompositionStart}
      onFocus={handleFocus}
      onInvalid={onInvalid !== undefined ? handleInvalid : undefined}
      onPaste={onPaste !== undefined ? handlePaste : undefined}
      pattern={pattern}
      placeholder={placeholder}
      readOnly={readOnly}
      ref={assignRef}
      required={required}
      role={role}
      spellCheck={spellCheck}
      step={step}
      style={
        resolvedType === "password"
          ? TextInputPrimitiveController.resolveWebSecretStyle(cssStyle)
          : cssStyle
      }
      translate={translate}
      type={resolvedType}
      value={shownValue}
    />
  );
}
