import { useContext } from "react";

import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { FoldStyleResolver } from "../../../shared/index.js";
import { FormFieldContext } from "../context/form_field_context.js";
import { useLastContent } from "../hooks/use_last_content.js";

import type { ReactElement } from "react";

import type { FormFieldErrorProps } from "../types/form_field_error_props.js";

export function FormFieldError(props: FormFieldErrorProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const field = useContext(FormFieldContext);
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const content = props.children ?? field?.error;
  const hasContent = content !== undefined && (typeof content !== "string" || content.length > 0);
  const shouldShow = props.forceShow === true || hasContent;
  const collapsible = useCollapsible({ open: shouldShow });
  const shownContent = useLastContent(hasContent ? content : undefined);

  if (!collapsible.isMounted) {
    return null;
  }

  return (
    <Box
      dataAttributes={collapsible.dataAttributes}
      style={{
        display: "grid",
        gridTemplateRows: collapsible.isExpanded ? "1fr" : "0fr",
        opacity: collapsible.isExpanded ? 1 : 0,
        transition: reducedMotion
          ? "none"
          : "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
      }}
    >
      <Box style={FoldStyleResolver.resolveInner(collapsible.isSettled)}>
        <TextPrimitive
          as="p"
          id={field?.errorId}
          role="alert"
          style={{
            margin: 0,
            fontFamily,
            fontSize: tokens.typography.xs.fontSize,
            lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
            color: schemeTokens.ramps.danger.step11,
            textWrap: config.typography.textWrapBody,
            ...props.style,
          }}
          testId={props.testId}
        >
          {shownContent}
        </TextPrimitive>
      </Box>
    </Box>
  );
}
