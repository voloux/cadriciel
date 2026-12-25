import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  FirstLineStyleResolver,
  FontWeightStyleResolver,
  HeadingTextStyleResolver,
} from "../../../shared/index.js";
import { parseMarkdownBlocks } from "../utils/parse_markdown_blocks.js";
import { parseMarkdownInline } from "../utils/parse_markdown_inline.js";

import type { ReactElement } from "react";

import type { MarkdownPreviewProps } from "../types/markdown_preview_props.js";

export function MarkdownPreview(props: MarkdownPreviewProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];

  const bulletSize = TextScaleResolver.resolve(tokens, 6);

  const blocks = parseMarkdownBlocks(props.source);

  if (blocks.length === 0) {
    return (
      <Box style={{ padding: tokens.spacing["3"] ?? 12 }} testId={props.testId}>
        <TextPrimitive
          as="p"
          style={{
            margin: 0,
            fontSize: tokens.typography.sm.fontSize,
            color: schemeTokens.foregroundMuted,
          }}
        >
          Nothing to preview
        </TextPrimitive>
      </Box>
    );
  }

  return (
    <Box
      style={{
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["2"] ?? 8,
        padding: tokens.spacing["3"] ?? 12,
        color: schemeTokens.foreground,
      }}
      testId={props.testId}
    >
      {blocks.map((block) => {
        if (block.kind === "code-block") {
          return (
            <Box
              as="pre"
              dir="ltr"
              key={block.id}
              style={{
                margin: 0,
                padding: tokens.spacing["2.5"] ?? 10,
                borderRadius: tokens.radii.sm,
                backgroundColor: TonalFillResolver.resolve(schemeTokens),
                overflowX: "auto",
              }}
            >
              <TextPrimitive
                as="code"
                style={{
                  fontFamily: config.typography.fontFamily.mono.join(", "),
                  fontSize: tokens.typography.sm.fontSize,
                }}
              >
                {block.text}
              </TextPrimitive>
            </Box>
          );
        }

        const segments = parseMarkdownInline(block.text);
        const inlineChildren = segments.map((segment) => {
          if (segment.kind === "bold") {
            return (
              <TextPrimitive
                as="strong"
                key={segment.id}
                style={{
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.bold),
                }}
              >
                {segment.text}
              </TextPrimitive>
            );
          }
          if (segment.kind === "italic") {
            return (
              <TextPrimitive as="em" key={segment.id} style={{ fontStyle: "italic" }}>
                {segment.text}
              </TextPrimitive>
            );
          }
          if (segment.kind === "code") {
            return (
              <TextPrimitive
                as="code"
                dir="ltr"
                key={segment.id}
                style={{
                  fontFamily: config.typography.fontFamily.mono.join(", "),
                  paddingInline: 4,
                  borderRadius: tokens.radii.xs,
                  backgroundColor: TonalFillResolver.resolve(schemeTokens),
                }}
              >
                {segment.text}
              </TextPrimitive>
            );
          }
          return (
            <TextPrimitive as="span" key={segment.id}>
              {segment.text}
            </TextPrimitive>
          );
        });

        if (block.kind === "heading") {
          let headingTag: "h1" | "h2" | "h3" = "h1";
          let headingScale = tokens.typography.xl;
          if (block.level === 2) {
            headingTag = "h2";
            headingScale = tokens.typography.lg;
          } else if (block.level === 3) {
            headingTag = "h3";
            headingScale = tokens.typography.md;
          }

          return (
            <TextPrimitive
              as={headingTag}
              key={block.id}
              style={{
                ...HeadingTextStyleResolver.resolve(config, headingScale),
                margin: 0,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.bold),
              }}
            >
              {inlineChildren}
            </TextPrimitive>
          );
        }

        if (block.kind === "blockquote") {
          return (
            <Box
              as="blockquote"
              key={block.id}
              style={{
                margin: 0,
                paddingInlineStart: tokens.spacing["3"] ?? 12,
                borderWidth: 0,
                borderInlineStartWidth: 3,
                borderStyle: "solid",
                borderInlineStartColor: schemeTokens.ramps.brand.step7,
                color: schemeTokens.foregroundMuted,
              }}
            >
              <TextPrimitive
                as="p"
                style={{
                  margin: 0,
                  fontSize: tokens.typography.md.fontSize,
                  lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
                  color: schemeTokens.foregroundMuted,
                }}
              >
                {inlineChildren}
              </TextPrimitive>
            </Box>
          );
        }

        if (block.kind === "list-item") {
          return (
            <Box
              key={block.id}
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "flex-start",
                gap: tokens.spacing["2"] ?? 8,
              }}
            >
              <Box
                ariaHidden
                style={{
                  width: bulletSize,
                  height: bulletSize,
                  borderRadius: tokens.radii.full,
                  backgroundColor: schemeTokens.ramps.neutral.step10,
                  flexShrink: 0,
                  ...FirstLineStyleResolver.resolveShape(
                    tokens.typography.md.lineHeight,
                    bulletSize,
                  ),
                }}
              />
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.md.fontSize,
                  lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
                }}
              >
                {inlineChildren}
              </TextPrimitive>
            </Box>
          );
        }

        return (
          <TextPrimitive
            as="p"
            key={block.id}
            style={{
              margin: 0,
              fontSize: tokens.typography.md.fontSize,
              lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
            }}
          >
            {inlineChildren}
          </TextPrimitive>
        );
      })}
    </Box>
  );
}
