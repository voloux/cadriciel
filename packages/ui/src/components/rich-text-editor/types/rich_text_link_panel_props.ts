import type { RichTextLinkDraft } from "./rich_text_link_draft.js";

export interface RichTextLinkPanelProps {
  /** The link being edited, or `null` to show a read-only preview of `activeHref`. */
  readonly draft: RichTextLinkDraft | null;
  readonly activeHref: string | undefined;
  readonly editable: boolean;
  readonly onEdit: () => void;
  readonly onChangeHref: (href: string) => void;
  readonly onChangeText: (text: string) => void;
  readonly onApply: () => void;
  readonly onRemove: () => void;
  readonly onCancel: () => void;
  readonly testId?: string | undefined;
}
