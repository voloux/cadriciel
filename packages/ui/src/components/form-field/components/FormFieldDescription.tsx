import { useContext } from "react";

import { TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { FormFieldContext } from "../context/form_field_context.js";

import type { ReactElement } from "react";

import type { FormFieldDescriptionProps } from "../types/form_field_description_props.js";

export function FormFieldDescription(props: FormFieldDescriptionProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const field = useContext(FormFieldContext);
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  if (props.children === undefined || props.children === null) {
    return null;
  }

  return (
    <TextPrimitive
      as="p"
      id={field?.hintId}
      style={{
        margin: 0,
        fontFamily,
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
        color: schemeTokens.foregroundMuted,
        textWrap: config.typography.textWrapBody,
        ...props.style,
      }}
      testId={props.testId}
    >
      {props.children}
    </TextPrimitive>
  );
}
