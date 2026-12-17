import { BaseController } from "@voloux/ui/core";

import { CommentThreadModel } from "../models/comment_thread_model.js";

import type { CommentThreadOptions } from "../types/comment_thread_options.js";
import type { CommentThreadState } from "../types/comment_thread_state.js";

export class CommentThreadController extends BaseController<
  CommentThreadState,
  CommentThreadModel
> {
  static create(options: CommentThreadOptions = {}): CommentThreadController {
    return new CommentThreadController(new CommentThreadModel(options));
  }

  toggleCollapse(commentId: string): ReadonlySet<string> {
    return this.model.toggleCollapse(commentId);
  }

  isCollapsed(commentId: string): boolean {
    return this.model.isCollapsed(commentId);
  }
}
