import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxTokens } from "@voloux/ui/surface";

import { RichTextEditorStyleResolver } from "../styles/rich_text_editor_style_resolver.js";

import type { ReactElement } from "react";

import type { RichTextEditorFooterProps } from "../types/rich_text_editor_footer_props.js";

export function RichTextEditorFooter(props: RichTextEditorFooterProps): ReactElement {
  const { stats, maxLength, showCount, countId, testId } = props;
  const tokens = useVolouxTokens();
  const schemeTokens = tokens[useColorScheme()];
  const overLimit = maxLength !== undefined && stats.characters > maxLength;
  const words = `${String(stats.words)} ${stats.words === 1 ? "word" : "words"}`;
  const characters =
    maxLength === undefined
      ? `${String(stats.characters)} ${stats.characters === 1 ? "character" : "characters"}`
      : `${String(stats.characters)} / ${String(maxLength)}`;
  return (
    <Box
      ariaLive="polite"
      id={countId}
      style={RichTextEditorStyleResolver.footerStyle(tokens, schemeTokens)}
      testId={testId === undefined ? undefined : `${testId}-count`}
    >
      {showCount ? (
        <TextPrimitive
          as="span"
          style={RichTextEditorStyleResolver.footerTextStyle(tokens, schemeTokens, false)}
        >
          {words}
        </TextPrimitive>
      ) : null}
      <TextPrimitive
        as="span"
        style={RichTextEditorStyleResolver.footerTextStyle(tokens, schemeTokens, overLimit)}
      >
        {characters}
      </TextPrimitive>
    </Box>
  );
}
