import { useCallback, useState } from "react";

import { Box } from "@voloux/ui/primitives";
import { useVolouxTokens } from "@voloux/ui/surface";

import { CommentItem } from "./comment-item.js";

import type { ReactElement } from "react";

import type { CommentThreadProps } from "../types/comment-thread-props.js";

export function CommentThread(props: CommentThreadProps): ReactElement {
  const tokens = useVolouxTokens();
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(
    () => new Set(props.defaultCollapsedIds ?? []),
  );

  const handleToggleCollapse = useCallback((commentId: string): void => {
    setCollapsedIds((previous) => {
      const next = new Set(previous);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
      }
      return next;
    });
  }, []);

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Comment thread"}
      id={props.id}
      role="region"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["3"] ?? 12,
        width: "100%",
        boxSizing: "border-box",
        ...props.style,
      }}
      testId={props.testId}
    >
      <Box
        as="ul"
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["3"] ?? 12,
        }}
      >
        {props.comments.map((comment, idx) => (
          <CommentItem
            key={comment.id}
            collapsedIds={collapsedIds}
            comment={comment}
            depth={0}
            index={idx}
            onReact={props.onReact}
            onReply={props.onReply}
            onToggleCollapse={handleToggleCollapse}
            onToggleResolve={props.onToggleResolve}
            testId={props.testId}
          />
        ))}
      </Box>
    </Box>
  );
}
