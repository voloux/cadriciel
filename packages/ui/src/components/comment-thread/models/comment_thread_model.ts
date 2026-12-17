import { BaseModel } from "@voloux/ui/core";

import type { CommentThreadOptions } from "../types/comment_thread_options.js";
import type { CommentThreadState } from "../types/comment_thread_state.js";

export class CommentThreadModel extends BaseModel<CommentThreadState> {
  constructor(options: CommentThreadOptions = {}) {
    super({ collapsedIds: new Set(options.defaultCollapsedIds ?? []) });
  }

  toggleCollapse(commentId: string): ReadonlySet<string> {
    const next = new Set(this.getState().collapsedIds);
    if (next.has(commentId)) {
      next.delete(commentId);
    } else {
      next.add(commentId);
    }
    this.setState({ collapsedIds: next });
    return next;
  }

  isCollapsed(commentId: string): boolean {
    return this.getState().collapsedIds.has(commentId);
  }
}
