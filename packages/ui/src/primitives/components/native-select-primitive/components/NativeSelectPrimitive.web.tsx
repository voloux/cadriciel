import { useMemo } from "react";

import { composeRefs } from "@voloux/ui/core";

import { TextInputPrimitiveController } from "../../text-input-primitive/controllers/text_input_primitive_controller.js";

import type { ReactElement } from "react";

import type { NativeSelectOption } from "../types/native_select_option.js";
import type { NativeSelectPrimitiveProps } from "../types/native_select_primitive_props.js";

export function NativeSelectPrimitive(props: NativeSelectPrimitiveProps): ReactElement | null {
  const { ref } = props;
  const assignRef = useMemo(() => composeRefs<unknown>(ref), [ref]);

  if (props.hiddenOnly === true) {
    if (props.name === undefined) {
      return null;
    }
    return <input name={props.name} type="hidden" value={props.value ?? ""} />;
  }

  const options = props.options ?? [];
  const grouped = new Map<string, NativeSelectOption[]>();
  const ungrouped: NativeSelectOption[] = [];
  for (const opt of options) {
    if (opt.group !== undefined && opt.group.length > 0) {
      const list = grouped.get(opt.group);
      if (list !== undefined) {
        list.push(opt);
      } else {
        grouped.set(opt.group, [opt]);
      }
    } else {
      ungrouped.push(opt);
    }
  }

  const cssStyle = TextInputPrimitiveController.resolveWebStyle(props.style);

  return (
    <select
      {...props.dataAttributes}
      aria-describedby={props.ariaDescribedBy}
      aria-errormessage={props.ariaErrorMessage}
      aria-invalid={props.ariaInvalid === true ? true : undefined}
      aria-label={props.ariaLabel}
      aria-labelledby={props.ariaLabelledBy}
      data-testid={props.testId}
      data-vx-base-select="true"
      data-vx-native-select="true"
      disabled={props.disabled}
      id={props.id}
      name={props.name}
      onBlur={() => {
        props.onBlur?.();
      }}
      onChange={(event) => {
        props.onChangeValue?.(event.currentTarget.value);
      }}
      onFocus={() => {
        props.onFocus?.();
      }}
      ref={assignRef}
      required={props.required}
      style={cssStyle}
      value={props.value ?? ""}
    >
      {props.placeholder !== undefined ? (
        // The text of an empty field is not a choice in its list.
        <option disabled hidden value="">
          {props.placeholder}
        </option>
      ) : null}
      {ungrouped.map((opt) => (
        <option disabled={opt.disabled === true} key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
      {[...grouped.entries()].map(([groupLabel, groupItems]) => (
        <optgroup key={groupLabel} label={groupLabel}>
          {groupItems.map((opt) => (
            <option disabled={opt.disabled === true} key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
