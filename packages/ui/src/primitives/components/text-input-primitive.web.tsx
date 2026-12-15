import { useCallback, useEffect, useRef } from "react";

import type { ChangeEvent, CSSProperties, ReactElement } from "react";

import type { TextInputPrimitiveProps } from "../types/text-input-primitive-props.js";

export function TextInputPrimitive(props: TextInputPrimitiveProps): ReactElement {
  const {
    ref,
    value,
    defaultValue,
    placeholder,
    disabled,
    readOnly,
    multiline,
    rows,
    secureTextEntry,
    inputType,
    inputMode,
    autoComplete,
    maxLength,
    name,
    id,
    role,
    ariaLabel,
    ariaLabelledBy,
    ariaInvalid,
    ariaRequired,
    ariaDescribedBy,
    ariaControls,
    ariaActiveDescendant,
    ariaExpanded,
    testId,
    style,
    onChangeText,
    onFocus,
    onBlur,
    onKeyDown,
    onSubmit,
  } = props;

  const nodeRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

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

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
      onChangeText?.(event.currentTarget.value);
    },
    [onChangeText],
  );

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
        event.key === "Enter" &&
        multiline !== true &&
        !event.defaultPrevented &&
        !event.isComposing &&
        disabled !== true &&
        readOnly !== true
      ) {
        onSubmit?.(node.value);
      }
    };

    node.addEventListener("keydown", handleNativeKeyDown);
    return () => {
      node.removeEventListener("keydown", handleNativeKeyDown);
    };
  }, [onKeyDown, multiline, onSubmit, disabled, readOnly]);

  const cssStyle: CSSProperties | undefined = style;

  if (multiline === true) {
    return (
      <textarea
        aria-activedescendant={ariaActiveDescendant}
        aria-controls={ariaControls}
        aria-describedby={ariaDescribedBy}
        aria-expanded={ariaExpanded}
        aria-invalid={ariaInvalid}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-required={ariaRequired}
        autoComplete={autoComplete}
        data-testid={testId}
        defaultValue={defaultValue}
        disabled={disabled}
        id={id}
        inputMode={inputMode}
        maxLength={maxLength}
        name={name}
        onBlur={onBlur}
        onChange={handleChange}
        onFocus={onFocus}
        placeholder={placeholder}
        readOnly={readOnly}
        ref={assignRef}
        role={role}
        rows={rows}
        style={cssStyle}
        value={value}
      />
    );
  }

  const resolvedType = secureTextEntry === true ? "password" : (inputType ?? "text");

  return (
    <input
      aria-activedescendant={ariaActiveDescendant}
      aria-controls={ariaControls}
      aria-describedby={ariaDescribedBy}
      aria-expanded={ariaExpanded}
      aria-invalid={ariaInvalid}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-required={ariaRequired}
      autoComplete={autoComplete}
      data-testid={testId}
      defaultValue={defaultValue}
      disabled={disabled}
      id={id}
      inputMode={inputMode}
      maxLength={maxLength}
      name={name}
      onBlur={onBlur}
      onChange={handleChange}
      onFocus={onFocus}
      placeholder={placeholder}
      readOnly={readOnly}
      ref={assignRef}
      role={role}
      style={cssStyle}
      type={resolvedType}
      value={value}
    />
  );
}
