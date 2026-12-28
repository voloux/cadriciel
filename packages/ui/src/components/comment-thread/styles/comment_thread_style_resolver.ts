import { BaseStyleResolver } from "@voloux/ui/core";

import type { CommentThreadStyleInput } from "../types/comment_thread_style_input.js";
import type { CommentThreadStyles } from "../types/comment_thread_styles.js";

export class CommentThreadStyleResolver extends BaseStyleResolver<
  CommentThreadStyleInput,
  CommentThreadStyles
> {
  static readonly instance = new CommentThreadStyleResolver();

  resolve(input: CommentThreadStyleInput): CommentThreadStyles {
    const { tokens, scheme, style } = input;
    const { fontFamily, roles } = tokens.config.typography;
    const gap = tokens.spacing["3"] ?? 12;

    return {
      rootStyle: {
        display: "flex",
        flexDirection: "column",
        gap,
        width: "100%",
        boxSizing: "border-box",
        ...style,
      },
      listStyle: {
        listStyle: "none",
        margin: 0,
        padding: 0,
        display: "flex",
        flexDirection: "column",
        gap,
      },
      emptyTextStyle: {
        margin: 0,
        paddingBlock: tokens.spacing["6"] ?? 24,
        paddingInline: tokens.spacing["4"] ?? 16,
        textAlign: "center",
        fontFamily: fontFamily[roles.body].join(", "),
        fontSize: tokens.typography.sm.fontSize,
        lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
        color: tokens[scheme].foregroundMuted,
      },
    };
  }
}
