import { BaseStyleResolver } from "@voloux/ui/core";

import type { CommentThreadStyleInput } from "../types/comment_thread_style_input.js";
import type { CommentThreadStyles } from "../types/comment_thread_styles.js";

export class CommentThreadStyleResolver extends BaseStyleResolver<
  CommentThreadStyleInput,
  CommentThreadStyles
> {
  static readonly instance = new CommentThreadStyleResolver();

  resolve(input: CommentThreadStyleInput): CommentThreadStyles {
    const { tokens, style } = input;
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
    };
  }
}
