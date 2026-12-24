import { useCallback, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { CommentThreadController } from "../controllers/comment_thread_controller.js";
import { CommentThreadStyleResolver } from "../styles/comment_thread_style_resolver.js";
import { CommentItem } from "./CommentItem.js";

import type { ReactElement } from "react";

import type { CommentThreadProps } from "../types/comment_thread_props.js";
import type { CommentThreadState } from "../types/comment_thread_state.js";

export function CommentThread(props: CommentThreadProps): ReactElement {
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const rootRef = useRef<unknown>(null);
  useFocusRecovery(rootRef);
  const [state, controller] = useMvcController<CommentThreadState, CommentThreadController>(() =>
    CommentThreadController.create({ defaultCollapsedIds: props.defaultCollapsedIds }),
  );

  const handleToggleCollapse = useCallback(
    (commentId: string): void => {
      controller.toggleCollapse(commentId);
    },
    [controller],
  );

  const styles = CommentThreadStyleResolver.instance.resolve({
    tokens,
    scheme,
    style: props.style,
  });

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Comment thread"}
      id={props.id}
      ref={rootRef}
      role="region"
      style={styles.rootStyle}
      testId={props.testId}
    >
      {props.comments.length === 0 ? (
        <TextPrimitive as="p" style={styles.emptyTextStyle}>
          {props.emptyText ?? messages.noItems}
        </TextPrimitive>
      ) : (
        <Box as="ul" style={styles.listStyle}>
          {props.comments.map((comment, idx) => (
            <CommentItem
              key={comment.id}
              collapsedIds={state.collapsedIds}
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
      )}
    </Box>
  );
}
